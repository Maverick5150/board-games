/* MOTOCROSS WAR — the AI announcers: a pure commentator (no DOM; runs in node and in the page). Node: module.exports = MXWar.Announce.
   The CEO (2026-10-17 ~06:45): "I want the camera to be just like motocross and Supercross, is it possible to add AI announcers just like
   Supercross and motocross?" Two ORIGINAL characters with invented names: Wes Calloway (the lead caller, voice "a") and Hutch Bramlett
   (the analyst, voice "b"); the phrase bank is mxwar/announce-lines.js, the research and the rules BG_audit/games/mxwar/ANNOUNCERS.md.
   It never touches the game: it READS the season (G), the race (G.race) and the events the engine already returns, and it says lines
   through the page's callback (ui/voice.js speaks them; a caption always shows them).
     var ann = MXWar.Announce.create({say, caption, onStory, speed, chatter, era, sayNames, sectionAt, layout, gapAt, lapMs, seed, clock, estimate});
       say(line)         the page speaks it (ui/voice.js BGVoice.speak); line = {id, who:"a"|"b", name, role:"C"|"A", text (the caption),
                         say (the speech respelling), pri 0..3 (3 = interrupt), interrupt, tier "T0".."T3" (delivery energy), ttl (ms the
                         line stays true), ev, tpl, lap, race, est (ms), parts (the template cut into literal / slot pieces, for a
                         recorded-voice player), lv 0..3 (the intensity: calm, lively, BIG, HUGE; tier = "T"+lv), why (the rules that
                         set it), facts (what the line states, for tests)}
       caption(line)     optional: the same line for a caption (BGVoice shows captions itself)
       onStory(story)    the camera director hears every change of what the commentary is about
       speed             "slow" | "medium" | "fast" (the Slow / Medium / Fast option: Slow busier, Fast quieter); chatter "less" | "normal" | "more"
       era / sayNames    the year (default: the season's) / {typed rider name: respelling} for the people's own names
       sectionAt(sector) -> {type, name, turn} of the track at a lap position 0..1 (the 3D track), or layout = a track-layouts.json layout
       gapAt(seatA, seatB) -> seconds between two riders (the 3D time model); without it the gap is told in cards
       lapMs             the length of a lap on screen when the page compresses it (the 2D view: 6-14 s); 0 = the real lap times
       clock()           the race clock the picture is at, {t: ms of the time model, rate: race ms per page ms} (the view that rides the model); without
                         it the commentator works the clock out from the lap on screen
       estimate(line)    a clip pack's real length of a line in ms (the booth then holds the floor for it), 0 = the words-per-second estimate
       career(name)      mxann4: the person's earlier seasons on this device (MXWar.Journal.career), for the career note
     ann.feed(G, events, now)      after every Season.startRace / step / apply / simRace (the same batch the page plays); now = the page clock (ms)
     ann.tick(now)                 every 100-250 ms while the race screen is up (cheap)
     ann.phase(kind, info, now)    page moments: "lineup" | "engines" | "board30" | "sideways" | "podium" | "pause" | "resume"
     ann.shown(kind, info, now)    the race view's moments: "pass" {s} | "crash" {s} | "holeshot" | "checkered" | "lapped" {s, by}
     ann.shot(shot)                the camera director's cut {kind, riders: [seats], section}
     ann.lineStart(id, now) / ann.lineDone(id, now)   the voice started / finished a line (keeps the booth honest about real speech lengths)
     ann.story() / ann.upcoming()  what the commentary is about now / next (for the camera director)
     ann.setTrack({layout, sectionAt}) / ann.set(key, value) / ann.pause() / ann.resume(now) / ann.state() / ann.restore(state, now) / ann.reset()
   Pacing (ANNOUNCERS.md D): one voice at a time; INTERRUPT lines (gate, holeshot, wars, crashes, lead changes, white flag, checkered)
   cut a calm or lively line, never a BIG or HUGE one; the lap's main story where the race view shows it; a budget of event lines per
   lap from the lap's length on screen, scaled by the speed (Slow busier, Fast quieter) and the Chatter setting.
   THE TALK (mxann3; the CEO, 2026-10-18: "I want the announcers to talk the entire time ... it should be talking about the race itself"):
   between the calls the booth talks (talk()): with real lap times no silence over about 4 s from the gate to the flag. What it talks
   about, in the CEO's order: the live battles (the gap in seconds and its trend at the line, side by side, the war that set it up), the
   person's own rider, the leader's gap and the top five, lap times and the fastest lap, what a crash cost, the points as they run; then
   the context: the rider's season so far, his history in earlier seasons, the venue and the series last. When nothing longer fits before
   the next lap's cards, a few words on the leader at the line. A lap shown short (the 2D view) is talked through less. The race so far is
   told too (the leader's laps led and since when, where he was after the opening lap, what a win would mean, the person's best place, laps
   led, wars won and best lap), and the closing laps of a clear race are brought home. In the closing laps the talk is the race; the context
   comes only when the race has nothing new to say, and before any silence the freshness rules are eased once more (review fixes, v3).
   Variety: the same words never twice inside 10 minutes, never the same template twice in a row; a line with no fact in it is heard once
   in a race; a fact (a rider's title, his last result) is told once in a race, in whatever words; a live fact (a gap, a lap time, the top
   five, a count) is not told again until it has really changed or its time is up (the person's lead: a minute; review fixes).
   History: only seasons that ENDED before this round (data/history.js, read as of the round's date) and this season's own results: never
   a later year, and never "the real" anything. Intensity: mxwar/intensity.js gives every line its level (HUGE stays rare).
   Facts are always TRUE: every slot comes from the engine or the season data; a line whose fact changed before it was spoken is dropped,
   never spoken late; once the results are read, nothing more is said about that race's laps.
   THE SEASON'S MEMORY (mxann4; the CEO, 2026-10-19: "The announcers should remember previous races ... They should have their own brain and be
   ever learning as the season goes on. Everything must be balanced though"): mxwar/journal.js keeps every race and round of the season in G.jr,
   mxwar/memory.js forms the opinions (storylines, form, the pick, records, rivals, the person's arc). The booth says them where a TV booth does:
   the round's opening (season_story, career_note), the first final's intro (analyst_pick), a context line in the race about a rider in focus
   (talk_memory, mid race only) and the wrap (round_wrap, pick_result); never at the gate, the start or the last laps. A memory line's facts are
   claims (line.facts.mem); the ledger (state().mem) keeps what was said: a claim once a round, a story once until it changes. create({career})
   reads the person's earlier seasons on this device (years before the season only). Without journal.js / memory.js the booth is v3. */
(function(g){
"use strict";
var MX=g.MXWar=g.MXWar||{};
if(MX.Announce) return;
function req(p){ try{ return typeof require==="function"?require(p):null; }catch(e){ return null; } }
function BANK(){ return MX.AnnounceLines||req("./announce-lines.js"); }
function RC(){ return MX.Race||req("./race.js"); }
function RD(){ return MX.Round||req("./round.js"); }
function SN(){ return MX.Season||req("./season.js"); }
function TIME(){ return MX.Time||req("./time.js"); }
function INT(){ return MX.Intensity||(req("./intensity-data.js"),req("./intensity.js")); }
/* the history book (data/history.js): read only for seasons that were over before the round being raced */
function HIST(){ if(g.MXWarHistory) return g.MXWarHistory; req("./data/history.js"); return g.MXWarHistory||null; }
/* mxann4: the season's memory (mxwar/journal.js keeps it in G.jr, mxwar/memory.js forms the opinions); without them the booth is v3 */
function MEM(){ return MX.Memory||req("./memory.js"); }
/* brief 95 B: the rivalries (mxwar/rivals.js keeps them in G.rv); a season without them, or saved before: the booth says nothing of it */
function RIV(){ return MX.Rivals||req("./rivals.js"); }

/* [fix61] brief 121: the qualifying laps (quali.js), the fantasy sheets (fantasy.js), the real places (places.js); each is optional */
function QLM(){ return MX.Quali||req("./quali.js"); }
function PLC(){ return MX.Places||req("./places.js"); }

/* ---------------- words for speech (ANNOUNCERS.md E.2) ---------------- */
var ONES=["zero","one","two","three","four","five","six","seven","eight","nine","ten","eleven","twelve","thirteen","fourteen","fifteen","sixteen","seventeen","eighteen","nineteen"];
var TENS=["","","twenty","thirty","forty","fifty","sixty","seventy","eighty","ninety"];
function words(n){
  n=Math.round(+n||0); if(n<0) return "minus "+words(-n);
  if(n<20) return ONES[n];
  if(n<100) return TENS[(n/10)|0]+(n%10?"-"+ONES[n%10]:"");
  if(n<1000){ var h=(n/100)|0, r=n%100; return ONES[h]+" hundred"+(r?" "+words(r):""); }
  var t=(n/1000)|0, r2=n%1000; return words(t)+" thousand"+(r2?" "+words(r2):"");
}
var ORDX={one:"first",two:"second",three:"third",five:"fifth",eight:"eighth",nine:"ninth",twelve:"twelfth"};
function ordWord(n){ var w=words(n), m=w.match(/^(.*?)([a-z]+)$/), pre=m[1], last=m[2]; if(ORDX[last]) return pre+ORDX[last]; if(/y$/.test(last)) return pre+last.slice(0,-1)+"ieth"; return pre+last+"th"; }
function ordNum(n){ var t=n%100; return n+((t>=11&&t<=13)?"th":(["th","st","nd","rd"][n%10]||"th")); }
function plateWords(n){ n=Math.round(+n); if(!(n>=0)) return null; if(n<100) return words(n); if(n%100===0) return words(n/100)+" hundred"; var h=(n/100)|0, r=n%100; return words(h)+" "+(r<10?"oh "+words(r):words(r)); }
function yearWords(y){ y=+y; var r=y%100; if(y>=2000&&y<=2009) return y===2000?"two thousand":"two thousand "+words(r); if(y>=1910&&y<2000) return "nineteen "+(r<10?"oh "+words(r):words(r)); if(y>=2010&&y<2100) return "twenty "+words(r); return words(y); }
function V(c,s){ return {c:String(c),s:String(s==null?c:s)}; }
function numV(n){ n=Math.round(n); return V(n<10?words(n):String(n),words(n)); }
function ordV(n){ return V(n<10?ordWord(n):ordNum(n),ordWord(n)); }
function cntV(n,one,many){ n=Math.round(n); var w=n===1?one:many; return V((n<10?words(n):String(n))+" "+w,words(n)+" "+w); }
function secV(x){   /* a lap time: one decimal; over a minute as m:ss.s */
  x=Math.round((+x)*10)/10; if(!(x>0)) return null;
  if(x<60){ var i=Math.floor(x), d=Math.round((x-i)*10); return V(x.toFixed(1)+" seconds",words(i)+(d?" point "+words(d):"")+" seconds"); }
  var m=Math.floor(x/60), r=Math.round((x-m*60)*10)/10, ri=Math.floor(r), rd=Math.round((r-ri)*10);
  return V(m+":"+(r<10?"0":"")+r.toFixed(1),words(m)+(m===1?" minute, ":" minutes, ")+words(ri)+(rd?" point "+words(rd):"")+" seconds");
}
function raceTimeV(t){ var m=String(t||"").match(/^(\d+):(\d\d)(?:\.\d+)?$/); if(!m) return null; var mi=+m[1], s=+m[2]; return V(mi+":"+m[2],words(mi)+(mi===1?" minute, ":" minutes, ")+words(s)+(s===1?" second":" seconds")); }
/* a gap in seconds as the booth says it: under a second in tenths ("0.6 seconds" / "six tenths of a second"), then one decimal up to 10 s
   ("1.4 seconds" / "one point four seconds"), then whole seconds */
function gapSecV(x){
  x=+x; if(!(x>=0.05)) return null;
  var d=Math.round(x*10)/10;
  if(d<1){ var tn=Math.round(d*10); return V(d.toFixed(1)+" seconds",tn===1?"a tenth of a second":words(tn)+" tenths of a second"); }
  if(d<10){ var i=Math.floor(d), f=Math.round((d-i)*10); return f?V(d.toFixed(1)+" seconds",words(i)+" point "+words(f)+" seconds"):V(i+(i===1?" second":" seconds"),words(i)+(i===1?" second":" seconds")); }
  var n=Math.round(x); return V(n+" seconds",words(n)+" seconds");
}
/* a lap time as the booth reads it off the timing screen: "53.4" ("fifty-three point four"), outdoors "2:05.3" ("two oh five point three") */
function lapTimeV(x){
  x=Math.round((+x)*10)/10; if(!(x>0)) return null;
  var tenth=Math.round((x-Math.floor(x))*10);
  if(x<60){ var i=Math.floor(x); return V(x.toFixed(1),words(i)+" point "+words(tenth)); }
  var m=Math.floor(x/60), s=Math.floor(x-m*60);
  return V(m+":"+(s<10?"0":"")+s+"."+tenth,words(m)+" "+(s<10?"oh "+words(s):words(s))+" point "+words(tenth));
}
/* the series in its own era's words: outdoors it was the AMA Motocross Championship until 1985 and Pro Motocross from 1986 (the season's own
   name says which); SuperMotocross only exists from 2023 */
function seriesV(Gs){ if(!Gs) return null; if(Gs.series==="sx") return V("Supercross"); if(Gs.series==="smx") return V("SuperMotocross"); return /Pro Motocross/.test(String(Gs.name||""))?V("Pro Motocross"):V("Motocross"); }
var TIMESW=["","one-time","two-time","three-time","four-time","five-time","six-time","seven-time","eight-time","nine-time","ten-time","eleven-time","twelve-time"];
/* the history book's names: the same key the book was built with (no nickname, no brackets, lower case, no dots or commas) */
function normName(n){ return String(n||"").replace(/\s*\([^)]*\)/g," ").replace(/\s*"[^"]*"\s*/g," ").replace(/\s+/g," ").trim().toLowerCase().replace(/[.,]/g,"").replace(/\s+/g," ").trim(); }
function fnv(s){ var h=0x811c9dc5; s=String(s); for(var i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,0x01000193)>>>0; } return ("0000000"+h.toString(16)).slice(-8); }
function clsV(c){ c=String(c||""); if(/^500/.test(c)) return V("500cc","five hundred"); if(/^450/.test(c)) return V("450","four-fifty"); if(/^250/.test(c)) return V("250","two-fifty"); if(/^125/.test(c)) return V("125","one twenty-five"); return c?V(c,c):null; }
var RW={2:"two",3:"three",4:"four",5:"five",6:"six",7:"seven",8:"eight",9:"nine",10:"ten",11:"Jack",12:"Queen",13:"King",14:"Ace",15:"Joker"};
function rankOf(id){ var R=RC(); return R?R.rank(id):((id%54)>=52?15:2+(id%54)%13); }
function cardBare(id){ return RW[rankOf(id)]||null; }
function cardV(id){ var w=cardBare(id); if(!w) return null; var a=/^[aeiouAEIOU]/.test(w)||w==="eight"?"an ":"a "; return V(a+w,a+w); }
function cardPV(id){ var r=rankOf(id), w=RW[r]; if(!w) return null; return V(r===6?"sixes":w+"s",r===6?"sixes":w+"s"); }

/* ---------------- the phonetic table and the speech form ---------------- */
var SAYIDX=null, WORDRX=null;
function buildSay(){
  if(SAYIDX) return; var B=BANK()||{}; SAYIDX={};
  (B.say||[]).forEach(function(r){ SAYIDX[r[0]]=[r[1],r[2]]; });
  WORDRX=(B.words||[]).map(function(w){ var k=w[0].replace(/[.*+?^${}()|[\]\\]/g,"\\$&"); return [new RegExp("(^|[^A-Za-z0-9])"+k+"(?![A-Za-z0-9])","g"),w[1]]; });
}
function sayify(t){
  buildSay(); t=String(t);
  WORDRX.forEach(function(p){ t=t.replace(p[0],function(m,pre){ return pre+p[1]; }); });
  t=t.replace(/&/g," and ").replace(/#/g,"").replace(/[()"\/]/g," ").replace(/\.\.\.|…/g,".");
  t=t.replace(/\d+/g,function(d){ return d.length===4&&+d>=1900&&+d<2100?yearWords(+d):words(+d); });
  return t.replace(/\s+/g," ").replace(/\s+([.,!?:])/g,"$1").trim();
}
/* a literal piece of a template keeps its outer spaces (the slot values are joined to it) */
function sayLit(t){ var m=String(t).match(/^(\s*)([\s\S]*?)(\s*)$/); return m[1]+(m[2]?sayify(m[2]):"")+m[3]; }
/* a city or a venue: the speech form spells out an all-caps abbreviation ("SVRA" -> "S V R A") */
/* "stadium" or "speedway": from the layout's surroundings when the round has one, else from the venue's name */
function venueKind(cal,layout){
  var sr=layout&&layout.surroundings?String(layout.surroundings):"";
  if(/^stadium/.test(sr)) return "stadium";
  if(/speedway/.test(sr)) return "speedway";
  var v=String((cal&&cal.venue)||"")+" "+String((cal&&cal.city)||"");
  return /speedway|raceway|dragstrip|fairground|cycle park|mx park|motocross park|motorsports park|sports park|ranch|daytona/i.test(v)?"speedway":"stadium";
}
/* a real rider named by a plain string (the night's real winner, the real fastest lap): the caption as written, the speech through the
   respelling table like every other rider's name */
/* how a real rider's name is said: the table row first, else the rule-based reading (the country, when known, says which language to expect), else as written.
   {text: the name as printed, say: the speech form, table: true when a row said it, rules: true when the rules did}. Used by nameV, and by the "Hear the rider names" button. */
function sayName(raw,country){
  var cl=String(raw||"").replace(/\s*\([^)]*\)/g," ").replace(/\s*"[^"]*"\s*/g," ").replace(/\s+/g," ").trim(); if(!cl) return null;
  var m=cl.match(/^(.*?),?\s+(Jr\.?|Sr\.?|II|III|IV)$/i), core=(m?m[1]:cl).trim(), suf=m?m[2].replace(/\./g,"").toUpperCase():"";
  var sufS={JR:" Junior",SR:" Senior",II:" the second",III:" the third",IV:" the fourth"}[suf]||"";
  buildSay(); var e=SAYIDX[cl]||SAYIDX[core]||SAYIDX[String(raw)], fb=e?null:respellFull(core,country);
  return {text:cl,say:(e?e[0]+" "+e[1]:(fb||sayify(core)))+sufS,table:!!e,rules:!!fb};
}
function nameV(raw){ var s=sayName(raw,""); return s?V(s.text,s.say):null; }
/* a typed name with a rude word in it is not spoken (a short list of whole words; "Scunthorpe" and "Dick" are fine) */
var RUDE={fuck:1,fucker:1,fucking:1,fuk:1,shit:1,shitty:1,bitch:1,cunt:1,nigger:1,nigga:1,faggot:1,fag:1,pussy:1,asshole:1,slut:1,whore:1,rapist:1,nazi:1,twat:1,wanker:1};
function rude(name){ var t=String(name).toLowerCase().split(/[^a-z]+/); for(var i=0;i<t.length;i++) if(RUDE[t[i]]===1) return true; return false; }
function placeV(s){ s=String(s||"").replace(/\s*,.*$/,"").trim(); return s?V(s,sayify(s).replace(/\b([A-Z]{2,5})\b/g,function(m){ return m.split("").join(" "); })):null; }

/* ---------------- (fix10) a rule-based respelling for a name the table has no row for ---------------- */
/* The table (announce-lines.js, say) always wins; this runs only for a name it does not have: a new rider, a history name, a rider the table never
   needed. It is timid on purpose. A plain English name comes back exactly as written. A language's rules run only on a clear sign in the spelling
   (cz, sz, ij, -eaux, cci, a tilde n, a ring a ...) or when the rider's country says which language to expect (and the word fits that language's
   letters). Plain text only, in the table's own format: lower-case syllables joined by hyphens, a space between the words of a longer surname, no
   capitals for stress, no IPA, no SSML. Nothing here has been HEARD: the rules are written from the spelling rules of each language. */
var FB_CODE={A:"ah",E:"eh",I:"ee",O:"oh",U:"oo",B:"ay",C:"eye",D:"ow",F:"oy",G:"uh",H:"ur",K:"aw",L:"i",M:"o",P:"an",Q:"ahn",R:"ohn"};
var FB_FOLD={"à":"a","á":"a","â":"a","ã":"a","ä":"E","å":"O","æ":"E","ç":"s","è":"E","é":"B","ê":"E","ë":"E","ì":"I","í":"I","î":"I","ï":"I","ñ":"ny","ò":"O","ó":"O","ô":"O","õ":"O","ö":"G","ø":"G","œ":"H","ù":"U","ú":"U","û":"U","ü":"U","ý":"I","ÿ":"I","č":"ch","ć":"ch","š":"sh","ś":"sh","ž":"zh","ź":"zh","ż":"zh","ł":"w","ń":"ny","ř":"rzh","ě":"E","ů":"U","ą":"R","ę":"En","ß":"ss","đ":"j","ő":"G","ű":"U"};
var FB_OC={pr:1,br:1,tr:1,dr:1,kr:1,gr:1,fr:1,vr:1,pl:1,bl:1,kl:1,gl:1,fl:1,tw:1,kw:1,dw:1},FB_S={sk:1,st:1,sp:1},FB_ADAPT={nl:"eiou",de:"eiou",sc:"ei",pl:"e",cs:"e",sl:"e",fi:"e"},FB_OCP=function(a,b){ return FB_OC[a+b]||((b==="w"||b==="Y")&&/^[bdfgkmpstvh]$/.test(a)); };
var FBL={
  nl:[[/ij/g,"B"],[/ei/g,"B"],[/ui/g,"D"],[/ou|au/g,"D"],[/oe/g,"U"],[/eu/g,"H"],[/aa/g,"A"],[/ee/g,"B"],[/oo/g,"O"],[/uu/g,"U"],[/ie/g,"I"],[/sch/g,"sk"],[/ch/g,"h"],[/ck/g,"k"],[/c/g,"k"],
    [/(n)?g/g,function(m,n){ return n?m:"h"; }],[/j/g,"Y"],[/w/g,"v"],[/dt$/,"t"],[/e$/,"G"],[/^e(?=[^aeiou][aeiouy])/,"B"],[/y/g,"B"],[/([A-Z])s(?![aeiouA-Z])/g,"$1ss"]],
  fr:[[/eaux?/g,"O"],[/aux?$/,"O"],[/eux?$/,"H"],[/oux?$/,"U"],[/(ois|oit|oix)$/,"oi"],[/(ault|aut|aud)$/,"O"],[/x/g,"ks"],[/rd$/,"r"],[/ill/g,"iY"],[/ier$/,"IB"],[/(et|ez)$/,"B"],
    [/(ain|ein|in|im|yn|ym|un|um)(?![aeiouhnmA-Z])/g,"P"],[/(an|am|en|em)(?![aeiouhnmA-Z])/g,"Q"],[/(on|om)(?![aeiouhnmA-Z])/g,"R"],
    [/ph/g,"f"],[/qu/g,"k"],[/gn/g,"ny"],[/ch/g,"sh"],[/c(?=[eiy])/g,"s"],[/g(?=[eiy])/g,"zh"],[/c/g,"k"],[/j/g,"zh"],[/([^csz]|^)h/g,"$1"],
    [/ai|ei/g,"E"],[/au/g,"O"],[/ou/g,"U"],[/oeu|eu/g,"H"],[/oi/g,"wA"],[/([bcdfgklmnprstvz])\1/g,"$1"],[/([^aeiou])e$/,"$1"],[/^([dlrmnsjct])e(?=[^aeiou])/,"$1G"],
    [/([aeiouyA-Z])[sxzdtp]$/,"$1"],[/y/g,"I"]],
  it:[[/ch(?=[ei])/g,"k"],[/cc(?=[ei])/g,"tch"],[/ci(?=[aou])/g,"ch"],[/c(?=[ei])/g,"ch"],[/gg(?=[ei])/g,"j"],[/gi(?=[aou])/g,"j"],[/g(?=[ei])/g,"j"],[/gh(?=[ei])/g,"g"],
    [/gli(?=[aeou])/g,"ly"],[/gli/g,"lyI"],[/gn/g,"ny"],[/sci(?=[aou])/g,"sh"],[/sc(?=[ei])/g,"sh"],[/zz/g,"ts"],[/qu/g,"kw"],[/([^cs]|^)h/g,"$1"],
    [/ai/g,"C"],[/au/g,"D"],[/ei/g,"B"],[/oi/g,"F"],[/([^aeiou]|^)i(?=[aeou])/g,"$1Y"],[/c(?!h)/g,"k"]],
  es:[[/([^c]|^)h/g,"$1"],[/ll/g,"Y"],[/qu/g,"k"],[/g(?=[ei])/g,"h"],[/gu(?=[ei])/g,"g"],[/j/g,"h"],[/c(?=[ei])/g,"s"],[/c(?!h)/g,"k"],[/z/g,"s"],
    [/ei|ey/g,"B"],[/ai|ay/g,"C"],[/au/g,"D"],[/oi|oy/g,"F"],[/ua/g,"wA"],[/y$/,"I"]],
  pt:[[/([^cnls]|^)h/g,"$1"],[/nh/g,"ny"],[/lh/g,"ly"],[/ç?ão?$|c?ao$/,"sD"],[/qu/g,"k"],[/g(?=[ei])/g,"zh"],[/gu(?=[ei])/g,"g"],[/j/g,"zh"],[/ch/g,"sh"],[/x/g,"sh"],[/c(?=[ei])/g,"s"],[/c(?!h)/g,"k"],
    [/ei/g,"B"],[/ai/g,"C"],[/ou/g,"O"],[/z/g,"s"]],
  pl:[[/y/g,"I"],[/ch/g,"h"],[/szcz/g,"shch"],[/wicz$/,"vIch"],[/cki$/,"tskI"],[/cz/g,"ch"],[/sz/g,"sh"],[/rz/g,"zh"],[/(c|s|z|n)i(?=[aeiouI])/g,function(m,c){ return {c:"ch",s:"sh",z:"zh",n:"ny"}[c]; }],
    [/w/g,"v"],[/j/g,"Y"],[/c(?!h)/g,"ts"],[/sk[iI]$/,"skI"]],
  cs:[[/y/g,"I"],[/ch/g,"h"],[/c(?!h)/g,"ts"],[/j/g,"Y"],[/w/g,"v"],[/ou/g,"O"]],
  sl:[[/aj(?=[^aeiouy]|$)/g,"C"],[/ej(?=[^aeiouy]|$)/g,"B"],[/oj(?=[^aeiouy]|$)/g,"F"],[/y/g,"I"],[/c(?!h)/g,"ts"],[/j/g,"Y"],[/w/g,"v"]],
  de:[[/y/g,"I"],[/([^st]|^)ch/g,"$1h"],[/tsch/g,"ch"],[/sch/g,"sh"],[/^sp/,"shp"],[/^st/,"sht"],[/tz/g,"ts"],[/ck/g,"k"],[/ph/g,"f"],[/th/g,"t"],[/ei/g,"C"],[/ie/g,"I"],[/eu|äu/g,"F"],[/au/g,"D"],
    [/ae/g,"E"],[/aa/g,"A"],[/ee/g,"B"],[/oo/g,"O"],[/w/g,"v"],[/v/g,"f"],[/z/g,"ts"],[/j/g,"Y"],[/(^|[aeiouA-Z])s(?=[aeiou])/g,"$1z"],[/dt$/,"t"],[/e$/,"G"]],
  sc:[[/y/g,"I"],[/^(sj|skj|stj)/,"sh"],[/^kj/,"sh"],[/sson$/,".sMn"],[/quist$/,"kvLst"],[/gren$/,"grBn"],[/aa/g,"O"],[/j/g,"Y"],[/w/g,"v"]],
  fi:[[/yy/g,"U"],[/y/g,"U"],[/aa/g,"A"],[/ee/g,"B"],[/ii/g,"I"],[/oo/g,"O"],[/uu/g,"U"],[/j/g,"Y"],[/w/g,"v"]],
  ja:[[/oh/g,"O"],[/ou|oo/g,"O"],[/uu/g,"U"],[/ei/g,"B"],[/ai/g,"C"],[/n'/g,"n"]]
};
/* the countries that say which language to expect, and the signs in the spelling that say it alone */
var FB_HINT={france:"fr",japan:"ja",netherlands:"nl","the netherlands":"nl",belgium:"nl",spain:"es",mexico:"es",argentina:"es",chile:"es",venezuela:"es",colombia:"es","costa rica":"es",
  "dominican republic":"es",ecuador:"es",bolivia:"es",peru:"es",guatemala:"es",uruguay:"es",paraguay:"es","puerto rico":"es","el salvador":"es",honduras:"es",panama:"es",cuba:"es",
  brazil:"pt",portugal:"pt",italy:"it",poland:"pl",czechia:"cs","czech republic":"cs",czechoslovakia:"cs",slovakia:"cs",slovenia:"sl",croatia:"sl",serbia:"sl",germany:"de",austria:"de",
  sweden:"sc",norway:"sc",denmark:"sc",finland:"fi",estonia:"fi",latvia:"fi",lithuania:"fi"};
var FB_SIGS=[["sl",/ić$|đ|aj(?=[bcdfghklmnpqrstvzčšž])/],["cs",/[čšžřěů]/],["pl",/cz|[łżśćńąę]/],["nl",/ij/],["fr",/eaux?|[aeo]ux$|[èêëçîôûù]/],["es",/ñ/],["pt",/ão|õe|ç/],["de",/ß|[äüö]|tsch/],["sc",/[åøæ]/]];
/* the weaker signs (an ending, "sch") are trusted only for a rider whose country is not English-speaking: an American Nicoletti or Schaefer is said the American way */
var FB_SIGW=[["nl",/(huis|dijk|hout|broek)$/],["fr",/[a-z](ault|oix|ois)$/],["it",/cci|cce|gli|ghi|ghe|sci(?=[aou])|(ini|ino|ucci|acci|icci|occi|etti|otti|elli|olli|ardi|ondi|andi|azzi|ezzi|izzi|ozzi|uzzi|ieri|ezza|azza)$/],["es",/ez$/],["de",/sch/],["pl",/sz/],
  ["sc",/sson$|quist$|^(sj|skj|stj)(?=[aeiouyåäö])/]];
var FB_ENG={usa:1,"united states":1,canada:1,australia:1,"united kingdom":1,england:1,scotland:1,wales:1,ireland:1,"new zealand":1,"south africa":1};
/* a country's language only runs on a word that FITS it (so "Smith" in Italy stays "Smith") */
var FB_FIT={it:/^[a-z]+$/,es:/^[a-z]+$/,pt:/^[a-zãõç]+$/,ja:/^[aeioukgsztdnhbpmrwyfjc']+$/,fr:/^[a-zàâçèéêëîïôûùü'-]+$/};
var FB_NOT={it:/[kwxyj]|(^|[^cg])h|aa|ee|oo|uu|ow|oa|ea|ou|th|ck/,es:/[kw]|aa|ee|oo|ow|oa|ea|ou|th|sh|ph|ck|ff/,pt:/[kwy]|aa|ee|oo|th|sh|ck/};
var FB_PART={van:"vahn",von:"fon",der:"der",den:"den",ten:"ten",ter:"ter",de:"duh",di:"dee",da:"dah",du:"doo",le:"luh",la:"lah",del:"del",della:"del-lah",dos:"doos",das:"dahs",el:"el",al:"al"};
var FB_LET={a:"ay",b:"bee",c:"see",d:"dee",e:"ee",f:"ef",g:"jee",h:"aych",i:"eye",j:"jay",k:"kay",l:"el",m:"em",n:"en",o:"oh",p:"pee",q:"kyoo",r:"ar",s:"ess",t:"tee",u:"yoo",v:"vee",w:"dub-ul-yoo",x:"ex",y:"why",z:"zee"};
/* first names a speech engine tends to get wrong (gate: the country must be one of these, "" = anywhere) */
var FB_FRC={france:1,belgium:1,switzerland:1,canada:1,luxembourg:1};
var FB_FIRST={jorge:"hor-hay",jose:"ho-say",juan:"hwahn",joaquim:"zhwah-keen",joaquin:"hwah-keen",jeremias:"heh-reh-mee-ahs",matias:"mah-tee-ahs",mathias:"mah-tee-ahs",nicolo:"nee-koh-loh",giacomo:"jah-koh-moh",
  gianluca:"jahn-loo-kah",giuseppe:"joo-zep-ee",matteo:"mah-tay-oh",alessandro:"ah-less-ahn-droh",gautier:"goh-tyay",thibault:"tee-boh",romain:"roh-man",maxime:"mak-seem",benoit:"buh-nwah",
  cedric:"say-dreek",frederic:"fray-day-reek",stephane:"stay-fahn",mickael:"mee-kah-el",francois:"frahn-swah",remi:"reh-mee",loic:"loh-eek",ludovic:"loo-doh-veek",valentin:"vah-lahn-tan",
  pierre:"pee-air",jakub:"yah-koop",jaroslav:"yah-roh-slahf",zdenek:"zdeh-nyek",pawel:"pah-vel",tomasz:"toh-mash",wojciech:"voy-chek",krzysztof:"kshish-tof",mikkel:"mik-el",rasmus:"rahs-moos",
  soren:"sur-en",jorgen:"yur-gen",jago:"yah-goh",pauls:"powlz",siobhan:"shiv-awn",niall:"nye-ul",aoife:"ee-fuh",padraig:"paw-drig",eoin:"oh-in",ciaran:"keer-un",oisin:"uh-sheen",
  jean:["zhahn",1],michel:["mee-shel",1],andre:["ahn-dray",1],rene:["reh-nay",1],andrea:["ahn-dray-ah","italy"],luca:["loo-kah","italy"],jan:["yahn","poland","czechia","czech republic","czechoslovakia","slovakia","slovenia","netherlands","the netherlands","germany","sweden","norway","denmark","estonia","latvia"]};
var FB_PLAIN={"à":"a","á":"a","â":"a","ã":"a","ä":"a","å":"a","æ":"a","ç":"c","è":"e","é":"e","ê":"e","ë":"e","ì":"i","í":"i","î":"i","ï":"i","ñ":"n","ò":"o","ó":"o","ô":"o","õ":"o","ö":"o","ø":"o","ù":"u","ú":"u","û":"u","ü":"u","ý":"y","ÿ":"y","č":"c","š":"s","ž":"z","ł":"l","ń":"n","ś":"s","ć":"c","ż":"z","ź":"z","ř":"r","ě":"e","ů":"u","ą":"a","ę":"e","ß":"ss","đ":"d"};
function fbFold(s){ return String(s).toLowerCase().replace(/[^\u0000-\u007f]/g,function(c){ return FB_PLAIN[c]||c; }); }
/* which language's rules for this word (lower case, diacritics kept), or "" for none */
function fbLang(low,country){
  var c=String(country||"").toLowerCase(), h=FB_HINT[c]||"", i, sig="";
  for(i=0;i<FB_SIGS.length;i++) if(FB_SIGS[i][1].test(low)){ sig=FB_SIGS[i][0]; break; }
  if(!sig&&c&&!FB_ENG[c]) for(i=0;i<FB_SIGW.length;i++) if(FB_SIGW[i][1].test(low)){ sig=FB_SIGW[i][0]; break; }
  if(sig){ if(sig==="cs"&&h==="sl") return "sl"; if(sig==="pl"&&(h==="cs"||h==="sl")) return h; if(sig==="de"&&h==="sc") return "sc"; if(sig==="nl"&&h==="fr") return "fr"; return sig; }
  if(!h) return "";
  if(h==="nl"&&/(^|[^a-z])(eau|ois)|[éè]/.test(low)) return "fr";
  if(FB_FIT[h]&&!FB_FIT[h].test(low)) return "";
  if(FB_NOT[h]&&FB_NOT[h].test(low)) return "";
  if(h==="ja"&&!/^(?:[kgsztdnhbpmrwfj]y?[aiueo]|y[auo]|[aiueo]|n(?![aiueoy]))+$/.test(low.replace(/(sh|ch|ts)/g,"s").replace(/oh|ou|oo|uu/g,"o").replace(/([kstpgdbzjf])\1/g,"$1"))) return "";
  return h;
}
function fbWord(word,lang){
  var L=FBL[lang]; if(!L) return null; var s=String(word).toLowerCase(), i;
  if(lang!=="it"&&lang!=="ja") s=s.replace(/([b-df-hj-np-tv-z])\1$/,"$1");   /* a doubled last letter is one sound */
  for(i=0;i<L.length;i++) s=s.replace(L[i][0],L[i][1]);
  s=s.replace(/[^\u0000-\u007f]/g,function(c){ return FB_FOLD[c]||""; });
  var adapt=FB_ADAPT[lang]||"";
  s=s.replace(/[aeiou]/g,function(v){ return adapt.indexOf(v)>=0?v:v.toUpperCase(); }).replace(/y(?![A-Zaeiou])/g,"I");
  /* the syllables: a run of consonants between two vowels goes to the following syllable, except that a cluster that cannot start a word keeps its first part behind */
  var toks=s.match(/[A-XZaeiou]|sh|ch|zh|th|ts|ny|ly|Y|\.|[^A-Za-z]|[a-z]/g)||[], isV=function(t){ return /^[A-XZaeiou]$/.test(t); }, syl=[], cur=null, run=[], k, n, j;
  var first=[]; for(k=0;k<toks.length&&!isV(toks[k]);k++) first.push(toks[k]);
  if(k>=toks.length) return null;
  cur={on:first,nu:toks[k],co:[]}; syl.push(cur); k++;
  while(k<toks.length){
    run=[]; while(k<toks.length&&!isV(toks[k])){ run.push(toks[k]); k++; }
    if(k>=toks.length){ cur.co=cur.co.concat(run); break; }
    var dot=run.indexOf("."); if(dot>=0) run.splice(dot,1);
    n=run.length; var on=n?1:0;
    if(dot>=0) on=n-dot; else {
      if(n>=2&&FB_OCP(run[n-2],run[n-1])) on=2;
      if(n>=3&&run[n-3]==="s"&&FB_OCP(run[n-2],run[n-1])) on=3;
      if(n>=3&&FB_S[run[n-2]+run[n-1]]) on=2;
    }
    cur.co=cur.co.concat(run.slice(0,n-on)); cur={on:run.slice(n-on),nu:toks[k],co:[]}; syl.push(cur); k++;
  }
  var out=syl.map(function(y){
    var on=y.on.join("").replace(/Y/g,"y"), v=y.nu, t, cd=y.co.join("").replace(/Y/g,"y");
    if(/[eiou]/.test(v)) t=y.co.length?(v==="e"&&y.co[0]==="r"?"eh":{e:"e",i:"i",o:"o",u:lang==="de"?"oo":"u"}[v]):{e:"eh",i:"ee",o:"oh",u:lang==="de"?"oo":"uh"}[v];
    else if(v==="C") return (on===""?"eye":on==="g"?"guy":on+"ye")+cd;
    else t=FB_CODE[v];
    return on+t+cd;
  });
  return out.join("-");
}
/* one name (first words, then the surname words) -> {first,last,changed}; a part no rule fires on comes back exactly as written */
function fbSplit(parts){
  var i=parts.length-1; if(i<=0) return [[],parts.slice()];
  while(i>1&&FB_PART[parts[i-1].toLowerCase()]&&parts[i-1].length<=5) i--;
  return [parts.slice(0,i),parts.slice(i)];
}
function respell(raw,country){
  var c=String(country||"").toLowerCase(), clean=String(raw||"").replace(/\s*\([^)]*\)/g," ").replace(/\s*"[^"]*"\s*/g," ").replace(/\s+/g," ").trim();
  var suf=clean.match(/^(.*?),?\s+(Jr\.?|Sr\.?|II|III|IV)$/i); if(suf) clean=suf[1].trim();
  var parts=clean.split(" ").filter(Boolean), res={first:"",last:"",changed:false};
  if(!parts.length) return res;
  var sp=fbSplit(parts), fw=sp[0], sw=sp[1];
  /* the first words: initials by letter name, a middle initial left out, a foreign first name by its respelling */
  var fo=fw.map(function(w,i){
    var dots=w.replace(/\./g,""), isInit=/^[A-Za-z]$/.test(dots)&&(w.length===1||w.charAt(1)==="."), two=/^[A-Z]{2}$/.test(dots)||/^([A-Za-z]\.){2,3}$/.test(w);
    if(two){ res.changed=true; return dots.toLowerCase().split("").map(function(ch){ return FB_LET[ch]; }).join("-"); }
    if(isInit){ res.changed=true; if(fw.length>1&&i>0) return ""; return FB_LET[dots.toLowerCase()]; }
    return w.split("-").map(function(p){
      if(FB_HINT[c]==="ja"&&fbLang(p.toLowerCase(),c)==="ja"){ var jr=fbWord(p,"ja"); if(jr&&jr!==p.toLowerCase()){ res.changed=true; return jr; } }
      var e=FB_FIRST[fbFold(p)]; if(e===undefined) return p;
      if(typeof e!=="string"){ var ok=e[1]===1?!!FB_FRC[c]:e.slice(1).indexOf(c)>=0; if(!ok) return p; e=e[0]; }
      res.changed=true; return e;
    }).join("-");
  }).filter(function(x){ return x!==""; });
  res.first=fo.join(" ");
  /* the surname words (particles included) */
  var glued=false, gm=sw.length===1?sw[0].match(/^(De|Van|Von|Di|Da|Du|Le|La)([A-Z][a-z']{3,})$/):null; if(gm){ sw=[gm[1],gm[2]]; glued=true; }
  var words=sw.slice(), langs=words.map(function(w){ return FB_PART[w.toLowerCase()]&&words.length>1?"part":fbLang(w.toLowerCase(),c); }), main="";
  langs.forEach(function(l){ if(l&&l!=="part"&&!main) main=l; });
  var lc=false, lo=words.map(function(w,i){
    var l=langs[i], low=w.toLowerCase();
    if(l==="part"){ if(!main) return w; var pv=FB_PART[low]; if(main==="es"&&low==="de") pv="deh"; if(main==="it"&&low==="de") pv="dee"; lc=true; return pv; }
    if(!l) return w;
    var parts2=w.split("-"), out=parts2.map(function(p){ var r=fbWord(p,l); return r&&r!==p.toLowerCase()?r:null; });
    if(out.every(function(x){ return x===null; })) return w;
    lc=true; return parts2.map(function(p,j){ return out[j]===null?p:out[j]; }).join("-");
  });
  res.last=lc?lo.join(glued?"-":" "):(glued?sw.join(""):lo.join(" ")); if(lc) res.changed=true;
  return res;
}
/* a typed name (the player's own): "AJ" / "A.J." / "J" said by letter names, digits said as numbers ("Mav55" = "Mav fifty-five"), the rest as typed */
function humanSay(t){
  return String(t).split(" ").map(function(w){
    var d=w.replace(/\./g,"");
    if(/^[A-Z]{2}$/.test(d)||/^([A-Za-z]\.){1,3}$/.test(w)||/^[A-Z]$/.test(w)) return d.toLowerCase().split("").map(function(c){ return FB_LET[c]; }).join("-");
    if(!/\d/.test(w)) return w;
    return w.replace(/(\d+)/g," $1 ").replace(/\d+/g,function(n){ return n.length>4||(n.length>1&&n.charAt(0)==="0")?n.split("").map(function(c){ return c==="0"?"zero":words(+c); }).join(" "):(n.length===4&&+n>=1900&&+n<2100?yearWords(+n):words(+n)); }).replace(/\s+/g," ").trim();
  }).join(" ").replace(/\./g," ").replace(/\s+/g," ").trim();
}
/* the whole speech form of a name the table does not know: "first last" (+ the suffix words), or null when no rule fires */
function respellFull(raw,country){
  var r=respell(raw,country); if(!r.changed) return null;
  return (r.first?r.first+" ":"")+r.last;
}

/* ---------------- era, tags ---------------- */
var ERAS=["e70","e80","e90","e00","e10","e20"];
function eraOf(y){ y=+y||2026; return y<1980?"e70":y<1990?"e80":y<2000?"e90":y<2010?"e00":y<2020?"e10":"e20"; }
function eraOK(tag,era){ var m=tag.match(/^(e\d0)(?:-(e\d0))?$/); if(!m) return null; var a=ERAS.indexOf(m[1]), b=ERAS.indexOf(m[2]||m[1]), e=ERAS.indexOf(era); return e>=a&&e<=b; }
var SERIES={sx:1,mx:1,smx:1};
var HYPE=["unbelievable","what a","statement","heartbreak","huge","monster","incredible","terrific"];
/* brief 71: the events whose bank has lines written to be shouted ("shout" tag) */
var SHOUTEV={holeshot:1,crash_remount:1,crash_out:1,crash_pile:1,multi_crash:1,lead_change:1,track_pass:1,pass_top:1,big_move:1,white_flag:1,laps_to_go:1,checkered:1,photo_finish:1,last_lap_battle:1,you_up:1,you_down:1};
var PRONOUN=/\b(he|him|his|he's|himself)\b/i;
var LINEEV={line_look:1,line_go:1,line_end:1};   /* the inside / outside lines: their templates tagged you say "he" and "him" of the person (or of the other man: no way to tell which), a person is never gendered */
/* action events: an analyst line spoken on its own (not as the follow-up of a call) must name the rider it is about */
var ACTION={lap_win:1,big_move:1,pass_top:1,war_won:1,wild_card:1,transfer_change:1,lead_battle:1,bubble:1,midpack_battle:1,teammates:1,privateer:1,runaway:1,
  out_of_cards:1,deadlock:1,kitty:1,you_up:1,you_down:1,lead_change:1,crash_remount:1,crash_out:1,multi_crash:1,crash_pile:1,holeshot:1,war_start:1,double_war:1,triple_war:1,last_lap_battle:1};
var YOULOW={halfway:1,laps_to_go:1,white_flag:1,show_open:1,race_intro_heat:1,race_intro_semi:1,race_intro_lcq:1,race_intro_qual:1,race_intro_main:1,race_intro_moto:1,lineup_gate:1,first_lap_order:1,heat_transfers:1,lcq_result:1,moto_done:1,overall:1,round_podium:1,records:1,championship_math:1};
var NAMED=/\{(rider|last|num|you|by|p1|last1|a|red|cutRider|bubble|star|riders|humans|aLast|bLast|cLast|otherLast|last2|bestBy|quickLast|redLast|secondLast|leaderLast|aheadLast|behindLast|hsLast|wLast|lLast|p4|p5|hchamp|hwinner|champion|oldLast|rivalLast|pickLast)\}/;
/* the talk and the passes on the track: an analyst line said on its own (not as the answer to a call) must name who it is about, or the
   room hears "that's a proper fight" without knowing whose */
var TALKEV={talk_battle:1,talk_you:1,talk_leader:1,talk_top5:1,talk_laps:1,talk_crash:1,talk_points:1,talk_stats:1,talk_season:1,talk_history:1,talk_venue:1,talk_series:1,talk_open:1,talk_recap:1,track_pass:1,talk_memory:1,rival_meet:1};
var TALKSOLO={talk_battle:1,talk_leader:1,talk_top5:1,talk_laps:1,talk_crash:1,talk_points:1,talk_stats:1,talk_season:1,talk_history:1,talk_recap:1,track_pass:1,talk_memory:1,rival_meet:1};
/* mxann4: the memory slots and what each holds (memory.js gives raw values: a rider id, a number, a city): nl / nf a rider's last / full name,
   o an ordinal, c a place, w a number in words, [one, many] a count, g a gap in seconds, y a year (the career only), s a series, r a race */
var MEMSLOT={last:"nl",oldLast:"nl",aLast:"nl",bLast:"nl",rivalLast:"nl",pickLast:"nl",red:"nf",second:"nf",third:"nf",you:"nf",
  placeA:"o",placeB:"o",placeC:"o",fromPlace:"o",bestPlace:"o",lastPlace:"o",ptsPlace:"o",place:"o",heatPlace:"o",pickPlace:"o",
  cityA:"c",cityB:"c",bestCity:"c",lastCity:"c",city:"c",rowN:"w",
  leadN:["point","points"],ptsN:["point","points"],timesN:["time","times"],roundsN:["round","rounds"],upN:["spot","spots"],winsN:["win","wins"],podN:["podium","podiums"],
  hitsN:["winner","winners"],picksN:["pick","picks"],seasonsN:["season","seasons"],hsN:["holeshot","holeshots"],marginS:"g",hyear:"y",hseries:"s",heatLabel:"r"};
MEMSLOT.qPlace="o";   /* [fix61] his place in today's qualifying (the pick's reason) */
/* the memory events (a line of these is a memory line: its facts carry claims) */
var MEMEV={season_story:1,analyst_pick:1,pick_result:1,talk_memory:1,round_wrap:1,career_note:1};
/* the post-race talk: the lines about the season (the table) and a simmed race's own summary (not post-race talk) */
var WRAPPTS={points_update:1,red_plate_change:1,championship_math:1,talk_points:1,season_champion:1};
var SIMSUM={sim_open:1,sim_wars:1,sim_result:1,sim_close:1,skip_open:1,skip_result:1,skip_close:1,heat_transfers:1,lcq_result:1,moto_done:1,walkover:1};
function wc(t){ var m=String(t).match(/[A-Za-z0-9'’-]+/g); return m?m.length:0; }
function sentenceCase(t){ t=String(t).replace(/\s+/g," ").trim(); t=t.charAt(0).toUpperCase()+t.slice(1); return t.replace(/([.!?]\s+)([a-z])/g,function(m,p,c){ return p+c.toUpperCase(); }); }

/* ---------------- a section of the track (LAYOUT-FORMAT.md features) ---------------- */
var SEC={whoops:["the whoops","in the whoops"],rhythm:["the rhythm section","in the rhythm section"],triple:["the triple","on the triple"],
  double:["the double","on the double"],tabletop:["the tabletop","on the tabletop"],stepup:["the step-up","on the step-up"],stepdown:["the step-down","on the step-down"],
  "big-jump":["the big jump","on the big jump"],sand:["the sand","in the sand"],hill:["the hill","on the hill"],offcamber:["the off-camber","in the off-camber"],
  start:["the start straight","on the start straight"],finish:["the finish-line jump","at the finish line"],bridge:["the bridge","on the bridge"],tunnel:["the bridge","on the bridge"]};
var SECPRI={whoops:9,triple:8,rhythm:8,"big-jump":8,double:7,tabletop:7,stepup:7,stepdown:7,sand:6,berm:5,offcamber:4,bridge:4,tunnel:4,hill:3,finish:2,start:1};
function sectionFromLayout(L,x){
  if(!L||!L.features||!(x>=0)) return null;
  var best=null, bs=-1, berms=0, bn=0;
  L.features.forEach(function(f){
    if(f.type==="berm"&&f.t0<=x) berms++;
    var p=SECPRI[f.type]; if(!p) return;
    var d=x<f.t0?f.t0-x:x>f.t1?x-f.t1:0; if(d>0.04) return;
    var sc=p*10-d*200; if(sc>bs){ bs=sc; best=f; bn=f.type==="berm"?berms+(f.t0>x?1:0):0; }
  });
  if(!best) return null;
  return {type:best.type,name:best.name||null,turn:best.type==="berm"?Math.max(1,bn):0};
}
function secWords(sec){
  if(!sec) return null; if(typeof sec==="string") sec={type:sec};
  if(sec.type==="berm"){ if(!(sec.turn>0)) return {n:V("the berm"),at:V("in the berm"),type:"berm"}; return {n:V("turn "+(sec.turn<10?words(sec.turn):sec.turn),"turn "+words(sec.turn)),at:V("in turn "+(sec.turn<10?words(sec.turn):sec.turn),"in turn "+words(sec.turn)),type:"berm"}; }
  if(sec.type==="big-jump"&&sec.name){ var nm=String(sec.name); return {n:V(nm,sayify(nm)),at:V("on "+nm,"on "+sayify(nm)),type:"big-jump"}; }
  var w=SEC[sec.type]; if(!w) return null;
  return {n:V(w[0]),at:V(w[1]),type:sec.type==="tunnel"?"bridge":sec.type};
}
function featureOf(L){
  if(!L||!L.features) return null; var f=L.features, has=function(t){ return f.filter(function(x){ return x.type===t; }); };
  var big=has("big-jump").filter(function(x){ return x.name; })[0]; if(big) return V(big.name,sayify(big.name));
  if(has("whoops").length) return V("the whoop section");
  if(has("sand").length) return V("the sand section");
  if(has("triple").length) return V(has("triple").length>1?"the triples":"that triple");
  if(has("rhythm").length) return V("the rhythm lanes");
  if(has("hill").length) return V("the hills");
  return null;
}

/* [fix61] the bank grows by the real places' own lines (one event, places.js); an event the intensity table does not know is calm or lively, never more */
function story61Bank(B){
  var P=PLC(), D, E=B.events; if(P&&!E.talk_place) E.talk_place={p:"F",t:"T0",w:[1,1],ttl:6,L:P.lines()};
  INT(); D=MX.IntensityData; if(D&&D.events) ["quali_open","quali_story","fan_open","wes_pick","talk_quali","talk_picks","fan_best","talk_place"].forEach(function(k){ if(!D.events[k]) D.events[k]={base:/^talk_place|fan_open/.test(k)?0:1,lo:0,hi:1,rules:[],lines:[]}; });
}

/* =====================================================================================================================================
   NUMBER 28: Adam and Eric, recorded once (mxwar/announce-rec.js). create({rec:true}) (or ann.set("rec",true)) reads the recorded bank instead of
   announce-lines.js: a line is a chain of UNITS ("Tomac!~Takes the lead!"), each unit a whole phrase that was recorded; a rider's name stands ALONE in its unit.
   Every line carries line.units (the caption of each unit = what the recorded voice says) and line.unitsSay (the same with the respelling of makes and
   letters). Without rec nothing here runs: the live bank, the live words, bit for bit.
   ===================================================================================================================================== */
/* a gap in seconds the way a caller says it (the recording has these and no others) */
function recGap(x){
  if(!(x>0)) return null;
  if(x<0.35) return "a few tenths";
  if(x<0.75) return "half a second";
  if(x<1.25) return "a second";
  if(x<1.75) return "a second and a half";
  if(x<2.25) return "two seconds";
  if(x<2.75) return "two and a half seconds";
  var n=Math.round(x); if(n>10) return "more than ten seconds";
  return words(n)+" seconds";
}
/* a slot value that is not a name, as the recording says it: ordinals in words, gaps rounded, any other number in words */
function recSlot(v){
  if(!v||v.rid!=null||v.pr||v.rids) return v;
  var c=String(v.c), m;
  if((m=/^(\d+(?:\.\d+)?) seconds?$/.exec(c))){ var gw=recGap(+m[1]); return gw?V(gw,gw):null; }
  if((m=/^(\d+)(?:st|nd|rd|th)$/.exec(c))){ var ow=ordWord(+m[1]); return V(ow,ow); }
  if(/\d/.test(c)){ var sw=String(v.s); return /\d/.test(sw)?null:V(sw,sw); }
  return v;
}
/* the template cut at "~" into units, every slot filled: {c, s, parts, units:[{c,s,k:[slot keys]}]} or null (a slot without a value) */
var RECPRE=/^(de|van|der|den|di|da|du|la|le|von|ten|ter|st|mc|mac)$/i;
function recLast(raw){
  var m=String(raw).match(/^(.*?),?\s+(Jr\.?|Sr\.?|II|III|IV)$/i), core=(m?m[1]:String(raw)).replace(/\s+/g," ").trim(), p=core.split(" ");
  if(p.length<2) return core?core.charAt(0).toUpperCase()+core.slice(1):core;
  var k=p.length-1; while(k>1&&RECPRE.test(p[k-1])) k--;
  var out=p.slice(k).join(" "); return out.charAt(0).toUpperCase()+out.slice(1);
}

/* the places as a caller says them ("at RedBud", "in San Diego": announce-rec.js Spots knows the outdoor tracks by the name everybody uses); the people of the history book by their last name, as every rider */
var RECAT={atCity:"city",atLast:"lastCity",atRv:"rvCity",atBest:"bestCity"}, RECWHO={hchamp:1,hwinner:1}, RECOF={plusMore:"plus"};   /* plusMore: "one lap" as "one more" */
/* the riders who are said by their whole name even when nobody else of that last name rides this season (Jett and Hunter Lawrence: "Lawrence" could be either; Phil, Jason: another Lawrence) */
function recWhole(n){ var W=MX.AnnounceRec&&MX.AnnounceRec.RecWhole; return !!(W&&W[n]===1); }
function recSpot(v){ var S=(MX.AnnounceRec&&MX.AnnounceRec.Spots)||{}, c=String(v.c), x=S[c]||"in "+c; return V(x,S[c]||"in "+String(v.s)); }
/* "for first", "that's first": a caller says "for the lead", "that's the lead" */
function recLead(pre,next){
  var m=/^([\s\S]*?)\b(up to)\s*$/i.exec(pre); if(m) return [m[1]+(m[2].charAt(0)==="U"?"Into ":"into "),"the lead"];
  m=/^([\s\S]*?)\b(running)\s*$/i.exec(pre); if(m&&/^\s*[.,!]/.test(next)) return [m[1]+(m[2].charAt(0)==="R"?"Out in ":"out in "),"front"];   /* "Maverick, out in front." */
  if(/\b(for|holding|want|that's)\s*$/i.test(pre)) return [pre,"the lead"];
  if(!/[A-Za-z]/.test(pre)){ if(/^\s+now\b/.test(next)) return ["","in front"]; if(/^\s+is on the line/.test(next)) return ["","the lead"]; }
  return null;
}
function recFill(text,sl){
  var re=/\{([A-Za-z0-9]+)\}|~/g, m, last=0, cur={c:"",s:"",q:"",k:[]}, units=[], parts=[], cp;
  function push(){ if(/[A-Za-z0-9]/.test(cur.c)){ var uc=sentenceCase(cur.c), us=sentenceCase(cur.s); var un={c:uc,s:us,k:cur.k}; if(cur.q!==cur.c) un.key=sentenceCase(cur.q); if(cur.nm){ un.nm=true; if(cur.rid!=null){ un.rid=cur.rid; if(cur.first){ un.first=cur.first; un.firstC=cur.firstC; } } } var f0=/[A-Za-z]/.exec(cur.c); if(f0&&f0[0]===f0[0].toLowerCase()) un.low=true; units.push(un); } cur={c:"",s:"",q:"",k:[]}; }
  function lit(t){ if(!t) return; var tc=t.replace(/\d+/g,function(d){ return d.length===4&&+d>=1900&&+d<2100?yearWords(+d):words(+d); }); cur.c+=tc; cur.q+=tc; cur.s+=sayLit(t); parts.push({t:"lit",c:tc,s:sayLit(t)}); }
  while((m=re.exec(text))){
    lit(text.slice(last,m.index)); last=re.lastIndex;
    if(m[0]==="~"){ push(); continue; }
    var k0=m[1], v=sl[RECAT[k0]||RECOF[k0]||k0]; if(typeof v==="function") v=v();
    if(!v||v.c==null||v.c==="") return null;
    if(RECAT[k0]) v=recSpot(v); else if(k0==="plusMore") v=V(String(v.c).replace(/\s+laps?$/," more"),String(v.s).replace(/\s+laps?$/," more")); else if(k0==="atSection"&&v.c==="on the double") v=V("over the double");   /* ("on the double" is an idiom: in a hurry) */
    else if(RECWHO[k0]&&v.rid==null){ var rw=recWhole(v.c)?v.c:recLast(v.c); v={c:rw,s:rw,who:1}; }
    var rv=recSlot(v); if(!rv||rv.c==null||rv.c==="") return null;
    if(rv.c==="first"){ if(/\bfinishes\s*$/i.test(cur.c)) return null;   /* (nobody "finishes first": he takes the win, another line) */ var ld=recLead(cur.c,text.slice(last).split("~")[0]); if(ld){ cur.c=ld[0]; cur.q=ld[0]; cur.s=ld[0]; rv=V(ld[1]); } }
    cur.c+=rv.c; cur.q+=rv.key||rv.c; cur.s+=rv.s; if(v.rid!=null){ cur.rid=v.rid; cur.first=v.first; cur.firstC=v.firstC; } cur.k.push(k0); if(v.rid!=null||v.pr||v.who) cur.nm=(cur.k.length===1&&!cur.c.replace(rv.c,"").replace(/[^A-Za-z0-9]/g,""));
    var pt={t:"slot",k:k0,c:rv.c,s:rv.s}; if(v.rid!=null) pt.rid=v.rid; if(v.pr) pt.pr=v.pr; parts.push(pt);
  }
  lit(text.slice(last)); push();
  if(!units.length) return null;
  units.forEach(function(u,i){ var p=units[i-1]; if(p&&p.nm&&/,$/.test(p.c)&&!u.nm&&/^[A-Z][a-z']*/.test(u.c)&&!RECPROPER.test(u.c)) u.low=true; });   /* ("Roczen, ~Has the lead." is one sentence, however the bank writes it: "Roczen has the lead.") */
  cp=recCap(units); return {c:cp.c,s:cp.s,parts:parts,units:units};
}
/* the caption of a chain of units, the words exactly as they are said: a unit that goes on from the one before does not start with a capital, and a name that runs into its verb has its little pause in the voice, not in the
   caption ("Roczen is closing in.", "Tomac takes the lead!"); without a verb the comma stays ("Webb, half a second back.") */
var RECPROPER=/^(?:I|I'[a-z]+|Kawasaki|Yamaha|Honda|Suzuki|KTM|Husqvarna|GasGas|Beta|Adam|Eric|Round|Heat|Main|LCQ|January|February|March|April|May|June|July|August|September)\b/;
var RECVERB=/^(?!(?:points|plus|this|always|second|seconds|laps|less|across|riders|(?:just|only|still|never) (?:hold|bring|finish|the|enjoy|below|behind|ahead))\b)(?:is|isn't|are|aren't|has|hasn't|had|hadn't|would|wouldn't|should|could|must|might|picked|rode|topped|earned|owned|dropped|slipped|jumped|moved|pulled|stayed|tried|turned|was|wasn't|can|can't|won't|will|did|didn't|doesn't|couldn't|won|took|came|led|went|got|made|fell|lost|beat|swept|stole|started|finished|finally|crashed|qualified|looked|used|rode|missed|paid|proved|found|fought|called|wrote|let|said|kept|held|gave|hit|ran|set|put|just|only|already|never|still|[a-z]+s)\b/;
var RECAFTER=/^(?:is|isn't|has|hasn't|had|was|are|can|can't|could|won't|will|would|must|should|in|on|at|out|across|and|both|just|still|finally|needs|knows|wants|holds|wins|won|takes|rides|rode|races|keeps|gets|got|found|finds|crosses|made|makes|brings|started|smells|sits|set|sets|owns|hangs|gives|doesn't|carries|came|comes|wears|topped|sweeps|stays|seems|runs|put|picked|lost|locked|goes|follows|feels|earned|drops|chases|leads|that's|the|a|your|what|well|those|every|all|after|close|tight|level|same|right|left|one|three|fourth|fifth|somebody|settling)\b/i;
var LIVEJOIN=/((?:^|[.!?])\s*)(\{[A-Za-z0-9]+\})[,!]\s+([A-Za-z']+)/g, LIVEVERB=/^(?:is|isn't|has|hasn't|had|was|wasn't|are|can|can't|could|would|won't|will|must|should|does|doesn't|did|didn't|got|made|came|went|won|took|rode|put|set|found|started|picked|topped|earned|lost|looked|leads|needs|knows|wins|takes|holds|gets|keeps|wants|rides|crosses|comes|sits|goes|brings|shows|moves|runs|owns|makes|looks|hits|hangs|gives|follows|finds|carries|wears|ticks|tears|sweeps|storms|sets|seems|returns|races|puts|pulls|picks|launches|grabs|gains|feels|drops|dives|chases|rockets|smells|rails|twists|cuts|tries|stays|throws|stuffs|swings|squares|tucks|sends|skims|answers|sticks|pinches|washes|locks|lands|loses|catches|lets|turns|overjumps|cases|swaps)$/;   /* (the device voice's bank: a name that opens a sentence runs into its verb) */
var RECSHOUTV=/^(?!(?:just|only|already|never|still|finally)\b)/;   /* (a shouted name runs into its verb in the caption, never into an adverb: "Davies! Just like that, he's through!" stays two) */
function recCap(units){
  var c="", s="", sj=-1;
  units.forEach(function(u,ui){ var uc=u.c, us=u.s, nx=units[ui+1]; if(u.fn){ c+=(c?" ":"")+uc; s+=(s?" ":"")+us; return; }
    if(ui===sj) uc=uc.charAt(0).toLowerCase()+uc.slice(1);   /* (the verb a shouted name runs into, below) */
    else if(c&&u.low&&!u.nm&&!/[.!?]$/.test(c)) uc=uc.charAt(0).toLowerCase()+uc.slice(1);
    else if(c&&!u.nm&&!u.low&&/,$/.test(c)&&ui&&units[ui-1].nm&&!units[ui-1].fn&&RECAFTER.test(uc)) uc=uc.charAt(0).toLowerCase()+uc.slice(1);   /* "Cooper, Is out front." is "Cooper, is out front." (a unit recorded with its own capital that goes on from the name before it; the recording is untouched) */
    if(u.nm&&/[,!]$/.test(uc)&&nx&&!nx.nm&&nx.low&&!(ui&&units[ui-1].nm&&!units[ui-1].fn)&&RECVERB.test(nx.c.charAt(0).toLowerCase()+nx.c.slice(1))) uc=uc.slice(0,-1);
    else if(u.nm&&/!$/.test(uc)&&nx&&!nx.nm&&!nx.fn&&!nx.low&&!(ui&&units[ui-1].nm&&!units[ui-1].fn)&&!RECPROPER.test(nx.c)&&RECSHOUTV.test(nx.c.toLowerCase())&&RECVERB.test(nx.c.charAt(0).toLowerCase()+nx.c.slice(1))){ uc=uc.slice(0,-1); sj=ui+1; }   /* the caption of ONE spoken line reads as one sentence: "{last}! ~Has the holeshot!" is shown "Davies has the holeshot!" (the voice keeps its two recorded pieces and its shout; the say form is untouched) */
    if(s&&u.low&&!u.nm&&!/[.!?]$/.test(s)) us=us.charAt(0).toLowerCase()+us.slice(1);
    c+=(c?" ":"")+uc; s+=(s?" ":"")+us; });
  return {c:c,s:s};
}
/* names in one breath: a name and the words it runs into are ONE unit where the recording has them together ("Tomac takes the lead!": the well-known riders and the big calls); asked of the clip index (has).
   A verb follows the name directly, anything else after a comma ("Maverick, running third."); never the second of two names ("Webb, Tomac, side by side.") */
function recJoin(role,out,has){
  if(typeof has!=="function"||!out||!out.units) return out;
  var us=out.units, v=[], i, n=0;
  for(i=0;i<us.length;i++){ var a=us[i], b=us[i+1];
    if(a.nm&&b&&!b.nm&&b.low&&!(i&&us[i-1].nm)){ var sep=RECVERB.test(b.c.charAt(0).toLowerCase()+b.c.slice(1))?" ":", ", j=function(x,y){ return x.replace(/[,!.]+$/,"")+sep+y.charAt(0).toLowerCase()+y.slice(1); }, t=j(a.key||a.c,b.key||b.c), tc=j(a.c,b.c), ok=false; try{ ok=!!has(role,t); }catch(e){ ok=false; }
      if(ok){ var ju={c:tc,s:j(a.s,b.s),k:a.k.concat(b.k),joined:true}; if(t!==tc) ju.key=t; v.push(ju); i++; n++; continue; } }
    v.push(a); }
  if(n){ out.units=v; var cp=recCap(v); out.c=cp.c; out.s=cp.s; out.joined=n; }
  return out;
}

/* =====================================================================================================================================
   the commentator
   ===================================================================================================================================== */
function create(o){
  o=o||{};
  var B=BANK(); if(!B) throw new Error("MXWar.AnnounceLines is not loaded.");
  buildSay();
  var EV=B.events, REC=false, RB=null;
  story61Bank(B);   /* [fix61] the lines about the real places, the levels of the new events */
  /* number 28: the recorded bank (o.rec, or ann.set("rec",true)); needs mxwar/announce-rec.js, else the live bank stays */
  function recBank(){ return MX.AnnounceRec||req("./announce-rec.js"); }
  function setRec(on){
    on=!!on;
    if(on){ var RBk=recBank(); if(!RBk||!RBk.events){ REC=false; EV=B.events; return false; } RB=RBk; EV=RB.events; REC=true; A.names={}; }
    else { REC=false; EV=B.events; A.names={}; }
    recTable(on); return REC;
  }
  /* the intensity table rates the live bank's lines by their number: the recorded lines have other numbers and take their event's level (an empty table of lines) */
  function recTable(on){ try{ var D=MX.IntensityData; if(!D||!D.events) return; for(var k in D.events){ var e=D.events[k]; if(on){ if(e.lines&&!e._liveLines){ e._liveLines=e.lines; e.lines=[]; } } else if(e._liveLines){ e.lines=e._liveLines; delete e._liveLines; } } }catch(x){} }
  var A={G:null,R:null,rmap:null,race:null,round:null,now:0,q:[],seq:0,id:0,usedRn:{},rs:((o.seed==null?(Date.now()&0x7fffffff):o.seed)>>>0)||1,
    booth:{until:0,cur:null,lastEnd:-1e9,lastWho:null,run:0,lastAction:-1e9,lastPri:0,lastEv:"",fb:false},
    recent:[],hype:{},bags:{},named:{},cd:{},names:{},sid:null,rounds:{},used:{},
    sit:{party:false,lcqSaid:false,redHist:[],redSeen:-1,clinched:false},
    story:{kind:"leader",label:"the leader",riders:[],ids:[],section:null,lap:0,at:0,until:0},shotInfo:null,
    track:{layout:o.layout||null,sectionAt:o.sectionAt||null,features:null},hist:[],paused:false,pausedAt:0,
    showRing:{},showNo:0,longRing:{},longNo:{},longCur:null,night:{key:"",set:{},cur:{}},   /* N5: the show lines used in the last shows (id -> show number), the facts told this night (a round) and in this show */
    said:{},saidN:0,   /* the texts said in the last 10 minutes (a hash of the caption -> when): no line is said twice inside 10 minutes */
    tk:{at:{},pair:{},rider:{},sig:{},gap:null,wait:0,n:0,ctxAt:-1e9,last:null},hb:null,   /* talk: when each topic, pair and rider was last talked about */
    mem:null,menv:null};   /* mxann4: the ledger of what the booth SAID about the season (memL), the brain's environment for the round (memEnv) */
  if(o.rec) setRec(true);
  var say=typeof o.say==="function"?o.say:function(){}, capt=typeof o.caption==="function"?o.caption:null, onStory=typeof o.onStory==="function"?o.onStory:null;
  var sayNames=o.sayNames||{};

  var TR=MX.Truth?MX.Truth.make({A:A,rows:function(){ var c=rclock(); return c!=null?liveRows(c):null; },ord:function(n){ return ordV(n).c; },human:isHumanSeat,name:function(s){ var n=nameRec(seatId(s)); return n&&n.last?n.last.c:""; },laps:function(){ var tm=A.R&&A.R.tm; return tm?tm.Lf>0?tm.Lf:tm.L|0:0; }}):null;   /* truth.js: what is not true this second is not said; the breath between the lines */
  function rnd(){ var t=(A.rs=(A.rs+0x6D2B79F5)>>>0); t=Math.imul(t^(t>>>15),t|1); t^=t+Math.imul(t^(t>>>7),t|61); return ((t^(t>>>14))>>>0)/4294967296; }
  function pick(a){ return a[Math.floor(rnd()*a.length)]; }
  function chance(p){ return rnd()<p; }
  function BMM(){ return REC&&MX.BoothMemory&&MX.BoothMemory.on?MX.BoothMemory:null; }   /* number 41: the memory over races (booth-memory.js) and the shape of tonight's race */
  function speedK(){ var s=o.speed; return s==="slow"?1.3:s==="fast"?0.45:1; }
  function chatK(){ var c=o.chatter; return c==="less"?0.5:c==="more"?1.35:1; }

  /* ---------------- the season and the race ---------------- */
  function G(){ return A.G; }
  function rider(id){ return A.G&&A.G.riders?A.G.riders[id]:null; }
  function seatId(s){ return A.rmap?A.rmap[s]:null; }
  function era(){ if(o.era) return typeof o.era==="number"?eraOf(o.era):String(o.era); return eraOf(A.G&&A.G.year); }
  var seasonCache={k:null,L:null};
  function sstand(){ var Gs=A.G; if(!Gs||!SN()) return []; var k=Gs.results.length+"|"+Gs.ri+"|"+(Gs.over?1:0); if(seasonCache.k!==k||seasonCache.G!==Gs){ seasonCache={k:k,G:Gs,L:SN().standings(Gs)}; } return seasonCache.L; }
  function redNow(){ var L=sstand(); return L.length&&L[0].pts>0?L[0].id:null; }
  function splace(id){ var L=sstand(); for(var i=0;i<L.length;i++) if(L[i].id===id) return L[i]; return null; }
  /* the season as the talk tells it during a race: the engine scores a round the moment its last race ends, while the picture still shows
     that last lap; until the winner is called the talk uses the standings and the results from before this round */
  function preRound(){ var r=A.race, rc=r&&r.rc; return !!(rc&&!r.ckSaid&&A.G&&(A.G.results||[]).some(function(x){ return x.ri===rc.ri; })); }
  function standNow(){ return preRound()&&A.race.rc.stand?A.race.rc.stand:sstand(); }
  function resNow(){ var R=(A.G&&A.G.results)||[]; if(!preRound()) return R; var ri=A.race.rc.ri; return R.filter(function(x){ return x.ri<ri; }); }
  function splaceNow(id){ var L=standNow(); for(var i=0;i<L.length;i++) if(L[i].id===id) return L[i]; return null; }
  function redPre(){ var L=standNow(); return L.length&&L[0].pts>0?L[0].id:null; }
  function stillAt(s,p){ var lv=rstand(); return !(lv.length&&lv[0].live)||placeIn(lv,s)===p; }   /* (one truth: a place planned at the line is said only while it is still his on the track) */
  function rstand(){ var R=A.R; if(!R||!RC()) return []; var lv=liveStand(R); return lv||RC().standings(R); }
  /* ONE TRUTH (brief 70, the CEO 2026-12-22: "The announcers should be announcing what's actually happened on the track"): in a beat race the order, the places and the gaps the
     booth reads are the live timing tower at the race clock the picture is at (the line order lagged by up to a lap, and a race ranked by cards gave the cards' order). The rows keep
     the standings' fields: laps (the leader's lap count minus the laps down) and t (ms behind the leader now), so between(a, b) = the seconds from a to b on the track. A race saved
     with the cards' order (Beat.rankOn) keeps its own standings. */
  function liveStand(R){
    var B=MX.Beat; if(!R.tm||R.tm.v!==4||!B||(B.rankOn&&B.rankOn(R))||!A.race||!A.race.gated) return null;
    var cl=rclock(); if(cl==null) return null;
    var rows=liveRows(cl); if(!rows||!rows.length) return null;
    var L0=rows[0].pr!=null?Math.floor(rows[0].pr):0;
    return rows.map(function(r){ var dn=r.dnf||r.status==="out"||r.status==="pits", ld=lapsDown(rows,r), P=R.r[r.s]||{};
      return { s:r.s, place:r.place, gap:r.gap, gs:dn?null:(typeof r.gs==="number"?r.gs:null), int:dn?null:r.int, laps:L0-ld, t:dn||typeof r.gs!=="number"?null:Math.round(r.gs*1000), dnf:dn?(r.dnf||R.tm.r[r.s].dnf||{why:"crash"}):null, out:!!dn, down:r.status==="down", crashes:P.crashes|0, outN:P.outN|0, lc:P.lc|0, live:true }; });
  }
  function placeIn(L,s){ for(var i=0;i<L.length;i++) if(L[i].s===s) return i+1; return 0; }
  function alive(L){ return L.filter(function(r){ return !r.out; }).length; }
  /* mxtime: a race with a time model hands over rows with the gap in SECONDS (gs: behind the leader; t / laps: the race time at the line); the old card gap (cgap, or the
     number in gap) is the fallback for a race without one and for the gate order. "Close" is within 2 s, a battle within 1 s, a bubble within 3 s. */
  function gapS(r){ return r&&typeof r.gs==="number"&&r.gs>=0?r.gs:null; }
  function gapC(r){ return r?(r.cgap!=null?r.cgap:(typeof r.gap==="number"?r.gap:null)):null; }
  function gapN(r){ var g=gapS(r); return g!=null?g:(gapC(r)==null?0:gapC(r)); }
  function isClose(r,n){ var g=gapS(r); return g!=null?g<=2:(gapC(r)!=null&&gapC(r)<=Math.max(2,Math.round(n/4))); }
  function between(a,b){ if(a&&b&&typeof a.t==="number"&&typeof b.t==="number"&&a.laps===b.laps) return (b.t-a.t)/1000; return null; }   /* seconds from a to b (b behind a), same lap */
  function bubbleNear(cr,bu){ var d=between(cr,bu); return d!=null?d<=3:cr.count-bu.count<=3; }
  function nearRows(a,b){ var d=between(a,b); return d!=null?Math.abs(d)<=1:Math.abs(a.count-b.count)<=1; }
  function isHumanSeat(s){ var R=rider(seatId(s)); return !!(R&&R.kind==="human"); }

  /* ---------------- names, numbers, makes as slot values ---------------- */
  function nameRec(id){
    var c=A.names[id]; if(c) return c;
    var R=rider(id); if(!R) return null;
    var raw=String(R.name||"").replace(/\s*\([^)]*\)/g," ").replace(/\s*"[^"]*"\s*/g," ").replace(/\s+/g," ").trim();
    var m=raw.match(/^(.*?),?\s+(Jr\.?|Sr\.?|II|III|IV)$/i), core=(m?m[1]:raw).trim(), suf=m?m[2].replace(/\./g,""):"";
    var parts=core.split(" "), human=R.kind==="human", plate=R.plate;
    var numv=plate!=null&&!REC?V("#"+plate,"number "+plateWords(plate)):null;   /* (number 28) the recording has names, no plates */
    var capFull=core+(suf?" "+suf:""), capLast=parts.length>1?parts[parts.length-1]:core;
    var sufS={JR:" Junior",SR:" Senior",II:" the second",III:" the third",IV:" the fourth"}[suf.toUpperCase()]||"";
    var e=SAYIDX[raw]||SAYIDX[core]||SAYIDX[R.name], sFull, sLast;
    if(e){ sFull=e[0]+" "+e[1]+sufS; sLast=e[1]; }
    else {
      var fb=human?null:respell(core,R.country);   /* (fix10) no row in the table: the rule-based reading (null result = the name as written) */
      if(fb&&fb.changed){ sFull=(fb.first?fb.first+" ":"")+fb.last+sufS; sLast=fb.last; }
      else { var dz=core.replace(/\./g," ").replace(/\s+/g," ").trim(), dp=dz.split(" "); sFull=dz+sufS; sLast=dp.length>1?dp[dp.length-1]:dz; }
    }
    if(human){
      var ov=sayNames[id]||sayNames[R.name], dflt=!ov&&/^player \d+$/i.test(raw);   /* (the tester: "Player 1" and "Player 2" are the names nobody typed; the name bank has a real "Player", so both were "Player") */
      if(!/[A-Za-z]/.test(raw)||/^you$/i.test(raw)||dflt||rude(raw)){ capFull=capLast=numv?numv.c:"the home rider"; sFull=sLast=numv?numv.s:"the home rider"; }   /* no letters, "You" or a rude word: the number, never read aloud on the family's TV */
      else { capLast=capFull; sFull=sLast=ov&&typeof ov!=="object"?String(ov):humanSay(core.replace(/[^A-Za-z0-9' .-]/g," ").replace(/\s+/g," ").trim())+sufS; }   /* the typed name (dots kept: "R.J." is two letters), its suffix said in full */
      /* number 33 (the CEO, 2026-12-26: "how to say your first and last name ... You can type it in there. The announcers should say last names only"): first, last and how each is said (saynames.js); a two-word name without it is split */
      var SN=MX.SayNames, pf=SN?SN.clean(ov&&typeof ov==="object"?ov:parts.length>1&&!ov&&!dflt&&!/^you$/i.test(raw)?SN.split(core):null):null;
      if(pf&&!rude(pf.f+" "+pf.l)){ var sayW=function(w,s){ return s?String(s).toLowerCase():humanSay(String(w).replace(/[^A-Za-z0-9' .-]/g," ").replace(/\s+/g," ").trim()); };
        capLast=pf.l||pf.f; sLast=pf.l?sayW(pf.l,pf.sl):sayW(pf.f,pf.sf); capFull=pf.f&&pf.l?pf.f+" "+pf.l:capLast; sFull=pf.f&&pf.l?sayW(pf.f,pf.sf)+" "+sLast:sLast; }
      else pf=null;
    }
    var mk=R.bike&&!/^(privateer|null|unknown)$/i.test(String(R.bike))?String(R.bike):null;
    c={id:id,full:V(capFull,sFull),last:V(capLast,sLast),num:numv,make:mk?V(mk,sayify(mk)):null,human:human,kind:R.kind,plate:plate};
    c.whole=c.full; c.whole.rid=id; if(capFull!==capLast){ c.full=V(capLast,sLast); c.full.whole=c.whole; }   /* number 33: "{rider}" is the last name now; fill() says the whole one now and then (wnOk), or where two of one name ride (wnTwin) */
    if(human&&pf) c.pf=pf;
    c.full.rid=id; c.last.rid=id; if(numv) numv.rid=id;   /* a recorded-voice player can tell which rider a slot names */
    if(REC) recName(c,R,raw,human,numv,id);   /* number 28: the recording knows last names and a list of first names; nobody else is called by it */
    A.names[id]=c; return c;
  }
  /* number 33: LAST NAMES ONLY, the first name too "once in a while when they're talking about somebody": never in a call of the action, a rider's whole name at most every 5 minutes, any whole name at most once a minute */
  var WNEV=/^(talk_|show_open|race_intro|lineup_gate|round_podium|overall|season_|analyst_pick|pick_result|career_note|round_wrap|quali_|wes_pick|fan_|crash_update|records)/;
  function wnOk(id){ if(id==null||!A.fillEv||!WNEV.test(A.fillEv)) return false; var w=A.wn||(A.wn={}); return A.now-(w[id]!=null?w[id]:-1e9)>300000&&A.now-(A.wnAt!=null?A.wnAt:-1e9)>60000; }
  /* two of one last name in this race (Jett and Hunter Lawrence): always the whole name */
  function wnTwin(id){ if(id==null) return false; if(A.twM!==A.rmap){ A.twM=A.rmap; A.tw={}; } if(A.tw[id]!=null) return A.tw[id]; var n=nameRec(id), l=n?String(n.last.c).toLowerCase():"", m=A.rmap||[], y=false, i, o2; if(l) for(i=0;i<m.length&&!y;i++) if(m[i]!=null&&m[i]!==id){ o2=nameRec(m[i]); y=!!(o2&&String(o2.last.c).toLowerCase()===l); } A.tw[id]=y; return y; }
  function wnSaid(parts){ (parts||[]).forEach(function(p){ if(p.w&&p.rid!=null){ (A.wn||(A.wn={}))[p.rid]=A.now; A.wnAt=A.now; } }); }
  /* number 28: in the recorded booth a rider is called by his last name; two well-known riders of one last name in one season (Jett and Hunter Lawrence) by the whole name (announce-rec.js RecFull has them);
     a person who typed a name that is not in the recorded list (MXWar.RecNames; of two words the first one) is called by his bike ("the Honda rider"), else "the home rider" */
  function recTwin(id,l){ var Rs=A.G&&A.G.riders, k; for(k in Rs) if(k!==String(id)&&Rs[k]&&Rs[k].kind!=="human"&&recLast(String(Rs[k].name||"").replace(/\s*\([^)]*\)/g," ").replace(/\s*"[^"]*"\s*/g," ").trim())===l) return true; return false; }
  function recName(c,R,raw,human,numv,id){
    var v;
    if(!human){ v=c.last; var rl=recLast(raw); if(RB&&RB.RecSame&&RB.RecSame[rl]) rl=RB.RecSame[rl]; if(rl&&rl!==v.c) v=V(rl,v.s); if(RB&&RB.RecFull&&RB.RecFull[raw]===1&&(recWhole(raw)||recTwin(id,rl))) v=V(raw,c.whole.s); else { var f1=MX.SayNames?MX.SayNames.exact(raw.split(" ")[0]):null; if(f1&&raw.split(" ").length>1){ v=V(v.c,v.s); v.first=f1; v.firstC=f1; } } v.rid=id; }   /* the caption is the surname as the plan has it: prefix words kept (De Coster, Van Nest), never a nickname or a second first name (Jet Browne -> Browne), a capital first letter */
    else {
      var RK=(RB&&RB.RecNames)||{}, core=String(raw).replace(/\s+/g," ").trim(), w1=core.split(" ")[0], nl=!/[A-Za-z]/.test(core)||/^(you|player \d+)$/i.test(core)&&!(sayNames[id]||sayNames[R.name]), d=!nl&&/^[A-Za-z][A-Za-z'-]*$/.test(w1)?RK[w1.toLowerCase()]:null;   /* nl: nobody typed a name ("You"): he is not called "You" ("You has made up three spots", said as the recorded name Yu): the bike or the home rider, as every unknown name */
      var SV=c.pf&&MX.SayNames?MX.SayNames.voice(c.pf):null, sf=!SV&&!d&&!nl&&MX.SayNames&&w1?MX.SayNames.find(w1):null;   /* number 33: the last name he typed, else the first, found among the recorded ones by spelling or by sound; the caption keeps his spelling */
      if(SV&&SV.call){ var cw=SV.last?c.pf.l:c.pf.f; v=V(cw,SV.call); if(SV.call!==cw) v.key=SV.call; if(SV.last&&SV.first){ v.first=SV.first; v.firstC=c.pf.f; } }
      else if(d&&!c.pf) v=V(d,d);
      else if(sf&&!c.pf){ v=V(w1,sf); if(sf!==w1) v.key=sf; }
      else if(R.bike&&RB&&RB.RecMakes&&RB.RecMakes.indexOf(String(R.bike))>=0) { v=V("the "+R.bike+" rider","the "+sayify(R.bike)+" rider"); c.byBike=true; }
      else { v=V("the home rider"); c.byBike=true; }
      v.rid=id;
    }
    c.last=v; c.full=v;
  }
  function riderSlots(sl,id,pre){ var n=nameRec(id); if(!n) return false; pre=pre||"";
    if(pre==="other"){ sl.other=n.full; sl.otherLast=n.last; return true; }
    sl[pre?pre:"rider"]=n.full; if(!pre){ sl.last=n.last; sl.num=n.num; sl.make=n.make; if(n.human) sl.you=n.full; } return true; }
  function listV(ids,useLast,sub){
    var ns=ids.map(nameRec).filter(Boolean); if(!ns.length) return null;
    var k=useLast?"last":"full", shown=ns.length>3?ns.slice(0,3):ns, more=ns.length-shown.length;
    var c=shown.map(function(n){ return sub&&sub[n.id]?sub[n.id].c:n[k].c; }), s=shown.map(function(n){ return sub&&sub[n.id]?sub[n.id].s:n[k].s; });
    function join(a,tail){ if(tail) return a.join(", ")+" and "+tail; return a.length<=2?a.join(" and "):a.slice(0,-1).join(", ")+" and "+a[a.length-1]; }
    var out=more?V(join(c,cntV(more,"more","more").c),join(s,words(more)+" more")):V(join(c),join(s));
    out.rids=ns.map(function(n){ return n.id; });   /* who the list names (the pronoun rule looks at it) */
    out.pr=shown.map(function(n){ return n.id; }); out.ids=ids.slice(); out.useLast=!!useLast;   /* mxann4: who it PRINTS (the person's name rules), and how to make it again with another reference */
    return out;
  }
  /* does the slot value print a home rider's name? (a name slot carries rid, a list of names rids) */
  function slotHuman(v){
    if(!v||typeof v==="function") return false;
    if(v.rid!=null){ var R=rider(v.rid); if(R&&R.kind==="human") return true; }
    if(v.rids) for(var i=0;i<v.rids.length;i++){ var R2=rider(v.rids[i]); if(R2&&R2.kind==="human") return true; }
    return false;
  }
  /* a template that prints a home rider's name through a slot ({by}, {red}, {last1} ...) never says he / him / his about the line */
  function printsHuman(text,sl){
    var re=/\{([A-Za-z0-9]+)\}/g, m; while((m=re.exec(text))) if(slotHuman(sl[m[1]])) return true;
    return false;
  }

  /* ---------------- the person's name (mxann4; the CEO, 2026-10-19 evening: "Seems like they are saying my name a lot, the announcers. They gotta get
     better with announcing more natural") ----------------
     A TV booth names a featured rider now and then and refers to him in between. Our people are never gendered (no he / she: ANNOUNCERS.md F.11),
     so between two mentions of the name the booth uses "the leader" while he leads the race, the rider's number ("#55", said "number fifty-five"),
     the surname of a two-word name once the full name has been said, a vocative left out ("Stay patient, Maverick." -> "Stay patient."; "For Maverick, that means ..." -> "That
     means ...") when the line answers one about the person (the same exchange: the follow-up of a call that named him, or a talk line right after
     the OTHER voice's line that named him; never a news line, never the same voice twice), or a template that needs no name. Per person (Party:
     each their own):
       the name       while the race is on (the gate to the checkered flag) again only PN_NAME (30 s) after it was last said, unless the moment is
                      BIG or HUGE (real emotion names the rider) or the line is the person's milestone of the night; outside the race (the pre-race
                      show, the race intro and the gate, his news after the flag, the wrap) PN_NEWS (8 s): a TV show names its featured rider in
                      each segment, the call of the race is where it grates; there the other voice may pick him up from the line before
                      after PN_SWAP (4 s), once ("Jess carries the red plate." / "Jess won in Anaheim last time out."), never back and forth;
       the number     only from Wes (he calls a rider by number and name; Hutch never does), and seldom: in the talk PN_NUM (60 s) after the
                      last number and 10 s after any reference, in a call of the action PN_NUMCALL (20 s) after the last number and
                      PN_REFCALL (12 s) after any reference ("Crine and #672" three times in a minute is the name problem again);
       a reference    (the name, the surname, the number) at most every PN_REF (10 s) outside the big moments;
       the last resort before a silence (A.tk.relax) eases them once: the name after 25 s, Wes's number 40 s after the last one;
       a template that cannot keep to them gives way to another template of the moment, another topic, or nothing;
       the talk turns to the race around the person for PN_REST (20 s) after a line about him: a talk line that would refer to him waits until
                      every other race topic was tried (his news, his calls and the big moments are not held);
       the number     also only in a line that names another rider too (a battle, a pass: "Smith and #55"), never "#55 turned a 57.2"; and when
                      the name is free, now and then for variety (Wes, one time in four, PN_NUMVAR 90 s after the last number).
     A said line carries facts.refs = [{id, how: "name" | "sur" | "leader" | "num" | "drop"}] (the tests check the budget on them). */
  var PN_NAME=30000, PN_REF=10000, PN_NUM=60000, PN_NUMCALL=20000, PN_REFCALL=12000, PN_NUMVAR=90000, PN_NEWS=8000, PN_SWAP=4000, PN_REST=20000, PN_FULL=180000;
  /* the person's news after the flag (his result, where it takes him, his points): his name again after 8 s */
  var PN_NEWSEV={result_rundown:1,heat_transfers:1,lcq_result:1,moto_done:1,overall:1,round_podium:1,points_update:1,season_champion:1,walkover:1};
  function pnOf(id){ var m=A.pn||(A.pn={}); return m[id]||(m[id]={name:-1e9,ref:-1e9,num:-1e9,full:-1e9,about:-1e9}); }
  /* a line about him was said lately (any reference, or a line about him with none) */
  /* (2026-12-27) the last two laps with the person in a fight up front (the top three or the last ticket, a rival within 2.5 s): that is his story, his name after PN_REF
     (a review: 19 s of nothing on the last lap, Ann second and closing, because her name was said 30 s before) */
  function pnFight(id){ var r=A.race; if(!(TR&&TR.closing()&&r&&r.gated)) return false; var s=A.rmap?A.rmap.indexOf(id):-1, c=rclock(), rows=s>=0&&c!=null?liveRows(c):null, x=rows?rowOf(rows,s):null; if(!x||!onTrack(x)) return false;
    if(!(x.place<=3||(r.cut>0&&Math.abs(x.place-r.cut)<=1))) return false; if(r.lap>=r.len&&lapsKnown()) return true; var nb=rows[x.place];   /* (the last lap itself: his place there is the story, alone in front too) */ return (x.place>1&&x.int!=null&&x.int<=2.5)||(!!nb&&nb.int!=null&&nb.int<=2.5); }
  function pnNameMs(id){ return pnFight(id)?PN_REF:PN_NAME; }
  function pnRest(id){ var p=A.pn&&A.pn[id]; return !!p&&A.now-Math.max(p.ref,p.about)<PN_REST; }
  /* his name was said inside PN_NAME (a line that would name him prefers a template that need not) */
  function pnHeld(ctx){ var f=ctx&&ctx.facts||{}, id=f.you!=null?f.you:((f.named||[]).filter(function(x){ var R=rider(x); return R&&R.kind==="human"; })[0]); if(id==null) return false; var p=A.pn&&A.pn[id]; return !!p&&A.now-p.name<(recPlain(id)?PN_PLAIN:pnNameMs(id)); }
  /* the last line said was about him and ended a moment ago: a line now may leave his name out (it answers that one) */
  /* (the line before printed him: his name, surname, number or "the leader", not a line that itself left him out; role: that line was the other voice's) */
  function pnExchange(id,role){ var L=A.hist[A.hist.length-1]; if(!L||A.now-lastEnd()>6000) return false; if(role&&L.role===role) return false; return ((L.facts&&L.facts.refs)||[]).some(function(x){ return x.id===id&&x.how!=="drop"; }); }
  /* the surname of a two-word name (its last word; the speech: the last word of the spoken form) */
  function surV(id){ var n=nameRec(id); if(!n||!n.human||n.byBike) return null;   /* ("the Honda rider" has no surname: "rider" alone has no recording, and every call about him was lost for three minutes, his win too) */ var c=String(n.full.c).split(" "), s=String(n.full.s).split(" "); if(c.length<2||!s[s.length-1]) return null; if(/^#/.test(n.full.c)) return null; var v=V(c[c.length-1],s[s.length-1]); v.rid=id; return v; }
  function numRef(id){ var n=nameRec(id); if(!n||!n.num) return null; var v=V(n.num.c,n.num.s); v.rid=id; return v; }
  /* how the person's slot sits in its template: "poss" (Maverick's), "voc" (", Maverick." / ", Maverick, and"), "vocs" (a sentence opening "Maverick, this is
     it."), "for" ("For Maverick, that means"), else "plain" (a subject or an object: the number fits there) */
  var VOCNEXT=/^(this|that|that's|take|keep|stay|bring|clean|go|come|hold|find|watch|don't|you|you're|your|just|let's|show|get|make|now|eyes|head|breathe|easy|nice|great|good|welcome|shake|stay|no|time|here|it's)\b/i;
  function pnOcc(text,i,len){
    var b=text.slice(0,i), a=text.slice(i+len); if(REC){ b=b.replace(/\s*~\s*/g," "); a=a.replace(/\s*~\s*/g," "); }   /* (number 28: the marks between the units are not words) */
    if(/^'s\b/.test(a)) return "poss";
    if(/,\s*$/.test(b)&&/^\s*[.!?]/.test(a)) return "voc";
    if(/,\s*$/.test(b)&&/^,\s+(and|but|or|so)\b/i.test(a)) return "voc";
    if(/(^|[.!?]\s+)$/.test(b)&&/^,\s+/.test(a)&&VOCNEXT.test(a.replace(/^,\s+/,""))) return "vocs";
    if(/(^|[.!?]\s+)For\s+$/.test(b)&&/^,\s+/.test(a)) return "for";
    return "plain";
  }
  function pnDrop(text,x){
    var b=text.slice(0,x.i), a=text.slice(x.i+x.len);
    if(x.kind==="voc") return b.replace(/,\s*$/,"")+a;
    if(x.kind==="vocs") return b+a.replace(/^,\s+/,"");
    if(x.kind==="for") return b.replace(/For\s+$/,"")+a.replace(/^,\s+/,"");
    return b+a;
  }
  function slotVal(sl,k){ var v=sl[k]; if(typeof v==="function") v=v(); return v; }
  function listSub(v,id,rep){ if(!v||!v.ids) return null; var sub={}; sub[id]=rep; return listV(v.ids,v.useLast,sub); }
  /* the people a filled line prints, from its pieces */
  function pnIds(parts){ var out=[]; (parts||[]).forEach(function(p){ if(p.t!=="slot") return; (p.rid!=null?[p.rid]:(p.pr||[])).forEach(function(id){ var R=rider(id); if(R&&R.kind==="human"&&out.indexOf(id)<0) out.push(id); }); }); return out; }
  /* a template filled for a line, held to the rules: null = nothing to change (out.refs set), false = this template cannot keep to them, else the line
     made again with each person's references as the rules allow. big: the moment is BIG or HUGE (the name is free). A dropped vocative leaves him
     out of the line: only in a line that answers one about him (the same exchange) */
  function pnPass(ev,tp,ctx,out,big){
    var hum=pnIds(out.parts); if(!hum.length){ out.refs=[]; return null; }
    var text=tp.text, sl=ctx.slots, over={}, refs=[], changed=false, now=A.now;
    for(var h=0;h<hum.length;h++){
      var id=hum[h], st=pnOf(id), keys=[], re=/\{([A-Za-z0-9]+)\}/g, m;
      while((m=re.exec(text))){ var v=slotVal(sl,m[1]); if(v&&(v.rid===id||(v.pr&&v.pr.indexOf(id)>=0))&&keys.indexOf(m[1])<0) keys.push(m[1]); }
      if(!keys.length) continue;
      if(big||ctx.nameAlways||now-st.name>=(PN_NEWSEV[ev]||!pnRacing()?(!pnRacing()&&pnSwap(id,tp.role)?PN_SWAP:PN_NEWS):recPlain(id)&&!(TR&&TR.closing())?(EV[ev].p==="F"?PN_PLAIN:PN_PLAINCALL):pnFight(id)?PN_REF:A.tk.relax?PN_NAME-5000:PN_NAME)){
        /* the number now and then for variety (a TV caller says "Smith and the 55" as often as the name): Wes, in a battle or a pass that names another
           rider too, one place in the line, PN_NUMVAR (90 s) after the last number, one time in four; never a big moment or his milestone */
        if(!big&&!ctx.nameAlways&&!A.tk.relax&&tp.role==="C"&&now-st.num>=PN_NUMVAR&&now-st.ref>=PN_REF&&pnOther(out,id)){
          var oF=pnOccs(text,keys,sl);
          if(oF.length===1&&oF[0].kind==="plain"&&chance(0.25)){ var vF=slotVal(sl,oF[0].k), nF=numRef(id), rF=vF&&nF?(vF.rid===id?nF:listSub(vF,id,nF)):null; if(rF){ over[oF[0].k]=rF; refs.push({id:id,how:"num"}); changed=true; continue; } }
        }
        /* the name; a two-word name is the surname once the full name was said in the last three minutes */
        var sv=now-st.full<PN_FULL?surV(id):null;
        if(sv){ for(var ki=0;ki<keys.length;ki++){ var v1=slotVal(sl,keys[ki]); over[keys[ki]]=v1.rid===id?sv:listSub(v1,id,sv); if(!over[keys[ki]]) return false; } changed=true; refs.push({id:id,how:"sur"}); }
        else refs.push({id:id,how:"name"});
        continue;
      }
      /* the name is held back: each place his slots sit */
      var occ=pnOccs(text,keys,sl);
      var plain=occ.filter(function(x){ return x.kind==="plain"; });
      if(occ.some(function(x){ return x.kind==="poss"||(REC&&x.kind!=="plain"); })||plain.length>1) return false;   /* (a recorded line is never said with a word cut out of it) */
      if(plain.length===1){
        var v0=slotVal(sl,plain[0].k), nv=null, how="num"; if(!v0) return false;
        /* he leads the race: "the leader" says who without a name (either voice), unless the line is about the lead itself ("the leader leads") */
        if(REC&&RECLIST[ev]) return false;   /* (a list of the first three with "the leader" in it is nobody's English: another line) */
        if(!v0.pr&&now-st.ref>=PN_REF&&!/\b(lead|leads|leading|led|leader|front)\b/i.test(tp.text)&&tp.tags.indexOf("lead")<0&&tp.tags.indexOf("leadNew")<0&&pnLeads(id)){ nv=V("the leader"); nv.rid=id; how="leader"; }
        else {
          var talkL=EV[ev].p==="F";   /* the number is Wes's, and seldom: in the talk 60 s after the last number (the last resort before a silence: 40 s), in a call 20 s; 10 s / 12 s after any reference */
          if(tp.role!=="C"||now-st.ref<(talkL?PN_REF:PN_REFCALL)||now-st.num<(talkL?(A.tk.relax?PN_NUM-20000:PN_NUM):PN_NUMCALL)) return false;
          if(!pnOther(out,id)) return false;   /* the number in a line about another rider too ("Smith and #55") */
          nv=numRef(id); if(!nv) return false;
        }
        over[plain[0].k]=v0.rid===id?nv:listSub(v0,id,nv); if(!over[plain[0].k]) return false;
        refs.push({id:id,how:how});
      } else {
        /* a line on its own still says who it is about: only an answer leaves him out (the follow-up of a call that named him; or a talk line, never his
           news nor a line that must name its rider on its own, right after the other voice's line that named him) */
        if(!(ctx.follow?pnExchange(id):(!(ACTION[ev]||TALKSOLO[ev]||PN_NEWSEV[ev])&&pnExchange(id,tp.role)))) return false;
        refs.push({id:id,how:"drop"});
      }
      occ.filter(function(x){ return x.kind!=="plain"; }).sort(function(a,b){ return b.i-a.i; }).forEach(function(x){ text=pnDrop(text,x); });
      changed=true;
    }
    if(!changed){ out.refs=refs; return null; }
    var o2=fill(text,Object.assign({},sl,over)); if(!o2) return false;
    o2.refs=refs; return o2;
  }
  /* where the person's slots (keys) sit in a template: [{k, i, len, kind (pnOcc; a list slot is "plain"), list}] */
  function pnOccs(text,keys,sl){ var occ=[], re2=/\{([A-Za-z0-9]+)\}/g, m2; while((m2=re2.exec(text))){ if(keys.indexOf(m2[1])<0) continue; var vv=slotVal(sl,m2[1]), isList=!!(vv&&vv.pr); occ.push({k:m2[1],i:m2.index,len:m2[0].length,kind:isList?"plain":pnOcc(text,m2.index,m2[0].length),list:isList}); } return occ; }
  /* the filled line names another rider too (a battle, a pass) */
  function pnOther(out,id){ return (out.parts||[]).some(function(p){ return p.t==="slot"&&((p.rid!=null&&p.rid!==id)||(p.pr&&p.pr.some(function(x){ return x!==id; }))); }); }
  /* outside the race: the other voice picks him up from the line before (which named him; the line before that did not: once, never back and forth) */
  function pnSwap(id,role){ var n=A.hist.length, L=A.hist[n-1], P=A.hist[n-2]; if(!L||L.role===role||A.now-lastEnd()>3000) return false;
    var nm=function(x){ return ((x&&x.facts&&x.facts.refs)||[]).some(function(r){ return r.id===id&&(r.how==="name"||r.how==="sur"); }); }; return nm(L)&&!(nm(P)&&L.at-(P.at+P.est)<10000); }
  /* his name may be said now (the race call: 30 s; outside the race: 8 s) */
  function pnFree(id,role){ var p=A.pn&&A.pn[id]; return !p||A.now-p.name>=(pnRacing()?(recPlain(id)?PN_PLAIN:pnNameMs(id)):role&&pnSwap(id,role)?PN_SWAP:PN_NEWS); }
  /* the race is on: from the gate drop to the checkered call (the name budget of the race call applies) */
  function pnRacing(){ var r=A.race; return !!(r&&r.gated&&!r.ckSaid&&!r.sim); }
  /* he leads the race right now (the order on the race clock, else the order at the line) */
  function pnLeads(id){ if(!A.race||!A.race.gated||A.race.ckSaid) return false; var rows=null; try{ rows=liveRows(); }catch(e){ rows=null; } var x=rows&&rows[0]; if(x) return seatId(x.s)===id&&racingRow(x); var c=A.race.cur&&A.race.cur[0]; return !!(c&&!c.out&&seatId(c.s)===id); }
  /* a line was said: the people it referred to, and how */
  function pnSaid(refs,ctx){
    (refs||[]).forEach(function(r){ var st=pnOf(r.id); if(r.how==="name"){ st.name=A.now; st.full=A.now; } else if(r.how==="sur") st.name=A.now; else if(r.how==="num") st.num=A.now; if(r.how!=="drop") st.ref=A.now; st.about=A.now; });
    var f=ctx&&ctx.facts; if(f&&f.you!=null&&rider(f.you)&&rider(f.you).kind==="human") pnOf(f.you).about=A.now;
  }
  /* the level a line would be said at, without spending anything (the moment's rules, the line's own kind; a follow-up takes its call's level) */
  /* brief 71 (the CEO 2026-12-22: "an exciting voice, like an actual announcer for motocross and supercross"): is this call one of the major moments (intensity.js overlay) or rated BIG or more by the table?
     Then render() prefers the lines written to be shouted ("shout"). A preference only: every other line stays a fallback, so a race never runs out of words. */
  function shoutWanted(ev,ctx){
    if(ctx.follow) return false;
    var IN=INT(), D=MX.IntensityData; if(!IN||!IN.flagsOf) return false;
    try{ var fl=IN.flagsOf(A,{ev:ev},ctx), ov=IN.overlay?IN.overlay(ev,fl,ctx):null; if(ov&&ov.cap!=null) return false; if(ov&&ov.min>=2) return true;
      var evd=D&&D.events&&D.events[ev]; return !!(evd&&IN.evalEvent(evd,fl).E>=2); }catch(e){ return false; }
  }
  function lvPreview(ev,tpl,ctx){
    var IN=INT(), D=MX.IntensityData; if(!IN||!IN.flagsOf||!D||!D.events) return 1;
    var evd=D.events[ev], ix=+String(tpl).split("#")[1], ln=evd&&evd.lines[ix]; if(!ln&&evd&&ix>=evd.lines.length) ln={d:0,max:3}; if(!ln) return 1;   /* (v48) a template added after the table was built takes its event's level */
    try{ var st=A.race&&A.race.lvs, E=ctx.follow&&st&&st.callE&&st.callE[ev]!=null?st.callE[ev]:IN.evalEvent(evd,IN.flagsOf(A,{ev:ev},ctx)).E; return Math.max(0,Math.min(ln.max,E+ln.d)); }catch(e){ return 1; }
  }

  /* ---------------- the race context (set up from the season's own state) ---------------- */
  function raceName(label){
    var l=String(label||""), m;
    if((m=l.match(/^Heat (\d+)$/))) return V("Heat "+m[1],"Heat "+words(+m[1]));
    if((m=l.match(/^Semi (\d+)$/))) return V("Semi "+m[1],"Semi "+words(+m[1]));
    if(l==="Semi") return V("the semi");
    if(l==="LCQ"){ if(!A.sit.lcqSaid){ A.sit.lcqSaid=true; return V("the LCQ","the Last Chance Qualifier"); } return V("the LCQ","the L C Q"); }
    if(l==="Last Chance") return V("the Last Chance");
    if(l==="Main Event") return V("the Main Event");
    if((m=l.match(/^Main (\d+)$/))) return V("Main Event "+m[1],"Main Event "+words(+m[1]));
    if((m=l.match(/^Moto (\d+)$/))) return V("Moto "+m[1],"Moto "+words(+m[1]));
    if(l==="Moto") return V("the moto");
    if(l==="Qualifying") return V("the qualifying race");
    return l?V(l,sayify(l)):null;
  }
  function stageName(st){ if(!st) return null; var l=st.label; if(st.kind==="semi") return V(st.races>1?"the semis":"the semi"); if(l==="LCQ") return V("the LCQ","the L C Q"); if(l==="Last Chance") return V("the Last Chance"); return V("the "+l.toLowerCase()); }
  function lcqOf(F){ var st=F&&F.qual?F.qual.filter(function(q){ return q.kind==="lcq"; })[0]:null; if(!st) return V("the LCQ","the L C Q"); return st.label==="Last Chance"?V("the Last Chance"):V("the LCQ","the L C Q"); }
  function setupRace(key,label,kind,n,ids,quiet,ri){
    var Gs=A.G; if(ri==null) ri=Gs?Gs.ri:0;
    var rc=roundCtxFor(ri), RG=Gs&&Gs.round&&Gs.round.ri===ri?Gs.round:null, rdef=RG?RG.races.filter(function(r){ return r.key===key; })[0]:null;
    var F=RG?RG.F:(rc?rc.F:null), cal=rc?rc.cal:null;
    /* a race simmed with its round already scored (the whole batch at once): its stage from the key ("heat1-2" = stage 1, race 2) */
    var km=String(key||"").match(/^([a-z]+)(\d+)-(\d+)$/), si=rdef?rdef.st:(km?(+km[2])-1:-1), stages=RG?RG.st:(F?F.qual:null);
    var st=si>=0&&stages?stages[si]:null, lastSt=st?si===stages.length-1:false;
    var len=rdef?rdef.len:(Gs&&Gs.race&&Gs.rkey===key?Gs.race.o.len:0), lapS=rdef&&rdef.lap>0?rdef.lap:(Gs&&Gs.race&&Gs.race.lapS>0?Gs.race.lapS:55), fl=rdef&&rdef.fl>0?rdef.fl:0;
    var r={key:key,label:label,kind:kind,i:rdef?rdef.i:(km?(+km[3])-1:(/^final-(\d+)$/.test(key)?(+key.split("-")[1])-1:0)),n:n,len:len,lapS:lapS,fl:fl,ids:ids?ids.slice():null,F:F,cal:cal,rdef:rdef,ri:ri,
      tm:0,tn:0,cut:0,next:null,stage:st,isFinal:!st,lap:0,lapAt:0,gateAt:0,gated:false,flagged:false,done:false,laps:[],prev:null,cur:null,hist:[],
      changes:0,changeLaps:[],wars:0,warsWon:{},hs:-1,cards:{},up:{},crashQ:[],lineCount:{},tokens:1,lastRO:-9,lastLB:-9,lastRun:-9,lastMid:-9,lastBubble:-9,lastTC:-9,
      led:{},startPlace:{},real:null,timed:null,clockSaid:{},timeUp:false,sideways:false,yellowNext:null,milestones:{},humanCd:{},sim:false,lapLens:[],
      lapWinN:0,rc:rc};
    if(st){
      r.tm=st.toMain|0; r.tn=lastSt?0:(st.toNext==="rest"?Math.max(0,n-r.tm):(+st.toNext||0));
      r.cut=r.tm>0?r.tm:r.tn; r.rest=st.toNext==="rest"&&!lastSt; r.elim=!lastSt&&st.toNext!=="rest"&&r.tn>0&&r.tm+r.tn<n;
      r.next=stages[si+1]||null;
    }
    /* the clock of a timed race (the era's rule, Round.realSpec; Half length halves the minutes): the lap the clock runs out on (k0) and the
       laps after it must agree with this race's own laps, or the race is called as a lap count */
    if(F&&RD()){
      var spec=RD().realSpec(F,kind,r.i,Gs.year);
      if(spec&&spec.min>0){
        var mins=spec.min*(Gs.o&&Gs.o.length==="half"?0.5:1), T=mins*60, t=0, k0=0;
        for(var k=1;k<=len;k++){ t+=k===1&&fl>0?fl:lapS; if(t>=T-1e-6){ k0=k; break; } }
        var plus=k0?len-k0:0;
        if(k0&&plus>=1&&plus<=3) r.timed={min:mins,sec:T,k0:k0,plus:plus};
      }
      try{ r.real=RD().realRace(cal,F,kind,r.i)||null; }catch(e){ r.real=null; }
    }
    if(F){ r.olympic=F.overall==="olympic"; r.motos=F.finals?F.finals.races:1; r.tc=!!F.isTC; }
    if(A.race&&A.race.callLog&&A.race.callLog.length&&(A.race.key!==key||(A.race.sid&&Gs&&A.race.sid!==Gs.sid))&&!A.race.flushed){ var DL=A.dayLog||(A.dayLog=[]); DL.push({ key:A.race.key, L:A.race.callLog }); if(DL.length>6) DL.shift(); }   /* (what was called live in the races before: the look back says it again over the clip) */
    r.sid=Gs?Gs.sid:null; A.race=r;
    { var bm0=BMM(); if(bm0&&!quiet) bm0.begin(key+"|"+(Gs&&Gs.sid||"")); }   /* number 41: a race: the counter goes on, the shape is drawn */
    if(Gs&&Gs.race&&Gs.rkey===key){ A.R=Gs.race; A.rmap=Gs.rmap?Gs.rmap.slice():(ids?ids.slice():null); }
    else { A.R=null; A.rmap=ids?ids.slice():null; }
    recLaps(r);
    checkCompressed();
    return r;
  }
  /* a race whose laps are shown much shorter than the real lap (the 2D view at 6-14 s a lap) is not a race against a clock on screen:
     it is called as a lap count (no "ten minutes to go" in a race that takes three minutes to watch) */
  function checkCompressed(){ var r=A.race; if(r&&r.timed&&Lms()<0.5*r.lapS*1000){ r.timed=null; r.compressed=true; } }
  /* one round's context (kept per round: a round's lines still name ITS venue after the season has moved on to the next round) */
  function roundCtxFor(ri){
    var Gs=A.G; if(!Gs) return null; if(ri==null) ri=Gs.ri;
    var key=Gs.sid+"|"+ri, rc=A.rounds[key];
    if(!rc){
      var cal=Gs.cal[Math.max(0,Math.min(ri,Gs.cal.length-1))], res=(Gs.results||[]).filter(function(x){ return x.ri===ri; })[0];
      rc=A.rounds[key]={key:key,ri:ri,cal:cal,redBefore:res?redBeforeFrom(res):redNow(),opened:false,F:null,stand:res?null:sstand().map(function(x){ return Object.assign({},x); })};   /* stand: the standings as the round began */
    }
    if(!rc.F){ if(Gs.round&&Gs.round.ri===ri) rc.F=Gs.round.F; else if(rc.cal&&SN()){ try{ rc.F=SN().calFormat(Gs,rc.cal); }catch(e){ rc.F=null; } } }
    return rc;
  }
  function roundCtx(){ return roundCtxFor(A.G?A.G.ri:0); }
  /* the points leader before a round that is already scored (a simmed round): the most points without that round's (a tie: unknown) */
  function redBeforeFrom(res){ var Gs=A.G, best=null, bp=0, tie=false; for(var id in Gs.pts){ var p=(Gs.pts[id]||0)-((res.pts&&res.pts[id])||0); if(p>bp){ bp=p; best=id; tie=false; } else if(p===bp&&p>0) tie=true; } return tie?undefined:best; }
  /* per-rider laps led etc. from the race object (survives the season clearing G.race at the flag: we hold our own reference) */
  function lapNo(){ return A.race?A.race.lap:0; }
  function Lms(){
    var r=A.race; if(!r) return 10000;
    if(o.lapMs>0) return o.lapMs;
    if(r.lapLens.length>=2){ var a=r.lapLens.slice(-3).sort(function(x,y){ return x-y; }); return a[a.length>>1]; }
    return r.lapS*1000;
  }
  function lapLen(b){ var r=A.race; if(b===1&&r&&!(o.lapMs>0)&&r.lapLens.length<2&&r.fl>0) return r.fl*1000; return Lms(); }

  /* ---------------- the context of one line: tags + slots + facts ---------------- */
  function baseCtx(){
    var Gs=A.G, r=A.race, rc=(r&&r.rc)||roundCtx(), tags={}, sl={}, f={lap:lapNo(),race:r?r.key:null};
    if(Gs){ tags[Gs.series]=1; tags[era()]=1; }
    var e=era(); tags[e]=1;
    if(Gs){
      var cal=rc&&rc.cal, ri=rc?rc.ri:Gs.ri;
      if(cal){ sl.city=placeV(cal.city); sl.venue=placeV(cal.venue||cal.city); }
      /* a Supercross (or SMX) night is in a stadium, or on a speedway's grounds (Daytona, Talladega ...): "the building is full" is only for a stadium */
      if(Gs.series!=="mx") tags[venueKind(cal,A.track.layout)]=1;
      if(rc&&rc.F&&rc.F.finals&&rc.F.finals.kind==="main") tags.hasmain=1;   /* the night ends with a Main Event (the 1974-76 nights and the outdoor days are motos) */
      sl.year=V(String(Gs.year),yearWords(Gs.year));
      sl.cls=clsV(Gs.cls);
      sl.series=seriesV(Gs);
      /* the era's own words: the red plate marks the points leader from 2012 (before, the leader is "the points leader"); a four-fifty is
         the class from its data name (450cc from 2006) */
      if(Gs.year>=2012) tags.redplate=1;
      if(/^450/.test(String(Gs.cls))) tags.fourfifty=1;
      sl.rn=numV(ri+1); sl.rounds=numV(Gs.cal.length);
      slots61(sl,ri);   /* [fix61] {dayw}, {qword} */
      if(ri===0&&!Gs.one) tags.first=1; if(ri===Gs.cal.length-1&&!Gs.one) tags.last=1;
      var hum=Gs.humans||[]; if(hum.length) sl.humans=listV(hum,false);
      var red=redPre(); if(red){ sl.red=nameRec(red)?nameRec(red).full:null; var L=standNow(); if(L[1]){ sl.second=nameRec(L[1].id).full; var ld=L[0].pts-L[1].pts; if(ld>0) sl.leadN=cntV(ld,"point","points"); if(ld>0&&ld<=10) tags.ptsclose=1; } if(L[2]) sl.third=nameRec(L[2].id).full; }
      var wv=Gs.o&&Gs.o.war; if(wv){ if(wv.noDown) tags.nodown=1; else if(wv.version==="classic") tags.classic=1; else tags.three=1; }
      var feat=featureOf(A.track.layout); if(feat){ sl.feature=feat; tags.feature=1; }
      var lq=lcqOf(rc&&rc.F||(Gs.round&&Gs.round.F)); sl.lcq=lq;
    }
    if(r){
      tags[r.kind]=1; if(r.isFinal) tags.final=1;
      sl.race=raceName(r.label); sl.n=numV(r.n); sl.laps=numV(r.len);
      if(r.timed){ tags.timed=1; sl.min=numV(r.timed.min); sl.plus=cntV(r.timed.plus,"lap","laps"); } else tags.laps=1;
      if(r.kind==="moto"){ var mi=r.i+1; tags["moto"+mi]=1; sl.m=numV(mi); tags["motos"+(r.motos||1)]=1; if(r.motos>1&&mi>1){ var w1=firstFinalWinner(); if(w1) sl.m1winner=nameRec(w1).full; } }
      if(r.tc&&r.kind==="main"){ tags["main"+(r.i+1)]=1; if(r.i>0){ var w2=firstFinalWinner(); if(w2) sl.m1winner=nameRec(w2).full; } }
      if(r.olympic) tags.olympic=1; else if(r.isFinal&&r.motos>1) tags.pointsov=1;
      if(r.stage){ if(r.tm>0) tags.direct=1; else if(r.tn>0) tags.nodirect=1; if(r.rest) tags.rest=1; if(r.elim) tags.elim=1; tags[r.tm===1?"tm1":"tmn"]=1;
        sl.tm=numV(r.tm||r.tn); sl.tmN=cntV(r.tm,"spot","spots"); sl.tn=numV(r.tn); if(r.cut>0){ sl.cut=ordV(r.cut); tags.cut=1; } if(r.next) sl.nextStage=stageName(r.next); }
      var lap=lapNo(); if(lap>0){ sl.lap=numV(lap); var left=r.len-lap+1; if(left>=2&&lapsKnown()){ sl.left=numV(left); sl.leftN=cntV(left,"lap","laps"); } var cl0=lapsKnown()?null:clockLeft(); if(cl0!=null){ if(cl0<r.timed.sec/3) tags.late=1; if(cl0>=180) tags.plenty=1; if(cl0>=75) tags.time=1; } else { if(lap>r.len*2/3) tags.late=1; if(left>=5) tags.plenty=1; if(left>=3) tags.time=1; if(left<=1) tags.lastlap=1; }
        if(REC){ var clE=lapsKnown()?null:clockLeft(), lS=Lms()/1000; if(clE!=null?clE+r.timed.plus*lS<=210:left<=2||left*lS<=170) tags.end=1; if(clE!=null?clE<r.timed.sec*2/3:lap>r.len/3) tags.mid=1; } }   /* (number 28: "time is running out" only when it is: end = about three minutes to the flag, the laps after the clock counted in (outdoors two laps are four minutes); mid = a third of the race is over) */
      var humIn=(A.rmap||[]).filter(function(id){ var R=rider(id); return R&&R.kind==="human"; });
      if(humIn.length>=2) tags.party=1;
      if(A.rmap&&A.rmap[0]) sl.first=nameRec(A.rmap[0])?nameRec(A.rmap[0]).full:null;
      if(r.cur){ var lvb=rstand(); orderSlots(sl,lvb.length&&lvb[0].live?lvb:r.cur); }   /* (one truth: the leader and the top five named in any line are the live order on the track) */
      if(r.timed&&A.race.gated&&!r.timeUp){ var cl=clockLeft(); if(cl!=null&&cl>0) sl.clockNow=clockWords(cl); }
      if(A.G&&A.G.o&&A.G.o.war&&A.G.o.war.outLoses) tags.shortrule=1;
    }
    return {tags:tags,slots:sl,facts:f};
  }
  /* the running order as slots (p1..p5, last1..last3, the gap P1-P2) from a given standings list: the order AT THE LINE (before this lap's
     result) for lines spoken as the lap starts, the order after the lap for lines spoken once the race view has shown the passes */
  function orderSlots(sl,L){
    ["p1","p2","p3","p4","p5"].forEach(function(k){ delete sl[k]; }); ["last1","last2","last3","last4","gap"].forEach(function(k){ delete sl[k]; });
    if(!L) return;
    ["p1","p2","p3","p4","p5"].forEach(function(k,i){ if(L[i]&&!L[i].out) sl[k]=nameRec(seatId(L[i].s)).full; });
    ["last1","last2","last3","last4"].forEach(function(k,i){ if(L[i]&&!L[i].out) sl[k]=nameRec(seatId(L[i].s)).last; });
    if(L[1]&&!L[1].out) sl.gap=gapV(L[0].s,L[1].s,gapC(L[1]),gapS(L[1]));
  }
  /* the gap between two riders: the race view's seconds when it gives them (o.gapAt), else the cards between them; level on cards = no gap
     to speak of (a line that needs {gap} is skipped) */
  function secV(x){ return gapSecV(x); }
  function gapV(sa,sb,cards,secs){
    if(typeof o.gapAt==="function"){ try{ var x=+o.gapAt(sa,sb); if(x>0) return secV(x); }catch(e){} }
    if(secs!=null) return secs>=0.05?secV(secs):null;   /* mxtime: the race's own seconds; level (under a twentieth) = no gap to speak of */
    if(cards==null||!(cards>0)||cards>Math.max(12,Math.round((A.race?A.race.n:20)/2))) return null;
    return cntV(cards,"card","cards");
  }
  function clockWords(sec){ var m=Math.floor(sec/60); return m>=2?V(numV(m).c+" minutes",words(m)+" minutes"):m===1?V("one minute"):V("under a minute"); }
  /* the seconds left on the race clock. THE CLOCK ON THE SCREEN is the authority (the CEO, 2026-12-21: "the announcer says one minute to go when there are two
     minutes to go plus a lap"): beat.js clockHead counts the format's minutes down against the race clock the picture is at (rclock), and the laps shown
     are the quicker ones (PACE_SX / PACE_MX), so the old sum of the researched laps below ran about 1 / pace too fast. It stays only for a race with no time model. */
  /* the laps the race itself counts (o.len: the number the bridge counts in, beat.js synth) and its own clock (tm.fmt). The round's estimate (rdef.len) is older than the quicker laps (beat.js init raises o.len):
     in a timed main event the last lap was called up to seven laps early, with minutes still on the clock */
  function recLaps(r){
    var R=A.R, tm=R&&R.tm; if(!r||!tm||tm.v!==4||!R.o||!(R.o.len>0)) return;
    r.len=R.o.len|0; r.timed=tm.fmt&&tm.fmt.min>0?{min:tm.fmt.min,sec:tm.fmt.min*60,k0:Math.max(1,r.len-(tm.fmt.plus|0)),plus:tm.fmt.plus|0}:null;
  }
  /* ---- (number 28, the recorded mode, after the proof-reading) A CALL HOLDS TOGETHER ----
     WHO LEADS, AS THE LISTENER KNOWS IT. The bridge tells the booth of a change for the lead at most once in a few hands (beat.js bridge.lead), every other line reads the live order: "Roczen has the lead!" and, thirteen seconds
     later, "the leader won't give it up" about another man. r.tl = the seat the listener last heard to be in front, r.tlAll = everybody he has heard there. When somebody else is in front for more than a moment the booth says so
     before anything that names a leader (recLeadFix), at most every 8 s; in between no line names one (recLeadClash). A man who had the lead before "is back in front", one the listener still believes there "takes it right back" */
  /* what the race model's own messages leave out (it reports a new leader at most once in a few seconds): a new man in front is called as soon as he has held it for a moment; on the last lap the run to the flag is told */
  /* (2026-12-27, a review: "Hill wasn't up front after the first lap", he led from the holeshot) the place after lap one (r.startPlace: "has moved up since the first lap",
     "came through the field") is noted as lap one begins, when a live race still shows the gate order: noted again once the live leader has ridden lap one */
  function lap1Watch(){ var r=A.race; if(!r||!r.gated||r.sim||r.sp1||!TMm()) return; var c=rclock(), rows=c!=null?liveRows(c):null; if(!rows||!rows[0]||rows[0].pr==null||rows[0].pr<1) return; r.sp1=1; rows.forEach(function(x){ if(x.place>0) r.startPlace[x.s]=x.place; }); }
  function raceWatch(){
    var r=A.race, L; if(!REC||!r||!r.gated||r.sim||r.flagged||r.done||r.skipped||r.left) return; L=TR.leader();
    if(r.tl!=null&&L.s>=0&&L.s!==r.tl&&L.age>=700&&L.age<7000&&r.lwAt!==L.at&&A.now-(r.lwT||-1e9)>9000&&!A.q.some(function(x){ return !x.follow&&x.subj&&x.subj[0]===L.s&&(x.ev==="lead_change"||x.ev==="last_lap_battle"); })){
      r.lwAt=L.at; r.lwT=A.now; var ll=r.lap>=r.len&&lapsKnown();
      if(r.cur&&q(ll?"last_lap_battle":"lead_change",{role:"C",ctx:leadCtx({s:L.s,from:r.tl},ll),due:A.now,ttl:5,followP:0.4,story:ll?"last-lap":"lead-change",subj:[L.s]})){ r.changes++; r.changeLaps.push(r.lap); } }
    if(!r.llSaid&&r.lap>=r.len&&r.len>1&&lapsKnown()&&r.cur&&r.cur[0]&&L.lap>=0.3){ r.llSaid=1; if(!A.q.some(function(x){ return x.ev==="last_lap_lead"; })) q("last_lap_lead",{role:"C",ctx:lastLeadCtx(),due:A.now,ttl:9,pri:2,followP:0.35,story:"leader"}); }
    if(TMm()) youWatch(r);
  }
  /* (2026-12-27) the home rider's place as the picture shows it: a place won or lost is called that second. The lap's plan called it as the lap was decided,
     before the pass could be seen (truth.js said no: 28 of 65 of the person's passes went unheard, "loses a spot" never once). A crossing (the transfer
     line, the podium, the top ten) after 9 s, any other change after 16 s; a fall is the crash call's story */
  function youWatch(r){
    if((r.lap|0)<2||!r.humanCd) return; var c=rclock(), rows=c!=null?liveRows(c):null; if(!rows||!rows.length) return; var yw=r.yw=r.yw||{};
    humanSeats().forEach(function(s){
      var x=rowOf(rows,s), w=yw[s]; if(!x||!racingRow(x)){ yw[s]=null; return; } if(!w){ yw[s]={p:x.place}; return; } if(x.place===w.p) return;
      if(A.q.some(function(it){ return (it.ev==="you_up"||it.ev==="you_down"||/^crash_/.test(it.ev))&&it.subj&&it.subj.indexOf(s)>=0; })) return;
      var m={s:s,p:x.place,p0:w.p,d:w.p-x.place}, cross=(r.cut>0&&((m.p0>r.cut&&m.p<=r.cut)||(m.p0<=r.cut&&m.p>r.cut)))||((m.p0>3)!==(m.p>3))||((m.p0>10)!==(m.p>10));
      if(A.now-(r.humanCd[s]||-1e9)<(cross?9000:16000)) return;
      yw[s]={p:x.place}; r.humanCd[s]=A.now;
      q(m.d>0?"you_up":"you_down",{ctx:youCtx(m),due:A.now,ttl:4,pri:cross?2:1,story:"you",subj:[s],followP:lapLen(r.lap)>=15000?0.5:0});
    });
  }
  function recTold(s){ var r=A.race; if(!r||!(s>=0)) return; if(r.tl!==s){ r.tl=s; r.tlAt=A.now; } r.tlNew=null; (r.tlAll=r.tlAll||{})[s]=1; }
  function recFront(){ var r=A.race; if(!r||!r.gated||r.sim||r.ckSaid||r.skipped||r.left||!A.R||A.R.over||(r.flagged&&A.now>=(r.flagAt||0)-1500)) return -1; var L=rstand(); return L.length&&L[0].live&&!L[0].out?L[0].s:-1; }
  function recLeadFix(){
    var r=A.race; if(!r||r.tl==null) return false; var s=recFront(); if(s<0||s===r.tl){ r.tlNew=null; return false; }
    if(!r.tlNew||r.tlNew.s!==s) r.tlNew={s:s,at:A.now};
    if(TR&&TR.leader().s===s&&TR.leader().age>28000){ recTold(s); return false; }   /* (he took it half a minute ago: no news any more; the next line that names the leader names him) */
    if(A.q.some(function(x){ return x.ev==="lead_change"&&x.pri===3&&x.subj&&x.subj[0]===s&&x.due-A.now<1500; })) return true;   /* (his call is on its way: it goes first) */
    if(A.now-r.tlNew.at<1200||A.now-(r.tlAt||0)<8000) return false;
    var it=q("lead_change",{role:"C",pri:2,rank:1,ttl:3,budget:false,ctx:leadCtx({s:s,from:r.tl},false,true),story:"lead-change",subj:[s]}); if(!it) return false;
    if(A.now<lastEnd()+gapNeeded(it)){ A.q=A.q.filter(function(x){ return x!==it; }); return true; }
    if(emit(it)){ r.changes++; r.changeLaps.push(r.lap); return true; }
    A.q=A.q.filter(function(x){ return x!==it; }); return false;
  }
  function recLeadClash(ev,tp,ctx){ var r=A.race; if(!r||r.tl==null||ev==="lead_change"||ev==="last_lap_battle") return false; var s=recFront(); if(s<0||s===r.tl) return false;
    return /\{(p1|last1|p2|last2)\}/.test(tp.text)||!!(ctx.facts&&(ctx.facts.livePlace===1||ctx.facts.lp===1))||/\b(leaders?|leads|the lead|up front|out front|in front)\b/i.test(tp.text); }
  /* the gap as it was last TOLD (of two riders, in the words of recGap): "the lead is growing" after "eight seconds" is only said when it is more than that now */
  function recGapNote(a,b,g){ var r=A.race; if(!r||g==null||!(a>=0)||!(b>=0)) return; (r.gapT=r.gapT||{})[a+">"+b]={g:g,at:A.now}; }
  function recTrend(kind,a,b,g){ var r=A.race, x=r&&r.gapT&&r.gapT[a+">"+b]; if(!x||A.now-x.at>240000) return true; var same=recGap(x.g)===recGap(g);
    if(kind==="growing"||kind==="away") return g>x.g&&!same; if(kind==="shrinking"||kind==="closing") return g<x.g&&!same; return same; }
  /* what a line told, kept as it is said */
  function recNote(it,ctx,out){
    var ph=recPhrases(String(out.tpl)&&tplRole(out.tpl),tplText(out.tpl)), u0=A.uAt||(A.uAt={}); ph.forEach(function(k){ u0[k]=A.now; });
    var r=A.race, f=ctx.facts||{}, ev=it.ev, tx=tplText(out.tpl), tg=tplTags(out.tpl), L; if(!r||!r.gated||r.ckSaid||r.sim) return;
    if(/\{(last3|p3)\}/.test(tx)) A.tk.top3={at:A.now,k:recTop3()};
    if(ev==="talk_crash"&&f.crash2&&tg.indexOf("lost")>=0) (r.lostT=r.lostT||{})[f.crash2.s]=1;   /* ("lost a lot in that crash", "paid a lot for that crash": once) */
    if(ev==="holeshot"){ recTold(f.seat); return; }
    if(ev==="lead_change"||(ev==="last_lap_battle"&&ctx.tags.lead)){ recTold((A.rmap||[]).indexOf(f.rid)); return; }
    if(/\{(p1|last1)\}/.test(tx)||(ev==="talk_you"&&f.lp===1)||(ev==="talk_battle"&&f.livePlace===1)) recTold(recFront());
    if(ev==="talk_battle"&&f.seats&&f.seats.length>1){ if(/\{gap\}/.test(tx)) recGapNote(f.seats[0],f.seats[1],f.gapS); if(tg.indexOf("many")>=0) A.tk.trio={at:A.now,s:f.seats.slice(0,3)}; }
    else if(ev==="talk_you"){ var me=(A.rmap||[]).indexOf(f.you); if(/\{gapA\}/.test(tx)) recGapNote((A.rmap||[]).indexOf(f.ahead),me,f.gapA); if(/\{gapB\}/.test(tx)) recGapNote(me,(A.rmap||[]).indexOf(f.behind),f.gapB); }
    else if(ev==="talk_recap"&&f.order&&f.gap23!=null) recGapNote((A.rmap||[]).indexOf(f.order[1]),(A.rmap||[]).indexOf(f.order[2]),f.gap23);
    else if(/\{gap\}/.test(tx)){ L=rstand(); if(L[1]&&L[0].live) recGapNote(L[0].s,L[1].s,gapS(L[1])); }
  }
  /* the first three are read out once a minute while they stay the same (the order read and the running order are two events that know nothing of each other) */
  function recTop3(){ var L=rstand(); return L.length>2&&L[0].live?[L[0].s,L[1].s,L[2].s].join(","):""; }
  function recListed(tp){ var x=A.tk.top3, r=A.race; return !!(x&&r&&r.gated&&!r.ckSaid&&/\{(last3|p3)\}/.test(tp.text)&&A.now-x.at<60000&&x.k===recTop3()); }
  function recStart(){ var r=A.race; return !!(r&&r.gated&&!r.hsCalled&&(r.lap|0)<=1&&A.now<=(r.t1At||(r.gateAt||0)+9000)+1500); }
  /* AN ANSWER ANSWERS WHAT WAS SAID: a line about the trend, the three of them, the spots made up ... only after a call that told it (the state of the race alone is not enough: "Every lap so far. That's impressive." after "the lead
     is two and a half seconds"), and never the call's own words once more */
  var RECNEED={ledall:1,steady:1,growing:1,shrinking:1,closing:1,away:1,side:1,many:1,gainedStart:1,lostStart:1,changes:1,crashes:1,nocrash:1};
  function recFits(tp,call){ if(tp.tags.indexOf("fol")<0) return true; for(var i=0;i<tp.tags.length;i++){ var k=tp.tags[i]; if(RECNEED[k]&&call.tags.indexOf(k)<0) return false; if(/^q\d+$/.test(k)&&call.tags.indexOf(k)<0) return false;   /* (2026-12-28) q1, q2 ...: the answer written for that very question */ if((k==="big"||k==="small")&&call.tags.indexOf(k)<0&&!/\{gap/.test(call.tpl)) return false;
    if(k==="aheadClose"&&call.tags.indexOf("ahead")<0&&call.tags.indexOf("aheadClose")<0) return false; } return true; }
  function recEcho(a,b){ var W=function(x){ return String(x).toLowerCase().match(/[a-z']+/g)||[]; }, x=W(a), y=" "+W(b).join(" ")+" "; for(var i=0;i+1<x.length;i++){ if(i+2<x.length&&y.indexOf(" "+x[i]+" "+x[i+1]+" "+x[i+2]+" ")>=0) return true; if(x[i].length>4&&x[i+1].length>4&&y.indexOf(" "+x[i]+" "+x[i+1]+" ")>=0) return true; } return false; }
  /* the same fixed words (a phrase of three words or more without a slot) are not said again by the same man inside 45 s in another line: "Three riders in a line" and, six seconds later, "All in a line". The big calls are free */
  var RECTOGO=/^\{leftN?\}|^(?:one|two) laps? to go\b|^two to go\b/i;   /* ("Two laps to go" is one phrase, whatever the number and whatever follows) */
  function recPhrases(role,tx){ return String(tx).split("~").map(function(u){ return u.trim(); }).filter(function(u){ return RECTOGO.test(u)||(u.indexOf("{")<0&&wc(u)>=3); }).map(function(u){ return role+(RECTOGO.test(u)?"laps to go":u.toLowerCase().replace(/[^a-z' ]/g,"")); }); }
  function recUsed(ev,tp){ if(!EV[ev]||EV[ev].p==="I"||ev==="laps_to_go") return false; var w=A.tk.relax?20000:45000, ph=recPhrases(tp.role,tp.text);
    if(ph.indexOf(tp.role+"laps to go")>=0&&A.q.some(function(x){ return x.ev==="laps_to_go"&&!x.follow; })) return true;   /* (the call itself is a moment away) */
    return !!A.uAt&&ph.some(function(k){ return A.uAt[k]!=null&&A.now-A.uAt[k]<w; }); }
  /* nearly the same words by the same man inside 25 s (three words in a row of the written part: "One mistake, and that's a pass." and, six seconds later, "One mistake, and they all come by."): another line first; it is said when there is no other */
  function recSeqs(tx){ var out={}; String(tx).split("~").forEach(function(u){ u.split(/\{[A-Za-z0-9]+\}/).forEach(function(x){ var w=x.toLowerCase().match(/[a-z']+/g)||[]; for(var i=0;i+2<w.length;i++) out[w[i]+" "+w[i+1]+" "+w[i+2]]=1; }); }); return out; }
  function recNear(role,tp,out){ var S=null; for(var i=A.hist.length-1;i>=0&&i>A.hist.length-7;i--){ var L=A.hist[i]; if(A.now-(L.at+L.est)>25000) break; if(L.role!==role||!L.tpl) continue; if(L.units&&out.units.some(function(u){ return wc(u.c)>=4&&L.units.indexOf(u.c)>=0; })) return true; S=S||recSeqs(tp.text); var T=recSeqs(tplText(L.tpl)); for(var k in T) if(S[k]) return true; } return false; }
  /* a pass is Wes's call: Hutch's words about one ("That was no accident.", "a touch slow out of the turn") answer it; on their own nobody knows which pass he means */
  var RECWES={pass_top:1,track_pass:1};
  /* a man goes down: never called flat (his shouted name is there for the 500 names heard most; the others get the level line) */
  var RECCRY={crash_remount:1,crash_out:1,crash_pile:1};
  /* a man who has just gone down: for a minute nobody tells what he has won, where he was last week or how he qualified */
  var RECPAST={talk_history:1,talk_season:1,talk_memory:1,talk_quali:1,records:1};
  function recFell(ev,ctx){ var r=A.race, f=ctx&&ctx.facts, id=f&&f.named?f.named[0]:null, s; if(!RECPAST[ev]||!r||!r.gated||id==null||!r.crashLog) return false; s=(A.rmap||[]).indexOf(id); return s>=0&&r.crashLog.some(function(x){ return x.s===s&&x.at<=A.now&&A.now-x.at<60000; }); }
  /* the first turns and the last lap are the race's own: no bikes, no crowd, no history of the place over them */
  var RECIDLE={colour:1,venue:1,series:1,season:1,rider:1,place:1};
  function recBusy(){ var r=A.race; if(!r||!r.gated) return false; if((r.lap|0)<=1&&A.now<(r.t1At||(r.gateAt||0)+9000)+30000) return true; return r.len>1&&r.lap>=r.len; }
  /* a person whose name was not recorded ("the Yamaha rider"): seldom, or it sounds as if the caller had forgotten his name */
  var PN_PLAIN=300000, PN_PLAINCALL=120000;
  function recPlain(id){ if(!REC) return false; var x=nameRec(id); return !!(x&&x.byBike); }
  function recPassed(){ var r=A.race; return !!(REC&&r&&(r.changeLaps||[]).some(function(x){ return x>1; })); }   /* (number 28, the recorded mode) somebody passed for the lead after the first lap, called on the air: nobody "has led every lap", even if the count at the line says so */
  function lapsKnown(){ var r=A.race; return !(r&&r.timed&&A.R&&A.R.tm&&A.R.tm.fmt)||!!(r.timeUp&&r.lap>r.len-r.timed.plus); }   /* a timed race: the laps to go are known when the leader comes round after the clock has run out; until then nobody says "three laps to go" */
  function clockLeft(){
    var r=A.race; if(!r||!r.timed||!r.gated) return null;
    var tm=A.R&&A.R.tm;
    if(tm&&tm.fmt&&tm.fmt.min>0){ var rc=rclock(); if(rc!=null) return tm.fmt.min*60-rc/1000; }
    var lap=Math.max(1,r.lap), done=0, k; for(k=1;k<lap;k++) done+=k===1&&r.fl>0?r.fl:r.lapS;
    var cur=lap===1&&r.fl>0?r.fl:r.lapS, frac=Math.max(0,Math.min(1,(A.now-r.lapAt)/Math.max(1,lapLen(lap))));
    return r.timed.sec-(done+frac*cur);
  }
  function firstFinalWinner(){ var RG=A.G&&A.G.round; if(!RG) return null; var f=RG.races.filter(function(x){ return x.st<0&&x.res; })[0]; return f?f.res[0]:null; }

  /* ---------------- rendering one line from the bank ---------------- */
  /* NO CARD TALK (the CEO, 2026-12-21: "the cards shouldn't be on the screen at all, and the announcer should not be talking about the cards. It should be focusing on the race"):
     a template that says card / cards / deck / flip / dealt / shuffle / kitty / war, or fills a card slot ({card} {cardName} {cardp} {cards} ...), is never said, and the card
     events (the wars, the wild card, the kitty, the deadlock, the wars of a simmed race) are never called. The race itself stays: the order, the gaps in seconds, the laps, the
     clock, the passes, the crashes, the flag. o.cards = true (tests, an old page) brings the card talk back. The templates keep their numbers (a played line is remembered by id). */
  var CARDTALK=/\b(?:cards?|deck|decks|flip(?:s|ped|ping)?|dealt|shuffl\w*|kitty|wars?)\b|\{(?:card\w*|wcard|stack\w*|kitty\w*|wars?\w*)\}/i;
  var CARDTAG=/^(?:war|wars|warsWon|ywars)$/;   /* a template tagged for a war fact is card talk too */
  var CARDEV={war_start:1,double_war:1,triple_war:1,war_won:1,sim_wars:1,kitty:1,wild_card:1,deadlock:1};
  function parse(ev){ var E=EV[ev]; if(!E) return []; if(!E._p){ E._p=E.L.map(function(t,i){ var a=t.split("|"), tx=a.slice(2).join("|"); return {id:ev+"#"+i,role:a[0],tags:a[1]?a[1].split(" ").filter(Boolean):[],text:tx,card:CARDTALK.test(tx)||(a[1]?a[1].split(" ").some(function(t){ return CARDTAG.test(t); }):false)}; }); } return E._p; }
  function tplTags(id){ var i=String(id).indexOf("#"), P=i>0?parse(String(id).slice(0,i)):[], x=P[+String(id).slice(i+1)]; return x?x.tags:[]; }
  function tplRole(id){ var i=String(id).indexOf("#"), P=i>0?parse(String(id).slice(0,i)):[], x=P[+String(id).slice(i+1)]; return x?x.role:""; }
  function tplText(id){ var i=String(id).indexOf("#"), P=i>0?parse(String(id).slice(0,i)):[], x=P[+String(id).slice(i+1)]; return x?x.text:""; }
  function kcFocus(){ try{ var f=memFocus(); return f&&f.length?seatId(f[0]):null; }catch(e){ return null; } }
  var DAYBAD=/the first moto of the day|the last one of the day|biggest purse of the night/i;
  function eligible(tp,ctx){
    if(tp.card&&!o.cards) return false;   /* no card talk (see parse) */
    var e=era(), Gs=A.G;
    if(DAYBAD.test(tp.text)&&Gs&&dayProg()){ var smD=false; try{ smD=!!MX.Day.small(Gs); }catch(x){} if(/first moto of the day/i.test(tp.text)?!smD:smD) return false; }   /* (a day of two classes: the big class's moto one is not the first of the day, the small class's last moto is not the last, its main is not the night's biggest purse) */
    for(var i=0;i<tp.tags.length;i++){ var t=tp.tags[i], ok=eraOK(t,e);
      if(ok===false) return false; if(ok===true) continue;
      if(t==="hand"||t==="shout"||/^L[0-3]$/.test(t)||/^q\d+$/.test(t)) continue;   /* mxann4: a marker (the line names the other voice), not a condition: render() keeps such lines apart. brief 71: "shout" marks a line written to be SHOUT (short, a shout first, a "!"): render() prefers them for a major call */
      if(SERIES[t]){ if(!Gs||Gs.series!==t) return false; continue; }
      if(t.slice(0,3)==="kc_"){ var CW=MX.ClassWords; if(!CW||!CW.ok(t,ctx,Gs,A,kcFocus)) return false; continue; }   /* class2: the smaller class's lines (words-class.js) */
      if(!ctx.tags[t]) return false; }
    if(MX.ClassWords&&!MX.ClassWords.can(tp.text,Gs,A.race,tp.tags)) return false;
    return true;
  }
  /* the template with its slots filled: the caption (c), the speech form (s) and the pieces (parts: literal text and slots, raw, for a
     recorded-voice player that stitches names and numbers into carrier phrases) */
  function fill(text,sl){
    if(REC) return recFill(text,sl);   /* number 28: the recorded bank (units) */
    text=String(text).replace(LIVEJOIN,function(m,a,n,w){ return LIVEVERB.test(w.toLowerCase())?a+n+" "+w.charAt(0).toLowerCase()+w.slice(1):m; }).replace(/(\},\s+)([A-Z][a-z']*)/g,function(m,a,w){ return RECPROPER.test(w)?m:a+w.charAt(0).toLowerCase()+w.slice(1); });   /* one line reads as one sentence: "{last}! Has the holeshot!" and "{last}, is lurking." are said and shown "Davies has the holeshot!", "Davies is lurking." (a name in apposition, "Eric's pick, {last}, is", keeps its commas) */
    var miss=false, c="", s="", last=0, re=/\{([A-Za-z0-9]+)\}/g, m, parts=[];
    while((m=re.exec(text))){ var lit=text.slice(last,m.index); c+=lit; s+=sayLit(lit); if(lit) parts.push({t:"lit",c:lit,s:sayLit(lit)}); var v=sl[m[1]], wn=0; if(typeof v==="function") v=v(); if(!v||v.c==null||v.c===""){ miss=true; break; }
      if(v.whole&&(wnTwin(v.rid)||(!parts.some(function(p){ return p.w; })&&wnOk(v.rid)&&(wn=1)))) v=v.whole;   /* number 33 */
      c+=v.c; s+=v.s; var pt={t:"slot",k:m[1],c:v.c,s:v.s}; if(wn) pt.w=1; if(v.rid!=null) pt.rid=v.rid; if(v.pr) pt.pr=v.pr; parts.push(pt); last=re.lastIndex; }
    if(miss) return null;
    var tail=text.slice(last); c+=tail; s+=sayLit(tail); if(tail) parts.push({t:"lit",c:tail,s:sayLit(tail)});
    return {c:sentenceCase(c),s:sentenceCase(s),parts:parts};
  }
  var SAIDMS=2400000;   /* (v48) the same words are not said twice inside 40 minutes: a whole race (it was 10 minutes, and a 20-lap main event is longer: the same sentence came round twice in one race) */
  /* number 28: every unit of the line must be one the recording has (o.recHas(role,unit): the booth's clip index); with no index every unit passes (the tests ask the plan's list) */
  /* a stand-in for the person's name ("the leader", "the Yamaha rider") beside another name says that the one IS the other ("Webb, the Yamaha rider, side by side"), "the leader, holding the lead" says it twice, and nobody
     is spoken to by it ("the leader, stay close"): another line then */
  var RECLEADOK=/^(has company|won't give it up|is under pressure|has to (defend|answer|watch|hit|find)|can't (get away|relax|afford|hang on)|is riding (defense|smart)|is holding on|has some room|had some room|is pulling away|is breaking clear|just has to hang on|is making the bike wide|has a (whole train|rider right there)|has found a rhythm)\b/i;   /* "the leader" only where a rider in front is what the line is about ("The leader has company."), never in a replay, a count, a fact of the season */
  function recStand(out){ var us=out.units||[], lc=function(c){ return c.charAt(0).toLowerCase()+c.slice(1); };
    for(var i=0;i<us.length;i++){ if(!/^The (leader|home rider|[A-Z][\w-]* rider)[,!]?$/.test(us[i].c)) continue; var nx=us[i+1];
      if((us[i-1]&&us[i-1].nm)||(nx&&nx.nm)) return true;
      if(nx&&nx.low&&!RECVERB.test(lc(nx.c))&&!/^(holding|running|in|on|at|up|down|back|second|third)\b/i.test(nx.c)) return true;
      if(/^The leader/.test(us[i].c)&&!(nx&&RECLEADOK.test(nx.c))) return true;
      if(/^The leader/.test(us[i].c)&&us.some(function(u,k){ return k!==i&&/\b(the lead|first|leads|in front|out front)\b/i.test(u.c); })) return true; }
    return false; }
  /* (2026-12-28) a question is asked only when an answer can follow: for a question of the pairs (q1 ...) its own answer, for another question of a talk topic an answer of that topic
     (recorded, its conditions met, true this second, not one of the last lines, words not said in the last 40 minutes, no "he" when the home rider is in it). The handovers ("Eric, ...?") are answered by another topic: not looked at */
  function pairOK(ev,tp,ctx,hum){ var qm=null, h=o.recHas, t0=ctx.tags||{}, c2={tags:{}}, k, n, ask=/\?\s*$/.test(tp.text), P=parse(ev), rc={};
    tp.tags.forEach(function(x){ if(/^q\d+$/.test(x)) qm=x; });
    if(!qm&&!(ask&&EV[ev].p==="F"&&P.some(function(x){ return x.role==="A"&&x.tags.indexOf("fol")>=0; }))) return true;
    for(k in ctx) if(k!=="tags") c2[k]=ctx[k]; for(k in t0) c2.tags[k]=t0[k]; c2.tags.fol=1; if(ask) c2.tags.ask=1;
    n=tp.tags.indexOf("many")>=0?3:(tp.text.match(/\{(?:you|otherLast|last\d?|p\d|[abc]Last|[abc]|aheadLast|behindLast)\}/g)||[]).length; c2.tags[n>2?"trio":n===2?"duo":"solo"]=1;
    var call={tags:tp.tags,tpl:tp.text,text:tp.text,n:n}; A.recent.forEach(function(id){ rc[id]=1; });
    return P.some(function(x){ if(x.role!=="A"||x.tags.indexOf("fol")<0||(qm&&x.tags.indexOf(qm)<0)||rc[x.id]||(hum&&x.tags.indexOf("you")<0&&PRONOUN.test(x.text))||!eligible(x,c2)||!recFits(x,call)) return false;
      if(x.text.indexOf("{")>=0) return true;
      var pl=x.text.replace(/\s*~\s*/g," ").trim(), sd=A.said[fnv(pl)]; if(sd!=null&&A.now-sd<SAIDMS) return false;
      if(TR&&!TR.ok(ev,x,c2,{c:pl,s:pl,parts:[],refs:[],units:[]},true)) return false;   /* (truth.js: "who blinks first" only of a close front, no words without names on the last lap) */
      return typeof h!=="function"||x.text.split("~").every(function(u){ u=u.trim(); try{ return !u||!!h("A",u); }catch(e){ return false; } }); }); }
  function recAll(role,out){ var h=o.recHas; if(typeof h!=="function") return true; var us=out.units||[]; for(var i=0;i<us.length;i++){ var ok=false; try{ ok=!!h(role,us[i].key||us[i].c); }catch(e){ ok=false; }
    if(!ok&&us[i].nm&&/\.$/.test(us[i].c)){ var alt=(us[i].key||us[i].c).replace(/\.$/,","); try{ ok=!!h(role,alt); }catch(e){ ok=false; } if(ok) us[i].key=alt; }   /* a name said "closing" is recorded only for the names heard most: the level way stands in for it (the caption keeps its full stop) */
    if(!ok) return false; } return true; }
  /* number 33, the recorded men: "Roczen, ..." becomes "Ken Roczen, ..." once in a while in the talk: the recorded first name goes straight into the last one (o.recPair: both are there and the voice does not jump) */
  function recWholeName(role,out){
    var us=out.units||[], h=o.recPair, i; if(typeof h!=="function") return;
    for(i=0;i<us.length;i++){ var u=us[i]; if(!u.nm||u.rid==null||!u.first||(i&&us[i-1].nm)||(us[i+1]&&us[i+1].nm)||!wnOk(u.rid)) continue; var ok=false; try{ ok=!!h(role,u.first+",",u.key||u.c); }catch(e){ ok=false; } if(!ok) continue;
      us.splice(i,0,{c:u.firstC||u.first,s:u.first,key:u.first+",\u2060",k:[],nm:true,fn:true}); var cp=recCap(us); out.c=cp.c; out.s=cp.s; (out.parts=out.parts||[]).push({t:"w",rid:u.rid,w:1}); return; }
  }
  function render(ev,role,ctx,strict){
    if(CARDEV[ev]&&!o.cards) return null;   /* no card talk: a war, the wild card, the kitty and the deadlock are not called */
    var P=parse(ev).filter(function(tp){ return tp.role===role&&eligible(tp,ctx); });
    if(!P.length) return null;
    A.fillEv=ev;   /* number 33: is this talk, or a call of the action? */
    var now=A.now, rec={}; A.recent.forEach(function(id){ rec[id]=1; });
    /* a line that names a home rider never says he / him / his (a person is only ever "{you}") unless its template is tagged you */
    var humanRef=!!ctx.human||((ctx.facts&&ctx.facts.named)||[]).some(function(id){ var R=rider(id); return !!(R&&R.kind==="human"); }), solo=role==="A"&&!ctx.follow&&(ACTION[ev]||TALKSOLO[ev]);
    var handHold=A.now-(A.tk.handAt!=null?A.tk.handAt:-1e9)<(o.chatter==="more"?120000:180000);   /* mxann4: one of them names the other now and then, never every minute */
    if(REC&&ctx.follow&&ctx.call){ P=P.filter(function(tp){ return recFits(tp,ctx.call); }); if(!P.length) return null; }
    P=P.filter(function(tp){ if(rec[tp.id]) return false; if(tp.tags.indexOf("you")<0&&PRONOUN.test(tp.text)&&(humanRef||printsHuman(tp.text,ctx.slots))) return false; if(LINEEV[ev]&&ctx.tags.you&&PRONOUN.test(tp.text)) return false; if(solo&&!NAMED.test(tp.text)) return false; if(handHold&&tp.tags.indexOf("hand")>=0) return false; return true; });
    if(!P.length) return null;
    if(REC&&role==="C"&&!ctx.follow){ var pq=P.filter(function(tp){ return pairOK(ev,tp,ctx,humanRef); }); if(!pq.length) return null; P=pq; }
    if(ctx.onlyYou) P=P.filter(function(tp){ return tp.tags.indexOf("you")>=0; });
    if(ctx.ban){ var pbn=P.filter(function(tp){ return !ctx.ban.test(tp.text); }); if(!pbn.length) return null; P=pbn; }   /* N5: a line the moment cannot back (a pass over a clip with no pass in it) is never said */
    if(ctx.showT&&A.longCur){ var lr=A.longRing[A.longCur]||{}, ln=A.longNo[A.longCur]|0, pl=P.filter(function(tp){ var u=lr[tp.id]; return u==null||ln-u>4; }); if(pl.length) P=pl; else if(/^(color_|talk_|idle_|show_bridge|show_game_story)/.test(ev)) return null; }   /* (2026-12-28: a long show says no talk sentence of the four long shows of its kind before it: the talk is left out instead) */
    if(ctx.showT){ var wins=[8,4,2,1,0], wi, pw=[]; for(wi=0;wi<wins.length;wi++){ pw=P.filter(function(tp){ var u=A.showRing[tp.id]; return u==null||A.showNo-u>wins[wi]; }); if(pw.length){ P=pw; break; } } if(!pw.length&&role==="A") return null; }   /* (2026-12-29: 0 = this very show: "was fast in that part of the track, and it showed" came twice in one show; when Eric has said them all, the picture speaks) */   /* N5: the shows do not say a sentence of the last shows while another one fits (the longest window first) */
    if(ctx.must) P=P.filter(function(tp){ return tp.tags.indexOf(ctx.must)>=0; });   /* mxann4: a memory line only from the templates of its variant (they state its claims) */
    if(!P.length) return null;
    if(ctx.only){ var po=P.filter(function(tp){ return tp.tags.indexOf(ctx.only)>=0; }); if(po.length) P=po; }   /* a line that must say it (the home rider passed): those lines first */
    /* a line already heard in this race sounds canned: prefer templates this race has not used yet, then ones not heard in the last
       4 minutes (colour and filler: 10) */
    var ru=A.race&&A.race.usedT; if(ru){ var fresh=P.filter(function(tp){ return !ru[tp.id]; }); if(fresh.length) P=fresh; }
    /* talk with no fact in it (no number, place, gap or year: "that's a proper fight") is heard once in a race; a talk topic with nothing else to say gives way.
       The order read (the top five) is the exception: its names are its facts. The last resort before a silence (A.tk.relax) lets such a line come
       back, never inside 10 minutes (the words rule below) */
    if(ru&&EV[ev].p==="F"&&!A.tk.relax&&ev!=="talk_top5"){ P=P.filter(function(tp){ return !(ru[tp.id]&&!FACTSLOT.test(tp.text)); }); if(!P.length) return null; }
    var span=EV[ev].p==="F"?600000:240000, older=P.filter(function(tp){ return !(A.used[tp.id]&&now-A.used[tp.id]<span); }), stages;
    if(older.length) stages=EV[ev].p==="F"?[older,P.filter(function(tp){ return older.indexOf(tp)<0; })]:[older];   /* the talk: when every template not heard for 10 minutes fails (its words were said), new facts in a template heard sooner (never the same words) */
    else if(strict&&PRI[EV[ev].p]<3) return null;
    else stages=[P];
    var fb=null, fbAt=Infinity, later=null, near=null, weak=null, again=null;
    for(var si=0;si<stages.length;si++){
      var P2=stages[si]; if(!P2.length) continue;
      /* hype words: a 3-minute cooldown */
      var cool=P2.filter(function(tp){ var low=tp.text.toLowerCase(); return !HYPE.some(function(h){ return low.indexOf(h)>=0&&A.hype[h]&&now-A.hype[h]<180000; }); });
      if(cool.length) P2=cool;
      /* era lines about half the time; the human's own lines most of the time: a preference, so when the preferred lines were all heard in
         the last 10 minutes the others are tried before any words are said again */
      var e=era(), eraL=P2.filter(function(tp){ return tp.tags.some(function(t){ return eraOK(t,e)===true; }); }), plain=P2.filter(function(tp){ return eraL.indexOf(tp)<0; }), pref=P2;
      if(eraL.length&&plain.length) pref=chance(0.4)?eraL:plain;
      if(SHOUTEV[ev]&&!(A.race&&A.race.hush&&A.now<A.race.hush)&&((REC&&role==="C"&&!ctx.follow&&RECCRY[ev])||shoutWanted(ev,ctx))){ var sl2=pref.filter(function(tp){ return tp.tags.indexOf("shout")>=0; }); if(sl2.length&&((REC&&/^(checkered|photo_finish|crash_remount|crash_out|crash_pile|multi_crash)$/.test(ev))||chance(0.85))) pref=sl2; }   /* (recorded mode: the winner is always shouted) brief 71: a major call: the lines written to be shouted first */
      if(ctx.tags.you&&!pnHeld(ctx)){ var yl=pref.filter(function(tp){ return tp.tags.indexOf("you")>=0; }); if(yl.length&&chance(YOULOW[ev]?0.3:0.75)) pref=yl; }   /* mxann4: not when his name was just said */
      /* mxann4: the analyst answering the caller (the CEO, 2026-10-19 evening: "more natural"): a follow-up prefers the answers written for it (fol) */
      if(ctx.follow){ var fl=pref.filter(function(tp){ return tp.tags.indexOf("fol")>=0; }); if(fl.length&&fl.length<pref.length&&chance(0.6)) pref=fl; if(ctx.tags.ask){ var al=P2.filter(function(tp){ return tp.tags.indexOf("ask")>=0; }); if(al.length) pref=al; } var qm=ctx.call&&ctx.call.tags?ctx.call.tags.filter(function(x){ return /^q\d+$/.test(x); })[0]:null; if(qm){ var qa=P2.filter(function(tp){ return tp.tags.indexOf(qm)>=0; }); if(qa.length) pref=qa; } }   /* (2026-12-28) a question of the pairs (q1 ...) gets its own answer first */
      var pools=pref.length<P2.length?[pref,P2.filter(function(tp){ return pref.indexOf(tp)<0; })]:[P2];
      for(var pi=0;pi<pools.length;pi++){
        /* least recently used first: never-used templates in random order, then the oldest (a little randomness among the three oldest) */
        var tries=pools[pi].slice().sort(function(a,b2){ return (A.used[a.id]||0)-(A.used[b2.id]||0)||rnd()-0.5; });
        var nUnused=tries.filter(function(tp){ return !A.used[tp.id]; }).length;
        if(nUnused>1){ var head=tries.slice(0,nUnused); for(var hi=head.length-1;hi>0;hi--){ var hj=Math.floor(rnd()*(hi+1)), ht=head[hi]; head[hi]=head[hj]; head[hj]=ht; } tries=head.concat(tries.slice(nUnused)); }
        else if(tries.length>2&&chance(0.5)){ var sw=Math.floor(rnd()*Math.min(3,tries.length)), st=tries[0]; tries[0]=tries[sw]; tries[sw]=st; }
        { var bm1=BMM(); if(bm1) tries=bm1.order(ev,role,tries); }   /* number 41: the units heard longest ago first; the ones of the last 5 races, and of this race, last */
        /* the same words twice inside 10 minutes sound canned (the CEO): a text said in the last 10 minutes is skipped; a call that must be made
           (an interrupt) takes the one heard longest ago when every template it has was said that recently */
        while(tries.length){
          var tp=tries.shift();
          { var bm2=BMM(); if(bm2&&EV[ev].p==="F"){ var tt2=bm2.tierOf(ev,role,tp.text); var gen2=tp.text.indexOf("{")<0; if((tt2>=4&&(gen2||A.now-lastEnd()<4500))||(strict&&tt2>=3)||(gen2&&tt2>=3&&A.now-lastEnd()<16000)) continue; } else if(bm2&&mayGo(ev,ctx)&&bm2.tierOf(ev,role,tp.text)>=3) continue; }   /* (2026-12-27) a read the race does not need (the order, halfway, the 10 and 5 minute clock, a man wide at the line, a lapped rider): only in words not heard in the last 5 races, or not at all */   /* (a sentence that says nothing about this race and was heard in the last 5 races: the bikes are heard instead) */   /* number 41: talk never says a phrase twice in a race; a phrase of the last 5 races only when nothing else is true */
          var out=fill(tp.text,ctx.slots);
          if(!out) continue;
          if(!out.c||/undefined|null|NaN|\{|\}/.test(out.c+out.s)) continue;
          if(TR&&!TR.ok(ev,tp,ctx,out,ctx.follow)){ dropN("truth"); continue; }   /* truth.js: true this second, or not said */
          var pp=pnPass(ev,tp,ctx,out,lvPreview(ev,tp.id,ctx)>=2); if(pp===false) continue; if(pp) out=pp;   /* mxann4: the person's name, as the rules allow */
          if(REC){ if(recStand(out)||recLeadClash(ev,tp,ctx)||recUsed(ev,tp)||recListed(tp)||(ctx.follow&&ctx.call&&recEcho(out.c,ctx.call.text))) continue; recJoin(role,out,o.recHas); recPlaceSwap(role,out); if(String(out.c).length>84||!recAll(role,out)) continue; recWholeName(role,out); if(MX.Joins&&!MX.Joins.lineOK(role,out)){ dropN("lowname"); continue; } if(CF&&CF.nameOK&&!CF.nameOK(ev,ctx,out)){ dropN("name3"); continue; } }   /* (2026-12-28: a level name that ends like a sentence's end is never said in the middle of one, joins.js) */   /* number 28: a name and its words in one breath where they were recorded together; a unit the recording does not have makes the line give way to another; no recorded line runs over 7 s (12 characters a second) */
          var heard=A.said[fnv(out.c)];
          if(heard!=null&&now-heard<SAIDMS){ if(PRI[EV[ev].p]>=3&&heard<fbAt&&!ctx.noRep){ fbAt=heard; fb={tpl:tp.id,text:out.c,say:out.s,parts:out.parts,refs:out.refs||[],units:out.units}; } continue; }
          var got={tpl:tp.id,text:out.c,say:out.s,parts:out.parts,refs:out.refs||[],units:out.units};
          { var bm3=BMM(); if(bm3&&bm3.openBad(role,out.c)){ if(!weak) weak=got; continue; } }   /* number 41: not the opening of his last 6 lines, not more than 3 times a race */
          if(REC&&heardHere(role,out)){ if(!again) again=got; continue; }   /* (2026-12-28) a phrase already said in this race ("That's fifth!" for the third time): another line first, when one fits */
          if(REC&&recNear(role,tp,out)){ if(!near) near=got; continue; }   /* number 28: his own words of a moment ago: another line first */
          if(REC&&SHOUTEV[ev]&&out.units.some(function(u){ return u.nm; })){ if(!later) later=got; continue; }   /* number 28: a big call said in one breath goes before a name and a phrase put together */
          return got;
        }
        if(later) return later;
      }
    }
    return again||near||weak||fb;
  }
  /* (2026-12-28) a place said again in this race ("In second." for the third time in the order reads): while the race runs, the same place in other words of the recording ("Running second.", "Holding second."), whole phrases as they were recorded */
  var RECPLW=/^In (first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth)\.$/, RECPLA=["Running ","Holding ","Runs ","Sits "], RECPL1=["Out in front.","Up front.","Heads the field.","Still in front."];   /* (first: "Hill, out in front."; the last two once they are recorded) */
  function recPlaceSwap(role,out){ var r=A.race, h=r&&r.hu, has=o.recHas, ch=false; if(!h||!out.units||typeof has!=="function"||!r.gated||r.ckSaid||r.flagged) return;
    out.units.forEach(function(u){ var m=u.nm?null:RECPLW.exec(u.key||u.c), i, a, ok; if(!m||!h[role+"|"+(u.key||u.c)]) return;
      var alts=m[1]==="first"?RECPL1:RECPLA.map(function(x){ return x+m[1]+"."; });
      for(i=0;i<alts.length;i++){ a=alts[i]; ok=false; try{ ok=!!has(role,a); }catch(e){ ok=false; } if(ok&&!h[role+"|"+a]){ u.c=u.s=a; delete u.key; ch=true; return; } } });
    if(ch){ var cp=recCap(out.units); out.c=cp.c; out.s=cp.s; } }
  /* the phrases (units, names left out) said in this race, as they were filled: "That's fifth!" and "That's third!" are two */
  function heardHere(role,out){ var h=A.race&&A.race.hu; if(!h||!out.units) return false; for(var i=0;i<out.units.length;i++){ var u=out.units[i]; if(!u.nm&&h[role+"|"+(u.key||u.c)]) return true; } return false; }
  function noteHere(role,out){ var r=A.race; if(!r||!out.units) return; var h=r.hu||(r.hu={}); out.units.forEach(function(u){ if(!u.nm) h[role+"|"+(u.key||u.c)]=1; }); }

  var MAYGO={running_order:1,halfway:1,line_wide:1,lapped:1};
  function mayGo(ev,ctx){ if(ctx&&ctx.lastResort) return false; return !!(MAYGO[ev]||(ev==="clock"&&ctx&&ctx.facts&&ctx.facts.clock>=300)); }
  /* ---------------- the queue and the booth (one voice at a time) ---------------- */
  var PRI={I:3,H:2,N:1,F:0};
  function q(ev,opt){
    var E=EV[ev]; if(!E) return null;
    if(A.showUntil>A.now&&!/^show_/.test(ev)&&!(opt&&opt.showT)) return null;   /* (N5: the talk of the long shows is the show's own) */   /* number 14: while a show speaks the old chain (opening, winner talk) is silent */
    if(A.fightUntil>A.now&&!/^fight_/.test(ev)) return null;
    if(A.G&&A.G.one&&/^(season_champion|championship_math|red_plate_change|points_update)$/.test(ev)) return null;   /* number 36: one race: no title, no points race */
    opt=opt||{};
    if(A.race&&A.race.hush&&A.now<A.race.hush&&/^(crash_remount|crash_out|crash_pile|multi_crash)$/.test(ev)) return null;   /* number 9: nobody shouts about a fall while a man is hurt on the ground */
    var pri=opt.pri!=null?opt.pri:PRI[E.p];
    var it={id:++A.seq,ev:ev,role:opt.role||"any",pri:pri,rank:opt.rank!=null?opt.rank:(E.rank||50),due:opt.due!=null?opt.due:A.now,
      exp:(opt.due!=null?opt.due:A.now)+(opt.ttl!=null?opt.ttl:(E.ttl||8))*1000,ctx:opt.ctx,key:opt.key||null,after:opt.after||null,delay:opt.delay||0,
      follow:!!opt.follow,race:A.race?A.race.key:null,lap:lapNo(),build:!!opt.build,post:!!opt.post,stg:opt.stg|0,budget:opt.budget!==false&&pri<3,story:opt.story||E.story||null,subj:opt.subj||null,
      followP:opt.followP||0,ttlMs:(opt.ttl!=null?opt.ttl:(E.ttl||8))*1000,alt:opt.alt||null,
      rc:A.race,rm:A.rmap,Rr:A.R,seg:A.showUntil>A.now?(A.segN|0):null};   /* the race this line is about: a line spoken after the next race has been set up still reads ITS race (its seats, its lap, its kind); seg: the picture of a show it was made for */
    if(it.key){ A.q=A.q.filter(function(x){ return x.key!==it.key||x.pri>it.pri; }); if(A.q.some(function(x){ return x.key===it.key; })) return null; }
    if(it.after!=null&&!A.q.some(function(x){ return x.id===it.after; })) it.after=null;   /* the line it follows is already said (or gone): do not wait for it */
    A.q.push(it);
    return it;
  }
  function resolveAfter(id){ A.q.forEach(function(x){ if(x.after===id){ x.after=null; x.due=Math.max(x.due,A.now+x.delay); x.exp=Math.max(x.exp,x.due+x.ttlMs); if(x.hard!=null) x.exp=Math.min(x.exp,x.hard); } }); }   /* hard: the last race's leftovers never outlive the next race's first 8 s (review) */
  /* (v48) the voice now says a line phrase by phrase with a breath between (ui/voice.js: about 120 ms at a comma, 240 at a full stop inside the line), so the line takes that long more */
  function estMs(who,text){ var w=wc(text), t=String(text||""), br=(t.match(/[,;:\u2014]/g)||[]).length*125+(t.replace(/[.!?\u2026]+\s*$/,"").match(/[.!?\u2026]+(?=\s)/g)||[]).length*220; return Math.round((who==="a"?w/2.7:w/2.5)*1000+350+br+(/^Sideways\.$|^Board's sideways\.$/.test(text)?600:0)); }
  function boothBusy(){ var b=A.booth; if(A.now<b.until) return true; if(b.fb&&b.cur&&!b.cur.done&&A.now<b.cur.at+b.cur.est*2.5) return true; return false; }
  /* a line is made in the context of ITS race (a line spoken after the next race has been set up still reads its own race) */
  function inRace(it,fn){
    var sv={race:A.race,rmap:A.rmap,R:A.R};
    if(it.rc){ A.race=it.rc; A.rmap=it.rm; A.R=it.Rr; }
    try{ return fn(); } finally{ A.race=sv.race; A.rmap=sv.rmap; A.R=sv.R; }
  }
  function emit(it,cut){ return inRace(it,function(){ return emit2(it,cut); }); }
  /* the line itself: its context (the facts, read now), the voice and the template (the talk picks a line before it speaks it, to see that it
     fits before the next call) */
  /* mxann4: a line with an alternative (opt.alt {ev, role, ctx}: the season's storyline in place of the old show_open line, the pick in place of the old
     intro line) that has nothing to say renders its alternative instead */
  function useAlt(it){ if(!it.alt||it.altUsed) return false; it.altUsed=true; it.ev=it.alt.ev; if(it.alt.role) it.role=it.alt.role; it.ctx=it.alt.ctx; return true; }
  function prepare(it){
    if(it.xch) return XC?XC.prep(it):null;
    if(it.replay){ var rp=it.replay; return {ctx:{facts:rp.facts||{named:[]},slots:{},tags:{}},role:rp.role,out:rp.out,who:rp.role==="C"?"a":"b",est:rp.est||estMs(rp.role==="C"?"a":"b",rp.out.text)}; }   /* N5: the original call, said again over its clip */
    var ctx=null; try{ ctx=it.ctx?it.ctx():baseCtx(); }catch(e){ ctx=null; if(o.debug) throw e; }
    if(!ctx) return useAlt(it)?prepare(it):null;
    if(it.showT) ctx.showT=1;   /* N5: a line of the long shows (the ring of the last shows, the lines the clip cannot back) */
    ctx.follow=it.follow; if(it.follow&&ctx.tags) ctx.tags.fol=1;   /* mxann4: an answer to the caller can take the answers written for it (fol) */
    if(REC&&ctx.tags&&A.race&&A.race.gated&&!A.race.isFinal) ["podium","toPodium","third","gap3","podiumrace"].forEach(function(k){ delete ctx.tags[k]; });   /* number 28: a heat and the last chance have no podium: the first four or nine go on */
    if(REC&&ctx.tags&&A.race&&A.race.isFinal&&A.race.kind!=="moto") ctx.tags.fnl=1;   /* number 41: words about the podium only where this very race has one */
    if(REC&&it.call&&ctx.tags){ ctx.call=it.call; ctx.tags[it.call.n>2?"trio":it.call.n===2?"duo":"solo"]=1; if(/\?\s*$/.test(String(it.call.text||""))) ctx.tags.ask=1; }   /* number 41: a question is answered as a question */   /* number 28: what the caller said (its tags, its words, how many riders): the answer has to fit it */
    if(REC&&recFell(it.ev,ctx)) return useAlt(it)?prepare(it):null;
    var E=EV[it.ev], roles=it.role==="any"?(REC&&RECWES[it.ev]&&!it.follow?["C"]:roleOrder(E,it)):[it.role], out=null, role=null, i;
    for(i=0;i<roles.length&&!out;i++){ role=roles[i]; out=render(it.ev,role,ctx,true); }
    for(i=0;i<roles.length&&!out;i++){ role=roles[i]; out=render(it.ev,role,ctx,false); }
    if(!out&&REC&&/^w-/.test(String(ctx.only||""))){ ctx.only=null; for(i=0;i<roles.length&&!out;i++){ role=roles[i]; out=render(it.ev,role,ctx,false); } }   /* number 28: the reason's shouts need his shouted name; a rider the recording only has in the level way is still called when he goes down */
    if(!out) return useAlt(it)?prepare(it):null;
    var who=role==="C"?"a":"b";
    return {ctx:ctx,role:role,out:out,who:who,est:estMs(who,out.text)};
  }
  function staleFol(ev,pr){ var bm=BMM(); if(!bm||!pr.out) return false; var tx=tplText(pr.out.tpl), rn=A.usedRn[pr.out.tpl]; return (rn!=null&&bm.races()-rn<=2)||(!!tx&&bm.tierOf(ev,pr.role,tx)>=3); }
  function emit2(it,cut){
    if(it.xch) return XC?XC.emit(it,cut):false; if(XC&&XC.instead(it,cut)) return true;   /* (2026-12-28) Adam and Eric together: exchanges.js */
    if(it.follow&&it.parent&&!it.answer&&(!A.booth.cur||A.booth.cur.id!==it.parent)) return false;   /* another line came between the call and its answer: the answer is dropped (Hutch's answer to Wes's question still comes after a call that cut in) */
    var pr=it.pre||prepare(it); if(TR&&it.pre&&pr&&!TR.ok(it.ev,{role:pr.role,tags:tplTags(pr.out.tpl),text:tplText(pr.out.tpl)},pr.ctx,pr.out,it.follow)) pr=prepare(it); it.pre=null;   /* (a line made a moment ago is looked at again as it is said) */
    if(!pr&&REC&&CF&&it.keep) pr=CF.plainAnswer(it);   /* (2026-12-28) a question is never left hanging (callflow.js) */
    if(!pr) return false;
    if(REC&&CF&&CF.askLost(it,pr)){ dropN("noanswer"); return false; }
    if(REC&&CF&&!CF.listOK(it)){ dropN("listfight"); return false; }   /* (2026-12-28) no list of places while they fight, nor a third fact in a row (callflow.js) */   /* (2026-12-28) a question nobody can answer now (every recorded answer was heard lately) is not asked (callflow.js) */
    if(REC&&it.follow&&!it.answer&&!/^(crash|inj)_/.test(it.ev)&&!(pr.ctx&&pr.ctx.tags&&pr.ctx.tags.ask)&&staleFol(it.ev,pr)) return false;   /* (2026-12-27) the analyst's follow-up is a chance, not news: one heard in the last 5 races is left out. (2026-12-28) Not the answer to a question: a question is never left hanging */
    var ctx=pr.ctx, role=pr.role, out=pr.out, E=EV[it.ev];
    var who=pr.who, crew=B.crew[who];
    var line={id:"L"+(++A.id),who:who,name:crew.short,role:role,text:out.text,say:out.say,pri:it.pri,interrupt:!!cut||it.pri===3,ev:it.ev,tpl:out.tpl,
      lap:lapNo(),race:A.race?A.race.key:null,at:A.now,est:pr.est,ttl:Math.max(1000,it.exp-A.now),facts:ctx.facts,words:wc(out.text),
      tier:(role==="A"&&E.t==="T3")?"T2":(E.t||"T1"),parts:out.parts,follow:!!it.follow};
    if(REC&&out.units){ line.units=out.units.map(function(u){ return u.key||u.c; }); line.unitsSay=out.units.map(function(u){ return u.s; }); line.rec=true; }   /* number 28: the units of the recorded line (caption and say form of each) */   /* (v48) a line the intensity table does not know (added after it was built) takes its event's level; an analyst's at most BIG */   /* follow: the answer to the line before (mxann4: the tests read the two-man booth from it) */
    /* INTENSITY (BG_audit/sprint/mxvoice/intensity, INTENSITY.md): how excited the line sounds, 0 calm, 1 lively, 2 BIG, 3 HUGE, decided here from
       the race facts by mxwar/intensity.js (+ intensity-data.js). line.tier follows it, so the device voices lift their rate and pitch a little
       by level too; a recorded-voice player picks the take by line.lv. A HUGE line is an interrupt for the voice as well: nothing cuts it. */
    var IN=INT(), lvr=null;
    if(IN&&IN.decide){ try{ lvr=IN.decide({ev:it.ev,tpl:out.tpl,role:role,follow:it.follow,A:A,it:it,ctx:ctx,lapMs:lapLen(lapNo())}); }catch(e){ if(o.debug) throw e; lvr=null; } }
    if(lvr){ line.lv=lvr.lv; line.E=lvr.E; line.why=lvr.why; line.tier="T"+lvr.lv; }
    if(lvr&&lvr.lv>=3&&line.pri<3){ line.pri=3; line.interrupt=true; }
    if(typeof o.estimate==="function"){ try{ var ee=+o.estimate(line); if(ee>0) line.est=Math.round(ee); }catch(e){} }   /* a clip pack knows how long its recording is */
    if(ctx.story) line.story=ctx.story;
    var lead0=TR&&TR.leads&&!it.replay?function(){ return inRace(it,function(){ return TR.leads(it.ev,ctx,out); }); }:null;   /* (2026-12-28) asked by the booth and the clips just before the sound: a line for a leader is said of the man who leads then (truth.js) */
    if(it.seg!=null){ line.seg=it.seg; line.still=function(){ return it.seg===(A.segN|0)&&(!lead0||lead0()); }; } else if(lead0) line.still=lead0;   /* (the owner: a line of a show is said over its own picture, never over the next one) */
    try{ line.names=nameHits(out.units,out.text,ctx.facts&&ctx.facts.named); }catch(e){ line.names=[]; }   /* E1 */
    if(PIC&&it.pri<3&&!/^(crash|multi_crash|yellow|inj|replay|red)/.test(it.ev||"")){ try{ if(PIC.crash&&PIC.crash()){ var sr9=line.names&&line.names.length?line.names.map(function(x){ return x.s; }):(ctx.story&&ctx.story.riders||[]); if(sr9.length&&PIC.reach(sr9)<2){ dropN("fall"); return false; } } }catch(e){} }   /* E2: a fall is on the screen: a line about other riders (a pass for tenth) is not said over it */
    var pw=picWait(it,line); if(pw>0){ it.pre=pr; it.due=A.now+250; return "wait"; } if(pw<0){ dropN("unseen"); dropN("unseen_"+(it.ev||"")); return false; }   /* the calm cameraman: the camera first, then the voice */
    var hs9=[]; try{ (line.names||[]).forEach(function(x){ if(isHumanSeat(x.s)&&hs9.indexOf(x.s)<0) hs9.push(x.s); }); }catch(e){}
    if(hs9.length&&homeAgain(hs9)&&it.pri<3&&!cut&&!it.follow&&!/^(crash|multi_crash|yellow|inj|red|checkered|photo|winner|home_call|lead|last_lap_lead)/.test(it.ev||"")){ dropN("home2"); return false; }   /* E2: a person at home is not named in two lines in a row (big news is still said) */
    try{ (line.names||[]).forEach(function(x){ if(isHumanSeat(x.s)){ var hn=A.homeN||(A.homeN={}); hn[x.s]=(hn[x.s]|0)+1; } }); }catch(e){}   /* E1: how often each person at home has been named in this race */
    var b=A.booth;
    b.cur={id:line.id,at:A.now,est:line.est,pri:it.pri,who:who,done:false,ev:it.ev,lv:lvr?lvr.lv:0,post:!!it.post,stg:it.stg|0};   /* stg (brief 106): 0 = about the race, 1 = the round (the podium), 2 = the season (the champion): what a later screen may still hear */
    b.until=A.now+line.est; b.run=b.lastWho===who?b.run+1:1; b.lastWho=who; b.lastPri=it.pri; b.lastEv=it.ev; b.homeLast={s:hs9,at:A.now};
    if(it.pri===3&&role==="C") b.lastAction=A.now;
    A.recent.push(out.tpl); if(A.recent.length>12) A.recent.shift(); A.used[out.tpl]=A.now; { var bm9=BMM(); if(bm9) A.usedRn[out.tpl]=bm9.races(); } if(it.showT&&!it.replay&&out.tpl){ A.showRing[out.tpl]=A.showNo; if(A.longCur) (A.longRing[A.longCur]=A.longRing[A.longCur]||{})[out.tpl]=A.longNo[A.longCur]|0; }   /* N5: this show's sentence is remembered for the next shows; */ /* (the race it was last heard in: talk staleLine()) */
    { var bm4=BMM(); if(bm4) bm4.said(it.ev,role,tplText(out.tpl),out.text); }   /* number 41 */
    if(TR) TR.said(it.ev,role,ctx,out);
    if(REC) recNote(it,ctx,out);   /* number 28: who leads and which gap the listener has heard */
    if(it.ev==="talk_you") noteYouFacts(out.tpl,ctx);
    if(ctx.fk) noteFacts(out.tpl,ctx.fk);
    /* mxann4: a memory line's claims (facts.mem) go into the ledger as it is SAID; a tagged line of an older event (winner_line streak2 ...) is a memory
       line only when its template carries the tag; a line that states the standings (a red show_open or finals intro) marks them said */
    if(ctx.memBy){ var mtg=tplTags(out.tpl), mex=[]; mtg.forEach(function(x){ if(ctx.memBy[x]) mex=mex.concat(ctx.memBy[x]); }); if(mex.length) ctx.facts.mem=(ctx.facts.mem||[]).concat(mex); }
    if(ctx.memMark&&tplTags(out.tpl).indexOf("red")>=0) memMark(ctx.memMark,tplText(out.tpl));
    if(ctx.memMarkBy) tplTags(out.tpl).forEach(function(x){ if(ctx.memMarkBy[x]) memMark(ctx.memMarkBy[x],""); });   /* an older line that states a season fact (v3's first-win call): marked said, not a memory line */
    if(ctx.facts.mem&&ctx.facts.mem.length) memSaid(ctx,it);
    if(typeof ctx.said==="function") ctx.said(it);   /* [fix61] the ledger of the qualifying, the picks and the places: only what was really said counts */
    if(typeof ctx.done==="function") try{ ctx.done(it); }catch(e){}   /* (brief 95 B: this fact of a rivalry has been told) */
    /* mxann4: the race's flag and its post lines as they are said (not a simmed race's summary): how many, and how many are the season (the points, a
       memory line). The wrap lines (wrapBudget) keep the round's post-race talk within 45% the season */
    if(A.race&&(it.post||it.ev==="checkered"||it.ev==="photo_finish")&&!SIMSUM[it.ev]){ var wq=A.race; wq.wrapL=(wq.wrapL|0)+1; if(WRAPPTS[it.ev]||(ctx.facts.mem&&ctx.facts.mem.length)) wq.wrapS=(wq.wrapS|0)+1; }
    /* a crash call heard: the lap on screen as it was called is the lap the talk names later (the review: never the rider's own lap count) */
    if(it.crashRefs&&role==="C") it.crashRefs.forEach(function(x){ if(x.calledLap==null) x.calledLap=lapNo(); if(REC&&(out.parts||[]).some(function(p){ return p.rid!=null&&p.rid===seatId(x.s); })) x.heard=1; });   /* (heard: the call named him; "They touch! They're both down!" names nobody) */
    A.said[fnv(out.text)]=A.now; if(++A.saidN%40===0) pruneSaid();
    if(MX.ClassWords&&out.tpl){ var kt=tplTags(out.tpl); MX.ClassWords.note(tplText(out.tpl),A.G,A.race,kt); }
    if(it.ev==="holeshot"&&A.race){ A.race.hsCalled=true; if(REC) dropQ(function(x){ return x.ev==="gate_drop"; }); }   /* (number 28: nobody is "off" after the first turn) */
    if(A.race) (A.race.usedT=A.race.usedT||{})[out.tpl]=1;
    if(REC&&A.race&&!it.showT&&!it.replay) noteHere(role,out);
    var low=out.text.toLowerCase(); HYPE.forEach(function(h){ if(low.indexOf(h)>=0) A.hype[h]=A.now; });
    (ctx.facts.named||[]).forEach(function(id){ A.named[id]=A.now; });
    if(out.refs&&out.refs.length) ctx.facts.refs=out.refs; pnSaid(out.refs,ctx); wnSaid(out.parts);   /* mxann4: who the line referred to, and how (the person's name rules) */
    if(/\b(Eric|Adam)\b(?! [A-Z])/.test(out.text)) A.tk.handAt=A.now;   /* mxann4: one of them named the other (a hand-off): not again for a while */
    if(A.race&&it.budget&&!it.build&&!it.post) A.race.tokens-=1;
    if(A.race){ var lc=A.race.lineCount; lc[lapNo()]=(lc[lapNo()]||0)+1; }
    setStory(it,ctx,line);
    var tpc=TOPIC_OF[it.ev]; if(tpc&&A.race&&A.race.gated) A.tk.at[tpc]=A.now;   /* an event line that told a topic's facts counts as that topic */
    A.hist.push(line); if(A.hist.length>400) A.hist.shift();
    if(A.race&&!it.showT&&!it.replay&&!/^show_/.test(it.ev)&&A.race.gated&&it.rc===A.race){ var ck0=rclock(); if(ck0!=null){ var cl0=A.race.callLog||(A.race.callLog=[]); if(cl0.length<500) cl0.push({t:ck0,ev:it.ev,role:role,out:out,facts:ctx.facts,est:pr.est,pri:it.pri}); } }   /* N5: the live calls with the race clock: a highlight clip says its own original call again */
    A.q=A.q.filter(function(x){ return x!==it; }); resolveAfter(it.id);
    /* the flag has fallen: what the race was doing is old news (a pass or a crash at the line is still called, before the results are read);
       once the results are read, nothing more from that race's laps */
    if(it.ev==="checkered"||it.ev==="photo_finish"){ if(it.rc) it.rc.ckSaid=true; } if(it.ev==="checkered"||it.ev==="photo_finish") dropQ(function(x){ return x.race===it.race&&!x.post&&!x.build&&!ATLINE[x.ev]; });
    else if(it.post) dropQ(function(x){ return x.race===it.race&&!x.post&&!x.build; });
    if(it.ev==="board_sideways"&&A.race) A.race.sideways=true;
    if(it.ev==="engines"&&A.race){ A.race.enginesSaid=true; A.q=A.q.filter(function(x){ return x.ev!=="engines"||x.follow; }); }
    /* the analyst's follow-up of a call (one line, about 1.2 s after an interrupt, 0.7 s after a pass) */
    var askQ=REC&&role==="C"&&EV[it.ev].p==="F"&&/\?\s*$/.test(String(out.text||"")), xa=!askQ&&role==="C"&&!it.follow&&!!XC&&XC.answer(it,line); if(!xa&&role==="C"&&(it.followP||askQ)&&chance(askQ?1:it.followP)){ var fcr=REC&&/^crash_(remount|out)$/.test(it.ev), fu=q(it.ev,{role:"A",pri:fcr?2:1,due:A.now+line.est+(it.pri===3?1200:700),ttl:fcr?8:5,ctx:it.ctx,follow:true,budget:false,story:it.story,showT:it.showT,key:it.pri===3&&/war/.test(it.ev)?"warf@"+lapNo():null}); if(fu){ if(askQ) fu.keep=1; if(it.showT) fu.showT=1; if(it.hard!=null){ fu.hard=it.hard; fu.exp=Math.min(fu.exp,it.hard); } fu.parent=line.id; if(REC){ var ct=tplText(out.tpl), cg=tplTags(out.tpl); fu.call={tags:cg,tpl:ct,text:out.text,n:cg.indexOf("many")>=0?3:(ct.match(/\{(?:you|otherLast|last\d?|p\d|[abc]Last|[abc]|aheadLast|behindLast)\}/g)||[]).length}; } } }
    try{ say(line); }catch(e){}
    if(capt) try{ capt(line); }catch(e){}
    return true;
  }
  function roleOrder(E,it){
    var w=E.w||[1,1], b=A.booth;
    if(!w[1]) return ["C"]; if(!w[0]) return ["A"];
    var pC=w[0]/(w[0]+w[1]);
    if(b.run>=2&&b.lastWho==="a") pC=0.15; else if(b.run>=2&&b.lastWho==="b") pC=0.9;
    { var bm5=BMM(), sh5=bm5&&bm5.shape(); if(sh5&&!(b.run>=2)) pC=(pC+(1-sh5.eric))/2; }   /* number 41: tonight's share of Eric */
    if(A.now<b.lastAction+3000) pC=Math.max(pC,0.85);   /* the analyst waits 3 s after an action call */
    return chance(pC)?["C","A"]:["A","C"];
  }
  /* ===== E1 (v131): THE PICTURE AND THE TALK. o.picture = {reach(seats) -> 2 all of them in the picture now, 1 the picture may go to them at once, 0 not now; replaying() -> an instant replay is on; cut(story) -> the picture has gone to what the line is about}. ===== */
  var PIC=o.picture&&typeof o.picture.reach==="function"?o.picture:null;
  var nmCache={k:null,L:[]};
  function nmWords(){ var m=A.rmap||[], k=m.join("|"); if(nmCache.k===k&&nmCache.n===(A.names?Object.keys(A.names).length:0)) return nmCache.L; var L=[]; m.forEach(function(id,s){ if(id==null) return; var n=null; try{ n=nameRec(id); }catch(e){ n=null; } if(!n) return; var lc=String(n.last&&n.last.c||"").toLowerCase().replace(/[^a-z0-9' ]+/g," ").trim(), wc=String(n.whole&&n.whole.c||"").toLowerCase().replace(/[^a-z0-9' ]+/g," ").trim(); if(!lc) return; L.push({s:s,id:id,last:lc,whole:wc!==lc&&/ /.test(wc)?wc:""}); }); nmCache={k:k,L:L,n:A.names?Object.keys(A.names).length:0}; return L; }
  /* which riders a rendered line NAMES, in the order they are heard: [{s: seat, u: index of the unit that says it}]. By the words of its units (a whole name, else a last name; two riders of one last name: the one in the line's own facts) */
  function nameHits(units,text,pref){
    var L=nmWords(), us=units&&units.length?units.map(function(u){ return String(u&&(u.c!=null?u.c:u)||""); }):[String(text||"")], out=[], got={}, pf=(pref||[]);
    for(var ui=0;ui<us.length;ui++){ var t=" "+us[ui].toLowerCase().replace(/'s\b/g," ").replace(/[^a-z0-9' ]+/g," ").replace(/\s+/g," ")+" ", hits=[];
      L.forEach(function(x){ var pos=-1; if(!got[x.s]&&x.whole&&(pos=t.indexOf(" "+x.whole+" "))>=0){ hits.push({x:x,pos:pos,w:1}); t=t.slice(0,pos)+" "+new Array(x.whole.length+1).join("_")+" "+t.slice(pos+x.whole.length+2); } });   /* (a whole name first: "Cooper Webb" is not also Justin Cooper) */
      L.forEach(function(x){ var pos=-1; if(!got[x.s]&&!hits.some(function(h){ return h.x===x; })&&(pos=t.indexOf(" "+x.last+" "))>=0) hits.push({x:x,pos:pos,w:0}); });
      hits.sort(function(a,b){ return a.pos-b.pos; });
      hits.forEach(function(h){ if(got[h.x.s]) return; if(!h.w){ var twins=hits.filter(function(z){ return !z.w&&z.x.last===h.x.last; }); if(twins.length>1&&pf.length&&pf.indexOf(h.x.id)<0&&twins.some(function(z){ return pf.indexOf(z.x.id)>=0; })) return; if(twins.length>1&&!pf.length) return; } got[h.x.s]=1; out.push({s:h.x.s,u:ui}); }); }
    return out; }
  /* the line may be begun: a filler (a talk line) whose riders the picture cannot show is not begun; during an instant replay the talk is quiet */
  function picOK(pr,any){ if(!PIC) return true; try{ if(PIC.replaying&&PIC.replaying()) return false; if(PIC.crash&&PIC.crash()) return false; if(any) return true;   /* (any: the standings, said over any picture) */   /* (a fall is on the screen: the next line is about that, not a filler) */
 var nh=nameHits(pr.out&&pr.out.units,pr.out&&pr.out.text,(pr.ctx&&pr.ctx.facts&&pr.ctx.facts.named)||[]); if(!nh.length) return true; var q=PIC.reach(nh.map(function(x){ return x.s; })); if(q>=2) return true; return q>0&&(!PIC.age||PIC.age()>=2.9); }catch(e){ return true; } }   /* (in the picture now, or the picture can go to them now: E2, a TV shot runs 3.5 s (r3d-cams.js MIN_SHOT), so one under 2.9 s old (the voice waits 0.6 s for the cut) is not cut for a filler) */
  /* THE CALM CAMERAMAN (the owner, 2026-12-28: "Adam and Eric need to call the race as they see it"; r3d-cams.js, r3d-calm.js): a line about riders the picture does not show is not said over another picture. It asks the
     camera for them (want: the director takes it at its next cut) and waits; it is said a moment after they are in the picture (the camera first, the voice after it), and left out when they are not before it is old.
     The standings, the gaps, the start, the finish and the shows go over any picture; a fall's call over its replay. 1 = wait, -1 = leave it out, 0 = say it */
  var PICFREE=/^(running_order|first_lap_order|talk_top5|talk_laps|talk_recap|talk_points|talk_season|talk_open|talk_throw|halfway|clock|gap|lap_time|laps_to|time_left|points|standings|overall|champ|season|tower|checkered|photo|winner|home_call|result|podium|show_|race_intro|lineup|round_|quali|career|engines|gate|board|holeshot|lead_change|last_lap_lead)/;
  var ANYPIC=/^(running_order|first_lap_order|talk_top5|talk_laps|talk_recap|talk_points|talk_season|talk_open|talk_throw|halfway|clock|gap|lap_time|laps_to|time_left|points|standings|overall|champ|season|tower)/;
  function picWait(it,line){
    var fall=/^(crash_out|crash_remount|crash_pile|multi_crash)$/.test(it.ev||"");   /* (a fall the race holds back (a fight for the lead) is called with its picture: the cut to him, or its replay) */
    if(!PIC||(it.pri>=3&&!fall)||it.post||it.showT||it.replay||it.follow||!A.race||!A.race.gated||A.race.flagged||PICFREE.test(it.ev||"")) return 0;
    var ss=[]; (line.names||[]).forEach(function(x){ if(ss.indexOf(x.s)<0) ss.push(x.s); }); if(!ss.length) return 0;
    var q2=2, rp=false; try{ rp=!!(PIC.replaying&&PIC.replaying()); q2=PIC.reach(ss); }catch(e){ return 0; }
    if(it.talk){   /* (talk: about the riders the picture is about; or about riders the camera is ready to take now (reach 1): it asks for them, waits up to 3 s for the cut and begins a moment after it) */
      if(q2>=2) return it.picW&&PIC.age&&PIC.age()<0.9?1:0;
      if(!it.picW){ if(q2<1||rp||!onStory) return -1; it.picW=A.now; it.exp=Math.min(it.exp,A.now+3000); try{ onStory({kind:"line",riders:ss,at:A.now,until:A.now+3000+(line.est||2000),want:true,pri:it.pri}); }catch(e){} return 1; }
      return A.now<it.exp-300?1:-1; }
    if(rp&&fall) return 0;
    if(q2>=2&&(!it.picW||!PIC.age||PIC.age()>=0.9)) return 0;
    if(!it.picW){ it.picW=A.now; it.q2=q2; if(fall) it.exp=Math.max(it.exp,A.now+15000); else if(onStory&&!rp) try{ onStory({kind:"line",riders:ss,at:A.now,until:it.exp+(line.est||2000),want:true,pri:it.pri}); }catch(e){} }
    return A.now<it.exp-300?1:-1; }
  function homeAgain(ss){ var h=A.booth&&A.booth.homeLast; return !!h&&A.now-h.at<20000&&ss.some(function(x){ return h.s.indexOf(x)>=0; }); }   /* E2: the line before named him */
  function dropN(k){ var d=A.dropN||(A.dropN={}); d[k]=(d[k]|0)+1; }   /* E2: how many lines each gate held back (the tests read _A.dropN) */
  function setStory(it,ctx,line){
    var k=ctx.story&&ctx.story.kind||it.story, nh0=line.names||[]; if(nh0.length&&(!k||k==="you")&&!/^(show_|race_intro|lineup_|round_|overall|season_|quali_|wes_pick|analyst_pick|pick_result|career_note|fan_|records)/.test(it.ev||"")) k="line";   /* E1: a line that names a rider the camera can go to has a story: the men he names */
    if(!k) return;
    var s=ctx.story||{};
    var nh=line.names||[], rid=s.riders||[]; if(nh.length&&k!=="crash"&&k!=="start"&&k!=="holeshot"&&k!=="yellow"&&k!=="you"&&k!=="replay"&&k!=="checkered"&&k!=="podium"&&k!=="war"){ rid=[]; nh.forEach(function(x){ if(rid.indexOf(x.s)<0) rid.push(x.s); }); }   /* E1: the picture goes to the riders the line NAMES, in the order he says them (the story's own riders: the top three for a line about fourth and fifth) */
    var st={kind:k,label:s.label||storyLabel(k,ctx),riders:rid,ids:rid.map(seatId).filter(Boolean),section:s.section||null,lap:lapNo(),at:A.now,until:A.now+line.est+(k==="crash"||k==="lead-change"?5000:3000),line:line.id,names:nh.map(function(x){ return {s:x.s,u:x.u}; }),units:line.units||null,who:line.who,lineId:line.id,pri:line.pri,filler:!!(it.talk||it.pri<2)};
    if(ANYPIC.test(it.ev||"")) st.any=true;   /* (the standings and the time gaps may be said over any picture: the camera keeps its shot) */
    A.story=st; if(onStory) try{ onStory(st); }catch(e){}
  }
  function storyLabel(k,ctx){
    var sec=ctx.slots&&ctx.slots.section; var p=ctx.slots&&ctx.slots.place;
    return {start:"the start",holeshot:"the holeshot",leader:"the leader","lead-change":"a new leader","battle-lead":"battle for the lead",pass:"a pass"+(p?" for "+p.c:""),
      battle:"battle"+(p?" for "+p.c:""),bubble:"the fight for the last transfer spot",war:"a war in the corner window",crash:"crash"+(sec?" at "+sec.c:""),
      yellow:"yellow flag"+(sec?" at "+sec.c:""),you:"the home rider",runaway:"the leader on his own","white-flag":"the white flag","last-lap":"last-lap battle",
      checkered:"the checkered flag",podium:"the podium",section:sec?sec.c:"the track"}[k]||k;
  }
  /* THE TEAR-OFF (E5; the CEO, 2026-12-23 and 27: he wants to see a rider rip the strip off his goggles): the picture is on a man's goggles and the strip has just come off: one short line about it, at once or not at all.
     At most every second tear-off of a race, never the same words twice in a race. */
  function tearCheck(){ var r=A.race; if(!PIC||!PIC.tear||r.sideways) return; if(A.now-(r.tearChk||0)<200) return; r.tearChk=A.now; var tn=PIC.tear(); if(!tn||!tn.off||tn.k===r.tearK) return; r.tearK=tn.k; if((r.tearSaid|0)>=3||tn.k%2===0) return;
    var id=seatId(tn.s); if(id==null) return;
    var it=q("tear_off",{key:"tear",ttl:2.6,budget:false,ctx:simpleCtx("tear_off",function(c){ c.facts.rid=id; c.facts.named=[id]; c.slots.last1=nameRec(id).last; if(rider(id).kind==="human") c.human=true; })}); if(it) r.tearSaid=(r.tearSaid|0)+1; }
  function tick(now){
    if(now!=null) A.now=now;
    if(A.paused) return;
    if(XC) XC.tick();
    var b=A.booth, t=A.now;
    if(TR){ TR.watch(); raceWatch(); lap1Watch(); }
    lineScan();   /* n16: the inside and outside lines */
    if(REC&&CF) CF.watch();   /* (2026-12-28) the passes for the top five called as they happen (callflow.js) */
    if(A.race&&A.race.gated&&!A.race.flagged&&!A.race.left) dropQ(function(x){ return /^show_/.test(x.ev); });   /* (announcers audit) the shows are before the gate and after the flag: a show line still waiting when the race is live is dropped, never said over the racing */
    homeScan();   /* number 41: second, third and the close ones as they cross the line */
    A.q.forEach(function(x){ if(!x.wait||x.after!=null) return; var w=inRace(x,x.wait); if(w>0){ x.wait=null; x.due=t; x.exp=t+x.ttlMs; } else if(w<0) x.exp=t; else { x.due=t+250; x.exp=t+x.ttlMs+250; } });   /* a line about a finish waits until it has happened (homeRows): > 0 = now, 0 = not yet, < 0 = it never will */
    A.q=A.q.filter(function(x){ if(x.after==null&&x.exp<=t){
      if((x.ev==="checkered"||x.ev==="photo_finish")&&!x.late&&t-x.due<30000){ x.late=1; x.exp=t+2500; return true; }   /* (2026-12-28: a page that stood still for some seconds at the flag (a slow TV, the finish pictures loading) let the winner's call run out unheard: it is said at the first moment the page moves again) */
      resolveAfter(x.id); return false; } return true; });
    if(A.race&&A.race.gated&&!A.race.flagged){ clockCheck(); tearCheck(); }
    var due=A.q.filter(function(x){ return x.after==null&&x.due<=t; });
    /* interrupts: the big moments (the flag, the title, crashes, a lead change) by rank; the rest first come, first served */
    due.sort(function(a,b2){ return b2.pri-a.pri||Math.min(a.rank,6)-Math.min(b2.rank,6)||a.due-b2.due||a.rank-b2.rank||a.id-b2.id; });
    var busy=boothBusy();
    if(REC&&!busy&&!(due.length&&due[0].pri===3)&&!(A.race&&A.race.sideways)&&!A.q.some(function(x){ return x.answer; })&&recLeadFix()) return;   /* number 28: first who leads now, then everything else */
    if(due.length){
      var it=due[0];
      if(A.race&&A.race.sideways&&it.ev!=="gate_drop"){ /* nothing between "sideways" and the drop */ return; }
      /* an interrupt cuts a normal or filler line that is speaking, unless that line is nearly over (under 0.9 s left: it waits for the
         end, nobody is cut off in the last word) or has run long (past 1.4 times its length: a slow voice is cut after all) */
      if(busy){ if(CF&&b.cur&&CF.over(it,b.cur,t)){ if(emit(it,true)===true) CF.cut(); return; }   /* (2026-12-28) a big call takes the floor from a smaller shout, a pass in the top five from a calm line (callflow.js; "wait": it waits for its picture, the line goes on) */
        if((it.pri===3||(XC&&b.cur&&b.cur.xch&&XC.cutOK(it)))&&b.cur&&(b.cur.pri<3||((it.ev==="checkered"||it.ev==="photo_finish")&&b.cur.ev!==it.ev))&&!b.cur.done&&cutOK(b.cur,t,it)){ emit(it,true); } return; }
      var gap=gapNeeded(it); if(t<lastEnd()+gap) return;
      /* a normal line that would still be speaking when the next lap's cards turn (a war call there would cut it) waits for that moment, while it
         stays true long enough */
      if(it.pri<=2&&!it.post&&!it.build&&A.race&&A.race.gated&&!(REC&&(it.answer||it.keep))){ var le2=nextBigAt(t);   /* (2026-12-28 keep: a question is answered; a big call may still cut the answer after its first words) */   /* (number 28: Wes has asked him by name: the answer has the floor, the leader at the line does not take it) */
        if(isFinite(le2)&&le2-t<6000&&le2-t>-500){
          if(!(it.follow&&it.parent&&!it.answer&&(!b.cur||b.cur.id!==it.parent))){ var pr2=inRace(it,function(){ return prepare(it); }); if(pr2) it.pre=pr2; }
          var need=it.pre?it.pre.est+200:3000;
          if(need>le2-t&&(LIVEFACT[it.ev]||it.follow)&&it.pre&&le2-t>=1300){ for(var tr=0;tr<4;tr++){ var pr4=inRace(it,function(){ return prepare(it); }); if(pr4&&pr4.est+200<=le2-t){ it.pre=pr4; need=pr4.est+200; break; } } }   /* a shorter way to say it may fit */
          if(need>le2-t){ it.pre=null; if(it.exp>le2+3000){ if(LIVEFACT[it.ev]) it.held=true; if(!busy) talk(); return; }   /* while it waits, a few words that fit may still come (the leader at the line) */ A.q=A.q.filter(function(x){ return x!==it; }); resolveAfter(it.id); return; }   /* it would still be speaking when a big call (or the next cards) comes: it waits for it, or, when it cannot wait that long, is dropped (never cut) */
        } }
      if(it.budget&&A.race&&!it.build&&!it.post&&A.race.gated&&!A.race.flagged&&A.race.tokens<(it.pri>=2?-0.5:0.999)){ A.q=A.q.filter(function(x){ return x!==it; }); resolveAfter(it.id); return; }
      if(!emit(it)){ A.q=A.q.filter(function(x){ return x!==it; }); resolveAfter(it.id); }
      return;
    }
    if(!busy) talk();
  }
  /* may an interrupt cut the line that is speaking? A BIG or HUGE line: never (unless it has run past 2.5 times its length: a stuck engine).
     A lively or calm line: when more than 0.9 s of it is left, or it has run long (1.4 times its length). A line chained after another
     (the post-race read-outs) waits for it instead of cutting it (INTENSITY.md 5.2, 6.3). */
  function cutOK(cur,t,it){ if(it.post) return false; if(cur.xch) return !!(XC&&XC.cutOK(it)); var lv=cur.lv|0, left=A.booth.until-t; if(it.ev==="checkered"||it.ev==="photo_finish") return left>300;   /* the flag waits for nobody */
    if(lv<2&&t<cur.at+650&&cur.est>1200) return false;   /* (announcers audit) a line is heard for a moment before another cuts it: never chopped in its first word */
    if(lv===2&&(it.ev==="lead_change"||it.ev==="last_lap_battle"||it.ev==="crash_out")) return left>1500&&t>=cur.at+650;   /* a new leader does not wait for the rest of a lively line */
    if(lv>=2) return t>cur.at+cur.est*2.5; return left>900||t>cur.at+cur.est*1.4; }
  /* the next line in the queue that will come due (a chained line waits for its predecessor and is not counted) */
  /* the lines whose facts are read live when they are said (the race clock, the view's own moment): one held back for the next cards may still be
     said early in the next lap; every other line is about its own lap and goes stale with it */
  var CARRY={crash_pile:1,crash_remount:1,crash_out:1,multi_crash:1,lead_change:1,lapped:1,you_up:1,you_down:1};   /* (the home rider's pass is called as the picture shows it: deep in the field that is after the leader has started the next lap) */   /* a lap of traffic the view showed at the very end of a lap is still true a moment later (its own 8 s) */
  var FACTSLOT=/\{(?!(rider|last|other|otherLast|you|by|p[1-5]|last[1-5]|a|b|c|aLast|bLast|cLast|red|redLast|second|secondLast|third|first|cutRider|bubble|star|riders|others|humans|lapper|champion|champ|next|old|m1winner|bestBy|quickLast|leaderLast|aheadLast|behindLast|hsLast|wLast|lLast|hwinner|hchamp|num)\})[A-Za-z0-9]+\}/;   /* a slot that is a fact (any slot but a name or a plate) */
  var ATLINE={crash_pile:1,crash_remount:1,crash_out:1,multi_crash:1};   /* still news after the winner's call: a man on the ground (a pass is not: the places are called at the line) */
  function dropQ(pred){ var gone=[]; A.q=A.q.filter(function(x){ if(pred(x)){ gone.push(x.id); return false; } return true; }); gone.forEach(resolveAfter); }
  var RECLIST={running_order:1,talk_top5:1,first_lap_order:1,talk_line:1,talk_laps:1,talk_recap:1,talk_picks:1};   /* number 28: the events whose recorded lines read names in a row */
  var LIVEFACT={lapped:1,track_pass:1,talk_battle:1,talk_you:1,talk_leader:1,talk_top5:1,talk_laps:1,talk_crash:1,talk_points:1,talk_stats:1,talk_season:1,talk_history:1,talk_venue:1,talk_series:1,talk_recap:1,talk_memory:1,rival_meet:1};
  function nextDue(t,minPri){ var best=null; for(var i=0;i<A.q.length;i++){ var x=A.q[i]; if(x.after!=null||x.due<=t||x.picW||(minPri!=null&&x.pri<minPri)) continue;   /* (a call that waits for its picture does not hold the floor: the talk goes on meanwhile) */ if(!best||x.due<best.due) best=x; } return best; }
  /* the next moment a big call may start: the next interrupt in the queue, or the next lap's cards (a war), or the flag */
  function nextBigAt(t){ var n3=nextDue(t,3), at=n3?n3.due:Infinity, le=lapEndAt(); if(le!=null&&le>t-500&&le<at) at=le; return at; }
  function pruneSaid(){ var t=A.now; for(var k in A.said) if(t-A.said[k]>=SAIDMS) delete A.said[k]; var m=A.tk.told; if(m) for(var f in m) if(t-m[f].at>=1800000) delete m[f]; }
  function lastEnd(){ var b=A.booth; return b.cur?(b.cur.done?b.cur.end:b.cur.at+b.cur.est):b.lastEnd; }
  function gapNeeded(it){
    var b=A.booth; if(!b.cur) return 0;
    var nextWho=it.role==="A"?"b":it.role==="C"?"a":null, g2=nextWho&&nextWho!==b.lastWho?650:300;
    if(b.lastPri===3&&it.pri<3) g2=Math.max(g2,1200);
    if(b.lastEv==="checkered"||b.lastEv==="photo_finish") g2=Math.max(g2,it.pri<3?2500:0);
    if(b.run>=2&&nextWho===b.lastWho&&it.pri<3) g2+=1500;
    if(it.pri===0) g2=Math.max(g2,4000);
    if(it.ev==="holeshot"&&A.race&&A.race.gateAt) return Math.max(g2,0);
    return CF?CF.gap(it,g2):g2;   /* (2026-12-28) a late big call follows at once (callflow.js) */
  }

  /* =================================================================================================================================
     TALK: the whole race (the CEO, 2026-10-18: "I want the announcers to talk the entire time, even if they got to bring up history. But it
     should be talking about the race itself"). In the silences of green-flag racing the booth picks the freshest true thing worth saying:
     the race first (the live battles and the gap trends, the war that decided a fight, the person's own rider, the leader and the top five,
     lap times and the fastest lap, crashes and what they cost, the points as they run, the race's numbers), then the riders' season so far
     (this season, as raced here), their history in EARLIER seasons (data/history.js: only seasons over before this round), and the venue and
     the series last. A silence is about 1 to 2.5 s at real lap times (never much over 4 s; Chatter Less about 5 to 8 s, More about 0.6 to
     1.5 s), shorter in proportion when a lap on screen is shorter than the real lap. Every fact is read at the moment it is said, from the
     race clock the picture is at (the time model's lap times and gaps, MXWar.Time), so a line never tells what the picture has not shown.
     Wes calls it (numbers, fights, the order), Hutch explains it (what it means, what a rider needs, the history).
     ================================================================================================================================= */
  function TMm(){ var R=A.R, T=TIME(); return R&&R.tm&&T?T:null; }
  /* the race clock (model ms) the picture is at: the leader's line at the start of this lap plus the time since, never past the line of the
     last lap decided (the field waits there for the next cards); a lap shown shorter than the real one runs the clock faster in proportion */
  function lapSpan(b){ var R=A.R, T=TMm(), tm=R.tm, t0=b>1?T.leaderLine(R,b-1):0, t1=tm.k>=b?T.leaderLine(R,b):null; if(t0==null) t0=0; return {t0:t0,span:t1!=null&&t1>t0?t1-t0:(b===1&&tm.fl>0?tm.fl:tm.p)*1000}; }
  /* the page's own race clock when it gives one (o.clock() -> {t: ms, rate: race ms per page ms}: the view that rides the time model) */
  function pageClock(){ if(typeof o.clock!=="function") return null; var c=null; try{ c=o.clock(); }catch(e){ c=null; } return c&&c.t>=0&&isFinite(c.t)?c:null; }
  function rclock(){
    var r=A.race, R=A.R, T=TMm(); if(!r||!T||!r.gated) return null;
    var pc=pageClock(); if(pc){ var lim0=T.clockLimit(R), c0=pc.t; if(isFinite(lim0)&&c0>lim0) c0=lim0; if(R.tm.done&&R.tm.flag!=null&&c0>R.tm.flag) c0=R.tm.flag; return Math.max(0,Math.round(c0)); }
    var b=Math.max(1,r.lap|0), ls=lapSpan(b), rate=o.lapMs>0?ls.span/Math.max(1,lapLen(b)):1;
    var c=ls.t0+Math.max(0,A.now-rideAt(r,b))*rate, lim=T.clockLimit(R);
    if(isFinite(lim)&&c>lim) c=lim;
    if(R.tm.done&&R.tm.flag!=null&&c>R.tm.flag) c=R.tm.flag;
    return Math.max(0,Math.round(c));
  }
  /* the commentator's own time of a moment of the race clock in the lap now riding (a pass the picture will show) */
  function screenAt(cms){ var r=A.race; if(!r||!TMm()) return A.now; var pc=pageClock(); if(pc) return A.now+(cms-pc.t)/(pc.rate>0?pc.rate:1); var b=Math.max(1,r.lap|0), ls=lapSpan(b), rate=o.lapMs>0?ls.span/Math.max(1,lapLen(b)):1; return rideAt(r,b)+(cms-ls.t0)/rate; }
  /* when the race clock started riding lap b on screen: as its battle was decided (the cards turn as the leader reaches the line; a war holds the
     field there until it is settled) */
  function rideAt(r,b){ return r.rideLap===b&&r.rideAt!=null?r.rideAt:(r.lapAt||A.now); }
  var rowsMemo={c:-1,k:-1,R:null,rows:null};
  function liveRows(at){
    var T=TMm(), c=at!=null?at:rclock(); if(!T||c==null) return null;
    var R=A.R; if(rowsMemo.R===R&&rowsMemo.c===c&&rowsMemo.k===R.tm.k) return rowsMemo.rows;
    var rows=null; try{ rows=T.walker(R).rows(c); }catch(e){ if(o.debug) throw e; rows=null; }
    rowsMemo={c:c,k:R.tm.k,R:R,rows:rows}; return rows;
  }
  function rowOf(rows,s){ for(var i=0;i<rows.length;i++) if(rows[i].s===s) return rows[i]; return null; }
  /* laps down on the leader (the tower's "+1 Lap"): 0 on the lead lap; a lapped rider's gap is told in laps, never in seconds */
  /* the gap to the rider just ahead (s): the tower's own (riders on the lead lap), else from the time model for two lapped riders racing each other */
  function intOf(x,ah,cl){ if(!x||!ah) return null; if(x.int!=null) return x.int; var T=TMm(); if(!T||x.pr==null||ah.pr==null||ah.pr<x.pr) return null; var ta=null; try{ ta=T.timeAt(A.R,ah.s,x.pr); }catch(e){ ta=null; } return ta==null?null:Math.round(cl-ta)/1000; }
  function lapsDown(rows,x){ var ld=rows&&rows[0]; if(!ld||!x||x===ld||ld.pr==null||x.pr==null) return 0; var a=Math.floor(ld.pr), b=Math.floor(x.pr), dl=a-b-(ld.pr-a<x.pr-b?1:0); return dl>0?dl:0; }
  function onTrack(x){ return !!(x&&!x.dnf&&x.status!=="out"&&x.status!=="pits"); }
  function racingRow(x){ return !!(x&&!x.dnf&&x.status==="run"); }
  function crossT(s,k){ var T=A.R.tm.r[s].T; return k>=1&&T.length>=k?T[k-1]:null; }
  function lapsBy(s,c){ var T=A.R.tm.r[s].T, n=0; while(n<T.length&&T[n]<=c) n++; return n; }
  function crossGap(sa,sb,k){ var a=crossT(sa,k), b=crossT(sb,k); return a!=null&&b!=null?(b-a)/1000:null; }
  function lineLeader(k){ var best=-1, bt=Infinity, n=A.R.tm.r.length; for(var s=0;s<n;s++){ var t=crossT(s,k); if(t!=null&&t<bt){ bt=t; best=s; } } return best; }
  /* the gap from a (ahead) to b over the last laps at the line: "closing" (b gains 0.4 s or more), "away" (a pulls out), "steady" (locked
     within 0.3 s, both under 1.5 s behind) - and the live gap now must agree with the trend */
  function trendOf(sa,sb,c,now){
    var K=Math.min(lapsBy(sa,c),lapsBy(sb,c)); if(K<3) return null;
    for(var m=3;m>=2;m--){
      if(K-m<1) continue;
      var g1=crossGap(sa,sb,K), g0=crossGap(sa,sb,K-m); if(g1==null||g0==null||g1<0||g0<0) continue;
      var d=g1-g0, live=now!=null?now:g1;
      if(d<=-0.4&&live<g0-0.2) return {kind:"closing",m:m,g0:g0,g1:g1,d:d,K:K};
      if(d>=0.4&&live>g0+0.2) return {kind:"away",m:m,g0:g0,g1:g1,d:d,K:K};
      if(Math.abs(d)<0.3&&Math.max(g0,g1)<=1.5&&Math.abs(live-g0)<0.4) return {kind:"steady",m:m,g0:g0,g1:g1,d:d,K:K};
      return null;
    }
    return null;
  }
  /* the live running order as slots (p1..p5 full names, last1..last5 last names) */
  function liveOrderSlots(sl,rows){
    ["p1","p2","p3","p4","p5","last1","last2","last3","last4","last5","gap"].forEach(function(k){ delete sl[k]; });
    var al=rows.filter(onTrack);
    ["p1","p2","p3","p4","p5"].forEach(function(k,i){ if(al[i]) sl[k]=nameRec(seatId(al[i].s)).full; });
    ["last1","last2","last3","last4","last5"].forEach(function(k,i){ if(al[i]) sl[k]=nameRec(seatId(al[i].s)).last; });
    return al;
  }
  /* a talk line's context: the round and the race as always, the order from the clock, the facts it states (checked by the tests) */
  function talkBase(topic,cl,rows){
    var c=baseCtx(); c.facts.ev="talk"; c.facts.topic=topic; c.facts.clock=cl; c.facts.named=[];
    if(rows) liveOrderSlots(c.slots,rows);
    return c;
  }
  function humanSeats(){ var out=[]; (A.rmap||[]).forEach(function(id,s){ var R=rider(id); if(R&&R.kind==="human") out.push(s); }); return out; }
  function leftLaps(){ var r=A.race; return r?r.len-r.lap+1:0; }
  /* least recently used among a topic's variants that have something to say */
  function pickVar(topic,list){
    if(!list.length) return null; var m=A.tk.sig[topic]||(A.tk.sig[topic]={});
    list.sort(function(a,b){ return (m[a.v]||0)-(m[b.v]||0)||(b.w||1)-(a.w||1); });
    var top=list.filter(function(x){ return (m[x.v]||0)===(m[list[0].v]||0); });
    var pk=top.length>1?top[Math.floor(rnd()*top.length)]:list[0];
    return pk;
  }
  function useVar(topic,v){ (A.tk.sig[topic]||(A.tk.sig[topic]={}))[v]=A.now; }
  /* the facts the talk has told, and when (review fixes: the same fact is not told again a minute later in other words: a lap time, the order of the
     top five, the lead, a count). A talk line's context names its facts by the tag of the templates that state them (c.fk: tag -> {k, v}; "_" =
     every template); once a line is said, the facts of ITS template are noted. A fact is fresh when it was never told, was told long enough ago
     (half as long in the last resort before a silence), or its number has really moved since (by step). The facts are kept per race (a seat is
     another rider in the next race). */
  function factKey(k){ return (A.race?A.race.key+"/"+(A.race.ri|0):"")+"#"+k; }
  function factFresh(k,ms,v,step){ var m=A.tk.told, x=m&&m[factKey(k)]; if(!x) return true; if(A.now-x.at>=(A.tk.relax?ms/2:ms)) return true; if(v!=null&&x.v!=null&&step!=null) return Math.abs(v-x.v)>=step; return false; }
  function noteFacts(tpl,fk){ var m=A.tk.told||(A.tk.told={}); tplTags(tpl).concat(["_"]).forEach(function(x){ var f=fk[x]; if(!f) return; (Array.isArray(f)?f:[f]).forEach(function(y){ if(y&&y.k) m[factKey(y.k)]={at:A.now,v:y.v!=null?y.v:null}; }); }); }

  /* ---- 1. the live battles: two riders inside 1.2 s, side by side or closing, the trend at the line, the war that set it up ---- */
  function topicBattle(rows,cl){
    var r=A.race, cands=[];
    for(var i=1;i<rows.length&&i<16;i++){
      var a=rows[i-1], b=rows[i]; if(!racingRow(a)||!racingRow(b)||b.place!==a.place+1||b.int==null||b.int>1.2) continue;
      var hum=isHumanSeat(a.s)||isHumanSeat(b.s), key=Math.min(a.s,b.s)+"|"+Math.max(a.s,b.s), lastP=A.tk.pair[key];
      if(REC&&A.tk.trio&&A.now-A.tk.trio.at<(A.tk.relax?25000:50000)&&A.tk.trio.s.indexOf(a.s)>=0&&A.tk.trio.s.indexOf(b.s)>=0) continue;   /* (number 28: the same three in another order, six seconds later) */
      var exB=BMM()?A.tk.exch:null, exOn=!!(exB&&exB.key===key&&exB.left>0&&A.now-exB.at<26000);   /* number 41: an exchange of 2 to 4 lines about ONE fight, then it is left alone for a while */
      if(BMM()&&A.tk.pairQ&&A.tk.pairQ[key]>A.now) continue;
      if(!exOn&&lastP!=null&&A.now-lastP<(A.tk.relax?(hum?8000:12000):(hum?16000:24000))) continue;
      var hr=hum&&((isHumanSeat(a.s)&&pnRest(seatId(a.s)))||(isHumanSeat(b.s)&&pnRest(seatId(b.s))));   /* mxann4: just talked about: the fight around him first */
      var pv=0; if(PIC) try{ var q9=PIC.reach([a.s,b.s]); pv=q9>=2?0.9:q9>=1?0.1:-0.5; }catch(e){}   /* (the calm cameraman: the fight the picture holds is the one they talk about) */
      cands.push({a:a,b:b,key:key,ex:exOn,sc:1.3-Math.min(a.place,12)*0.06+(hum?(hr?-0.4:0.5):0)+(b.int<=0.35?0.15:0)+(exOn?3:0)+pv});
    }
    if(!cands.length) return null;
    cands.sort(function(x,y){ return y.sc-x.sc; }); var pk=cands[0];
    var bmx=BMM(), bwho=A.booth.lastWho, exRole=pk.ex&&bwho?(bwho==="a"?"A":"C"):null;
    return {k:"battle",ev:"talk_battle",sc:pk.sc,fp:pk.ex?0:0.5,role:exRole||undefined,ctx:battleCtx(pk.a.s,pk.b.s),subj:[pk.a.s,pk.b.s],mark:function(){ A.tk.pair[pk.key]=A.now; A.tk.rider[seatId(pk.a.s)]=A.now; A.tk.rider[seatId(pk.b.s)]=A.now; if(r) r.battleN=(r.battleN|0)+1;
      if(bmx){ var e=A.tk.exch; if(pk.ex&&e&&e.key===pk.key){ e.left--; e.at=A.now; if(e.left<=0){ (A.tk.pairQ=A.tk.pairQ||{})[pk.key]=A.now+110000; } } else A.tk.exch={key:pk.key,left:1+Math.floor(rnd()*3),at:A.now}; } }};
  }
  function battleCtx(sa,sb){
    return function(){
      var r=A.race, cl=rclock(), rows=cl!=null?liveRows(cl):null; if(!rows) return null;
      var a=rowOf(rows,sa), b=rowOf(rows,sb); if(!racingRow(a)||!racingRow(b)||b.place!==a.place+1||b.int==null||b.int>1.5) return null;
      var c=talkBase("battle",cl,rows), sl=c.slots, t=c.tags, ia=seatId(sa), ib=seatId(sb), na=nameRec(ia), nb=nameRec(ib);
      sl.a=na.full; sl.b=nb.full; sl.aLast=na.last; sl.bLast=nb.last; sl.place=ordV(a.place); var gv=gapSecV(b.int); if(gv) sl.gap=gv;
      if(b.int<=0.35) t.side=1; else t.close=1; if(REC&&b.int<=0.7) t.tight=1;   /* (number 28: "nose to tail", "all over the back wheel": what the picture shows, not a second and a half) */
      c.facts.seats=[sa,sb]; c.facts.places=[a.place,b.place]; c.facts.gapS=b.int; c.facts.named=[ia,ib]; c.facts.livePlace=a.place;
      var tr=trendOf(sa,sb,cl,b.int);
      if(tr&&REC&&!recTrend(tr.kind,sa,sb,b.int)) tr=null;   /* (number 28: what he heard last about these two says something else) */
      if(tr){ t[tr.kind]=1; var g0=gapSecV(tr.g0), cut=gapSecV(Math.abs(tr.d)); if(g0) sl.gap0=g0; if(cut) sl.cutBy=cut; sl.kLaps=cntV(tr.m,"lap","laps"); c.facts.trend={kind:tr.kind,m:tr.m,K:tr.K,g0:tr.g0,g1:tr.g1}; }
      /* the war that set this fight up: both of them tied, one of them won it, in the last five laps */
      var wl=(r.warLog||[]).filter(function(w){ return w.seats.indexOf(sa)>=0&&w.seats.indexOf(sb)>=0&&(w.win===sa||w.win===sb)&&w.lap>=r.lap-5; }).pop();
      if(wl){ var cp=wl.card!=null?cardPV(wl.card):null, wc=wl.wc!=null?cardV(wl.wc):null, los=wl.win===sa?sb:sa;
        if(cp&&wc){ t.war=1; sl.warLap=numV(wl.lap); sl.cardp=(RC()&&A.R&&RC().isWild(A.R,wl.card))?V("wild cards"):cp; sl.wLast=nameRec(seatId(wl.win)).last; sl.lLast=nameRec(seatId(los)).last; sl.wcard=wc; c.facts.war={lap:wl.lap,win:seatId(wl.win),los:seatId(los),card:rankOf(wl.card),wc:rankOf(wl.wc)}; } }
      var cc=rows[b.place]; if(racingRow(cc)&&cc.place===b.place+1&&cc.int!=null&&cc.int<=1.2){ var nc=nameRec(seatId(cc.s)); t.many=1; if(cc.int>0.8) delete t.tight; sl.c=nc.full; sl.cLast=nc.last; c.facts.seats.push(cc.s); c.facts.named.push(nc.id); c.facts.places.push(cc.place); c.facts.gapC=cc.int; }
      if(a.place===1) t.lead=1; else if(a.place===2) t.second=1; else if(a.place===3) t.third=1;
      if(a.place<=5&&a.place>1) t.top5=1;
      var hum=na.human||nb.human; if(a.place>=8&&!hum) t.back=1;
      if(na.make&&nb.make&&na.make.c===nb.make.c){ t.mates=1; sl.make=na.make; }
      if(r.cut>0&&a.place===r.cut) t.cutfight=1;
      if(na.human){ t.you=1; t.youAhead=1; sl.you=na.full; sl.otherLast=nb.last; c.human=true; }
      else if(nb.human){ t.you=1; t.youBehind=1; sl.you=nb.full; sl.otherLast=na.last; c.human=true; }
      if(cc&&t.many&&isHumanSeat(cc.s)) c.human=true;
      c.story={kind:"battle",riders:c.facts.seats.slice()};
      return c;
    };
  }

  /* ---- 2. the person's own rider: the place, the gaps ahead and behind, what he needs ---- */
  function topicYou(rows,cl){
    var hs=humanSeats().filter(function(s){ var x=rowOf(rows,s); return x&&onTrack(x)&&x.status!=="down"; });
    if(!hs.length) return null;
    hs.sort(function(a,b){ return (A.tk.rider[seatId(a)]||0)-(A.tk.rider[seatId(b)]||0); });
    var s=hs[0], y=youRow(rows,s,cl); if(!y) return null; var me=y.me;
    var sig="you:"+s+":"+y.p+":"+(y.ah?y.ah.s:-1)+":"+(y.bh?y.bh.s:-1);
    /* the order around him has not changed since his own talk last spoke: it rests a minute unless a gap has really moved (the review:
       "Maverick leads Staten by 25 to 29 seconds", eight times in 50 s): the race around him has the floor */
    var yl=(A.tk.youLast||{})[seatId(s)];   /* per person (Party Mode: each home rider has his own) */
    if(yl&&yl.sig===sig&&A.now-yl.at<60000&&!gapMoved(y.iA,yl.iA,false)&&!gapMoved(y.iB,yl.iB,y.p===1)) return null;
    return {k:"you",ev:"talk_you",sc:y.p===1?0.75:lapsDown(rows,me)>0?0.7:y.p>10?0.85:1,sig:sig,fp:0.5,ctx:youTalkCtx(s),subj:[s],mark:function(){ A.tk.rider[seatId(s)]=A.now; (A.tk.youLast=A.tk.youLast||{})[seatId(s)]={sig:sig,at:A.now,iA:y.iA,iB:y.iB}; }};
  }
  /* the person's row and the gaps either side of him (seconds; null when there is none to tell) */
  function youRow(rows,s,cl){
    var me=rowOf(rows,s); if(!me||!onTrack(me)||me.status==="down") return null;
    var p=me.place, ah=p>1?rows[p-2]:null, bh=rows[p]||null, iA=ah&&onTrack(ah)?intOf(me,ah,cl):null, iB=bh&&onTrack(bh)?intOf(bh,me,cl):null;
    return {me:me,p:p,ah:ah,bh:bh,iA:iA!=null&&iA>=0?iA:null,iB:iB!=null&&iB>=0?iB:null};
  }
  /* a gap that really moved: under 3 s by 0.6 s; above that by more than a second and a sixth of itself (two seconds behind a leader: "leads by
     25 seconds" and then "leads by 26 seconds" is the same fact) */
  function gapStep(g,lead){ return g<=3?0.6:Math.max(lead?2.05:1.05,0.15*g); }
  function gapMoved(a,b,lead){ if(a==null||b==null) return false; return Math.abs(a-b)>=gapStep(Math.min(a,b),lead); }
  /* what the person's own talk last told (which fact, its value, when): the same fact is not told again inside 75 s (his place: 90 s) unless it
     changed: another rider, or a gap that really moved (no "Pinney is 1.7 seconds back" and then "Pinney is 1.8 seconds behind Maverick"). A
     line that tells his place, or that he leads, notes his place. */
  var YOUF={ahead:1,behind:1,gapL:1,lapped:1,placeNew:1,gainedStart:1,lostStart:1};
  function youSnap(tag,f){ return tag==="ahead"?{w:f.ahead,g:f.gapA}:tag==="behind"?{w:f.behind,g:f.gapB}:tag==="gapL"?{w:f.leader,g:f.gapL}:tag==="lapped"?{w:f.down+":"+f.lp,g:null}:
    tag==="gainedStart"||tag==="lostStart"?{w:tag,g:null,n:Math.abs((f.startPlace|0)-(f.lp|0))}:{w:f.lp,g:null}; }
  function youMemo(f){ var all=A.tk.yf||(A.tk.yf={}), k=f&&f.you!=null?f.you:"_"; return all[k]||(all[k]={}); }   /* per person */
  function noteYouFacts(tpl,ctx){ var f=ctx.facts||{}, m=youMemo(f), tg=tplTags(tpl);
    tg.forEach(function(x){ if(YOUF[x]) m[x]={v:youSnap(x,f),at:A.now}; });
    if(tg.indexOf("lead")>=0||/\{place\}/.test(tplText(tpl))) m.placeNew={v:youSnap("placeNew",f),at:A.now}; }
  function youFresh(tag,f){ var m=youMemo(f)[tag], st=tag==="gainedStart"||tag==="lostStart"; if(!m||A.now-m.at>=(st?180000:tag==="placeNew"?90000:75000)) return true;
    var v=youSnap(tag,f); if(v.w!==m.v.w) return true; if(st) return Math.abs(v.n-m.v.n)>=2;   /* the spots made up since lap one: again when two more are made up (or lost) */
    return gapMoved(v.g,m.v.g,tag==="behind"&&f.lp===1); }
  function youTalkCtx(s){
    return function(){
      var r=A.race, cl=rclock(), rows=cl!=null?liveRows(cl):null; if(!rows) return null;
      var me=rowOf(rows,s); if(!onTrack(me)) return null;
      var c=talkBase("you",cl,rows), sl=c.slots, t=c.tags, id=seatId(s), p=me.place;
      sl.you=nameRec(id).full; sl.place=ordV(p); c.human=true; c.facts.you=id; c.facts.lp=p; c.facts.named=[id]; c.facts.livePlace=p;
      var ah=p>1?rows[p-2]:null, bh=rows[p]||null;
      var iA=ah&&onTrack(ah)?intOf(me,ah,cl):null, iB=bh&&onTrack(bh)?intOf(bh,me,cl):null;
      if(iA!=null&&iA>=0){ var ga=gapSecV(iA); if(ga){ t.ahead=1; sl.aheadLast=nameRec(seatId(ah.s)).last; sl.gapA=ga; c.facts.ahead=seatId(ah.s); c.facts.gapA=iA; if(iA<=1.5) t.aheadClose=1; } }
      if(iB!=null&&iB>=0){ var gb=gapSecV(iB); if(gb){ t.behind=1; sl.behindLast=nameRec(seatId(bh.s)).last; sl.gapB=gb; c.facts.behind=seatId(bh.s); c.facts.gapB=iB; if(iB<=1.5) t.behindClose=1; if(REC&&iB>=3) t.behindFar=1; } }   /* (number 28: nobody "has to watch out" for a man eight seconds back) */
      if(p===1) t.lead=1; else if(p<=3) t.podium=1; if(REC&&p===1&&!(iB!=null&&iB<2)) t.leadClear=1;   /* ("ride your own race", "you're in charge": not with somebody on his back wheel) */
      if(p>=4&&p<=6){ t.toPodium=1; sl.toPodN=cntV(p-3,"spot","spots"); if(p===4) t.reach=1; }
      if(p>=7&&p<=10&&!(r.cut>0)) t.top10=1;   /* a heat's story is the transfer line, not the top ten */
      if(p>=11&&p<=15&&!(r.cut>0)){ t.toTen=1; sl.toTenN=cntV(p-10,"spot","spots"); }
      if(p>=12) t.back=1;
      if(r.cut>0){ if(p<=r.cut) t.in=1; else { t.out=1; sl.toCutN=cntV(p-r.cut,"spot","spots"); if(p===r.cut+1) t.bubble=1; } c.facts.cut=r.cut; }
      var dn=lapsDown(rows,me);
      if(dn>0){ t.lapped=1; sl.downN=dn===1?V("a lap"):cntV(dn,"lap","laps"); c.facts.down=dn; }
      else if(p>1&&me.gs!=null&&rows[0]&&onTrack(rows[0])){ var gl=gapSecV(me.gs); if(gl){ t.gapL=1; sl.gapL=gl; sl.leaderLast=nameRec(seatId(rows[0].s)).last; c.facts.gapL=me.gs; c.facts.leader=seatId(rows[0].s); } }
      /* against the opening lap: the spots made up or lost since (a race of more than two laps) */
      var sp=r.startPlace&&r.startPlace[s];
      if(sp>0&&r.lap>=3&&!t.lapped){ if(sp-p>=2){ t.gainedStart=1; sl.gainN=cntV(sp-p,"spot","spots"); sl.startPlace=ordV(sp); c.facts.startPlace=sp; } else if(p-sp>=2){ t.lostStart=1; sl.lostN=cntV(p-sp,"spot","spots"); sl.startPlace=ordV(sp); c.facts.startPlace=sp; } }
      if(!t.lapped&&(p<=Math.max(3,Math.ceil(rows.filter(onTrack).length/2))||t.gainedStart)) t.smart=1;   /* "a smart race" only for a rider who is having one */
      if(t.ahead&&!youFresh("ahead",c.facts)){ delete t.ahead; delete t.aheadClose; }
      if(t.behind&&!youFresh("behind",c.facts)){ delete t.behind; delete t.behindClose; }
      if(t.gapL&&!youFresh("gapL",c.facts)) delete t.gapL;
      if(t.lapped&&!youFresh("lapped",c.facts)) delete t.lapped;
      if(t.gainedStart&&!youFresh("gainedStart",c.facts)) delete t.gainedStart;
      if(t.lostStart&&!youFresh("lostStart",c.facts)) delete t.lostStart;
      if(youFresh("placeNew",c.facts)){ t.placeNew=1; if(p===1) t.leadNew=1; }   /* "he leads" is a fact too: not again inside 90 s (the review) */
      if(p===1&&iB!=null&&iB>=0&&iB<=1.5) t.leadClose=1;   /* the intensity: his lead under pressure (a lead told while he is clear is not BIG) */
      c.story={kind:"you",riders:[s],label:nameRec(id).whole.c};
      return c;
    };
  }

  /* ---- 3. the leader: the lead in seconds, its trend at the line, the laps he has led ---- */
  /* the leader's facts and whether each is fresh (review fixes: "leads by 25 seconds", then "leads by 26 seconds" is the same fact): the gap again
     only when it has really moved or after 75 s; its size (close, clear), its trend, the laps he has led each with their own time */
  function leaderFacts(sa,sb,cl,b){
    var f={gs:b.gs,size:b.gs<=1.5?"small":b.gs>=5?"big":null,trend:null,led:0,ledall:false};
    var K=Math.min(lapsBy(sa,cl),lapsBy(sb,cl));
    if(K>=3){ var m=K>=4?3:2, g1=crossGap(sa,sb,K), g0=crossGap(sa,sb,K-m);
      if(g1!=null&&g0!=null&&g1>0&&g0>0){ var d=g1-g0, kd=d>=0.5&&b.gs>g0+0.2?"growing":d<=-0.5&&b.gs<g0-0.2?"shrinking":Math.abs(d)<0.3&&Math.abs(b.gs-g0)<0.5?"steady":null;
        if(kd) f.trend={kind:kd,m:m,K:K,g0:g0,g1:g1}; } }
    var KL=lapsBy(sa,cl); for(var k=1;k<=KL;k++) if(lineLeader(k)===sa) f.led++;
    f.ledall=KL>=4&&f.led===KL&&!recPassed();
    f.kGap="LD|gap|"+sa+"|"+sb; f.kSize="LD|size|"+sa+"|"+f.size; f.kTr=f.trend?"LD|tr|"+sa+"|"+sb+"|"+f.trend.kind:null; f.kLed="LD|led|"+sa; f.kAll="LD|ledall|"+sa;
    if(REC&&f.trend&&!recTrend(f.trend.kind,sa,sb,b.gs)){ f.trend=null; f.kTr=null; }   /* number 28: "the lead is growing" only when it is more than the listener last heard */
    f.fGap=factFresh(f.kGap,75000,b.gs,gapStep(b.gs,true)); f.fSize=!!f.size&&factFresh(f.kSize,180000); f.fTr=!!f.trend&&factFresh(f.kTr,120000);
    f.fLed=f.led>=3&&factFresh(f.kLed,300000,f.led,3); f.fAll=f.ledall&&factFresh(f.kAll,300000);
    return f;
  }
  function topicLeader(rows,cl){
    var a=rows[0], b=rows[1]; if(!racingRow(a)||!onTrack(b)||b.gs==null||b.gs<0.4) return null;
    if(isHumanSeat(a.s)&&!(TR&&TR.closing())) return null;   /* the person leading: his own talk tells the lead (no "Maverick leads by 4 s" twice over) */
    if(lapsDown(rows,b)) return null;
    var f=leaderFacts(a.s,b.s,cl,b); if(!(f.fGap||f.fSize||f.fTr||f.fLed||f.fAll)) return null;
    return {k:"leader",ev:"talk_leader",sc:1,sig:"leader:"+a.s+":"+b.s+":"+Math.round(b.gs),fp:0.4,ctx:leaderTalkCtx(a.s,b.s),subj:[a.s,b.s],mark:function(){ A.tk.rider[seatId(a.s)]=A.now; }};
  }
  function leaderTalkCtx(sa,sb){
    return function(){
      var r=A.race, cl=rclock(), rows=cl!=null?liveRows(cl):null; if(!rows) return null;
      var a=rows[0], b=rows[1]; if(!a||!b||a.s!==sa||b.s!==sb||!racingRow(a)||!onTrack(b)||b.gs==null||lapsDown(rows,b)) return null;
      var gv=gapSecV(b.gs); if(!gv) return null;
      var c=talkBase("leader",cl,rows), sl=c.slots, t=c.tags; sl.gap=gv;
      c.facts.seats=[sa,sb]; c.facts.gapS=b.gs; c.facts.named=[seatId(sa),seatId(sb)]; c.facts.livePlace=1;
      var f=leaderFacts(sa,sb,cl,b), kg={k:f.kGap,v:b.gs}; c.fk={gapF:kg};
      if(f.fGap) t.gapF=1;
      if(f.fSize){ if(f.size==="small") t.small=1; else t.big=1; c.fk.small=c.fk.big={k:f.kSize}; }
      if(f.fTr){ if(f.trend.kind==="growing") t.growing=1; else if(f.trend.kind==="shrinking") t.shrinking=1; else t.steady=1; var gg=gapSecV(f.trend.g0); if(gg) sl.gap0=gg; sl.kLaps=cntV(f.trend.m,"lap","laps"); c.facts.trend={m:f.trend.m,K:f.trend.K,g0:f.trend.g0,g1:f.trend.g1}; c.fk[f.trend.kind]=[{k:f.kTr},kg]; }
      if(f.fLed){ t.ledk=1; sl.ledN=cntV(f.led,"lap","laps"); c.facts.led=f.led; c.fk.ledk={k:f.kLed,v:f.led}; }
      if(f.fAll){ t.ledall=1; c.facts.ledAll=f.led; c.fk.ledall={k:f.kAll}; }
      if(isHumanSeat(sa)||isHumanSeat(sb)) c.human=true;
      c.story={kind:"leader",riders:[sa,sb]};
      return c;
    };
  }

  /* ---- the leader at the line: a few words while the next lap's cards are a moment away (only when nothing longer fits before them) ---- */
  /* mxann4: Wes's throw to Hutch (talk() throwFirst): the topic Hutch is about to answer, as a tag (thRecap, thLaps, thStats, thCrash, thSeason,
     thMemory, thRider, thColour, thVenue, thSeries); the season and the earlier rounds only from round two (else a plain throw). No fact in it. */
  function throwCtx(tag,subj){
    return function(){
      var c=baseCtx(), ri=A.race&&A.race.rc?A.race.rc.ri:(A.G?A.G.ri:0); c.facts.ev="throw"; c.facts.named=[]; c.facts.topic=tag;
      if((subj||[]).some(isHumanSeat)) c.human=true;
      if(!((tag==="thSeason"||tag==="thMemory")&&!(ri>0))) c.tags[tag]=1;
      return c;
    };
  }
  function lineTalkCtx(){
    return function(){
      var r=A.race, cl=rclock(), rows=cl!=null?liveRows(cl):null; if(!rows||r.flagged) return null;
      var a=rows[0], b=rows[1]; if(!racingRow(a)) return null;
      var c=talkBase("line",cl,rows), sl=c.slots, t=c.tags, ia=seatId(a.s);
      c.facts.seats=[a.s]; c.facts.named=[ia]; c.facts.livePlace=1;
      if(r.lap<r.len){ t.next=1; sl.nextLap=numV(r.lap+1); }
      if(onTrack(b)&&b.gs!=null&&!lapsDown(rows,b)){ if(b.gs<=1){ t.near=1; if(REC&&b.gs<=0.7) t.tight=1; c.facts.named.push(seatId(b.s)); c.facts.seats.push(b.s); c.facts.gapS=b.gs; } else if(b.gs>=3){ t.clear=1; c.facts.gapS=b.gs; } }
      if(isHumanSeat(a.s)||(t.near&&isHumanSeat(b.s))) c.human=true;
      c.story={kind:"leader",riders:[a.s]};
      return c;
    };
  }

  /* ---- 4. the top five ---- */
  /* an order told is not told again for four minutes (or until it changes); a gap back to the leader not until it has really moved (review fixes:
     the same top five read four times in five minutes) */
  function top5Facts(rows,al){
    var f={o5:"T5|o5|"+al.slice(0,5).map(function(x){ return x.s; }).join(","),o3:"T5|o3|"+al.slice(0,3).map(function(x){ return x.s; }).join(","),o45:"T5|o45|"+al[3].s+","+al[4].s,g:{}};
    [[2,"gap3"],[3,"gap4"],[4,"gap5"]].forEach(function(z){ var x=al[z[0]]; if(x&&x.gs!=null&&!lapsDown(rows,x)) f.g[z[1]]={k:"T5|"+z[1]+"|"+x.s,v:x.gs}; });
    f.fo5=factFresh(f.o5,240000); f.fo3=factFresh(f.o3,240000); f.fo45=factFresh(f.o45,240000);
    for(var k in f.g) f.g[k].fresh=factFresh(f.g[k].k,180000,f.g[k].v,Math.max(2,0.15*f.g[k].v));
    return f;
  }
  function topicTop5(rows,cl){
    var al=rows.filter(onTrack); if(al.length<8) return null;
    var f=top5Facts(rows,al), any=(f.fo5&&f.fo3&&f.fo45)||f.fo3||f.fo45; for(var k in f.g) if(f.g[k].fresh) any=true;
    if(!any) return null;
    return {k:"top5",ev:"talk_top5",sc:1,fp:0.15,ctx:function(){
      var cl2=rclock(), rows2=cl2!=null?liveRows(cl2):null; if(!rows2) return null;
      var c=talkBase("top5",cl2,rows2), sl=c.slots, t=c.tags, al2=rows2.filter(onTrack); if(al2.length<5) return null;
      var f2=top5Facts(rows2,al2);
      c.facts.order=al2.slice(0,5).map(function(x){ return seatId(x.s); }); c.facts.named=c.facts.order.slice(); c.facts.livePlace=1;
      c.fk={order5:[{k:f2.o5},{k:f2.o3},{k:f2.o45}],order3:{k:f2.o3},order45:{k:f2.o45}};
      if(f2.fo5&&f2.fo3&&f2.fo45) t.order5=1; if(f2.fo3) t.order3=1; if(f2.fo45) t.order45=1;
      ["gap3","gap4","gap5"].forEach(function(n){ var g=f2.g[n]; if(!g||!g.fresh) return; if(REC&&Math.round(g.v)>10){ var far="far"+n.charAt(3); t[far]=1; c.fk[far]={k:g.k,v:g.v}; return; } var v=gapSecV(g.v); if(!v) return; sl[n]=v; t[n]=1; c.facts[n]=g.v; c.fk[n]={k:g.k,v:g.v}; });
      if(al2.slice(1,5).every(function(x){ return x.int!=null&&x.int>=2; })&&factFresh("T5|spread",300000)){ t.spread=1; c.fk.spread={k:"T5|spread"}; }
      if(t.gap5&&al2[4].gs<=5&&factFresh("T5|tight",180000)){ t.tight5=1; c.fk.tight5=[{k:"T5|tight"},c.fk.gap5]; }
      if(al2.slice(0,5).some(function(x){ return isHumanSeat(x.s); })) c.human=true;
      c.story={kind:"leader",riders:al2.slice(0,3).map(function(x){ return x.s; })};
      return c; }};
  }

  /* ---- 5. lap times: the fastest lap of the race, a new one, the leader's last lap, the person's, the quickest on the last lap ---- */
  function topicLaps(rows,cl){
    var r=A.race, R=A.R, T=TMm(), lead=rows[0]; if(!lead||!onTrack(lead)) return null;
    var best=null; rows.forEach(function(x){ if(x.best!=null&&x.bestK>=2&&(!best||x.best<best.t)) best={s:x.s,t:x.best,k:x.bestK}; });
    var vs=[], bestKey=best?best.s+"@"+best.k:null, lspan=lapSpan(Math.max(1,r.lap|0)).span;
    /* each fact once (review fixes: "Maverick turned a 2:09.3", "Maverick just turned a 2:09.3" and "the leader's last lap: 2:09.3" in 75 s): a
       rider's lap time once, the quickest of a lap once, the race's fastest lap again only after five minutes */
    if(best&&factFresh("L|best|"+bestKey,300000)){ var bt=crossT(best.s,best.k); var isNew=bt!=null&&bt<=cl&&cl-bt<lspan*0.8&&A.tk.bestSaid!==bestKey&&best.k>=3&&(r.bestN|0)<(r.len>=12?3:2);   /* (news from the second timed lap on, twice a heat, three times a Main: it was called 8 times in one race) */ vs.push({v:isNew?"bestNew":"best",w:isNew?3:1}); if(isHumanSeat(best.s)) vs.push({v:"bestYou",w:2}); }
    if(lead.last!=null&&lead.lastK>=2&&factFresh("L|lap|"+lead.s+"@"+lead.lastK,600000)) vs.push({v:"leadLap",w:1});
    var hs=humanSeats().filter(function(s){ var x=rowOf(rows,s); return x&&onTrack(x)&&x.last!=null&&x.lastK>=2&&factFresh("L|lap|"+s+"@"+x.lastK,600000); }); if(hs.length) vs.push({v:"youLap",w:1.5});
    var K=lead.lastK|0, quick=null;
    if(K>=2) rows.forEach(function(x){ if(!onTrack(x)||lapsBy(x.s,cl)<K||R.tm.r[x.s].hold[K]||R.tm.yz[K]) return; var lt=(crossT(x.s,K)-crossT(x.s,K-1))/1000; if(!quick||lt<quick.t) quick={s:x.s,t:lt,k:K}; });
    if(quick&&quick.s!==lead.s&&factFresh("L|quick|"+quick.k,600000)&&factFresh("L|lap|"+quick.s+"@"+quick.k,600000)) vs.push({v:"quick",w:1});
    var pk=vs.filter(function(x){ return x.v==="bestNew"; })[0]||pickVar("laps",vs); if(!pk) return null;   /* (a new fastest lap is the lap times' news: not left to chance) */
    return {k:"laps",ev:"talk_laps",sc:pk.v==="bestNew"?3.2:1,now:pk.v==="bestNew",role:pk.v==="bestNew"?"C":null,fp:0.25,   /* (the call is Adam's: he has four ways to say it, Eric one, which was heard in 15 races of 20) */   /* a new fastest lap of the race is news: told while it is new (it was heard for 3 of 32) */ctx:lapsTalkCtx(pk.v,best,quick,hs[0]),mark:function(){ useVar("laps",pk.v); if(pk.v==="bestNew") r.bestN=(r.bestN|0)+1; if(pk.v==="bestNew"||pk.v==="best"||pk.v==="bestYou") A.tk.bestSaid=bestKey; }};
  }
  function lapsTalkCtx(v,best,quick,hseat){
    return function(){
      var cl=rclock(), rows=cl!=null?liveRows(cl):null; if(!rows) return null;
      var c=talkBase("laps",cl,rows), sl=c.slots, t=c.tags, lead=rows[0]; c.facts.v=v;
      if(v==="best"||v==="bestNew"||v==="bestYou"){ if(!best) return null; var bx=rowOf(rows,best.s); if(!bx||bx.best==null||Math.abs(bx.best-best.t)>0.0005) return null;
        t[v==="bestYou"?"bestYou":v]=1; if(v==="bestYou"){ t.you=1; sl.you=nameRec(seatId(best.s)).full; c.human=true; } sl.bestBy=nameRec(seatId(best.s)).last; sl.bestLap=lapTimeV(best.t); sl.bestLapNo=numV(best.k);
        c.facts.best={s:best.s,t:best.t,k:best.k}; c.facts.named=[seatId(best.s)]; c.facts.livePlace=bx.place; c.fk={_:{k:"L|best|"+best.s+"@"+best.k}}; }
      else if(v==="leadLap"){ if(!onTrack(lead)||lead.last==null) return null; t.leadLap=1; sl.lapTime=lapTimeV(lead.last); c.facts.lapOf={s:lead.s,t:lead.last,k:lead.lastK}; c.facts.named=[seatId(lead.s)]; c.facts.livePlace=1; c.fk={_:{k:"L|lap|"+lead.s+"@"+lead.lastK}}; }
      else if(v==="youLap"){ var me=rowOf(rows,hseat); if(!me||me.last==null) return null; t.youLap=1; t.you=1; sl.you=nameRec(seatId(hseat)).full; sl.lapTime=lapTimeV(me.last); c.human=true; c.facts.lapOf={s:hseat,t:me.last,k:me.lastK}; c.facts.named=[seatId(hseat)]; c.facts.livePlace=me.place; c.fk={_:{k:"L|lap|"+hseat+"@"+me.lastK}}; }
      else if(v==="quick"){ if(!quick) return null; var qx=rowOf(rows,quick.s); if(!qx) return null; t.quick=1; sl.quickLast=nameRec(seatId(quick.s)).last; sl.quickTime=lapTimeV(quick.t); c.facts.quick={s:quick.s,t:quick.t,k:quick.k}; c.facts.named=[seatId(quick.s)]; c.facts.livePlace=qx.place; if(isHumanSeat(quick.s)) c.human=true; c.fk={_:[{k:"L|quick|"+quick.k},{k:"L|lap|"+quick.s+"@"+quick.k}]}; }
      if(A.race&&A.race.lap>A.race.len/2) t.half2=1;
      c.story={kind:"leader",riders:lead?[lead.s]:[]};
      return c;
    };
  }

  /* ---- 6. crashes and what they cost: where he was when he went down, where he is now ---- */
  function topicCrash(rows,cl){
    var r=A.race, R=A.R, T=TMm(), rl=!!A.tk.relax, log=(r.crashLog||[]).filter(function(x){ return !(r.hurt&&r.hurt[x.s])&&x.at<=A.now-6000&&(x.calledLap!=null||A.now-x.at>15000)&&(x.n|0)<(REC&&(x.calledLap==null||x.kind==="out")?1:rl?3:2)&&A.now-(x.said||-1e9)>(rl?15000:25000)&&x.lap>=r.lap-6&&!(r.crashLog||[]).some(function(y){ return y.s===x.s&&y.lap>x.lap&&y.at<=A.now; }); });   /* a crash is told after its call (or once its call has gone by unsaid); a rider who went down again since: only his latest crash is the story */
    if(!log.length) return null;
    log.sort(function(a,b){ return (isHumanSeat(b.s)?1:0)-(isHumanSeat(a.s)?1:0)||a.from-b.from||b.lap-a.lap; });
    var x=log[0];
    return {k:"crash",ev:"talk_crash",sc:1+(x.from<=5?0.3:0),fp:0.35,ctx:crashTalkCtx(x),subj:[x.s],mark:function(){ x.n=(x.n|0)+1; x.said=A.now; }};
  }
  function crashPlace(x){
    var R=A.R, T=TMm(), hw=T.holdWindow(R,x.s,x.lap), at=hw?hw[0]:null;
    if(at==null) return x.from;
    try{ var tw=T.tower(R,Math.max(0,at-50)), rw=rowOf(tw,x.s); return rw?rw.place:x.from; }catch(e){ return x.from; }
  }
  /* the lap a crash is told by: the lap on screen when it was called; a crash the booth never called, the lap on screen when he went down (the
     leader's lap count, never the rider's own: a rider far back goes down a lap or two after the lap the counter shows; the review) */
  function crashLapTold(x){
    if(x.calledLap!=null) return x.calledLap;
    var R=A.R, T=TMm(), r=A.race; if(!T||!R||!R.tm) return x.lap;
    var hw=null; try{ hw=T.holdWindow(R,x.s,x.lap); }catch(e){ hw=null; } var c0=hw?hw[0]:null; if(c0==null||!isFinite(c0)) return x.lap;
    var k=0; while(k<R.tm.k){ var tl=T.leaderLine(R,k+1); if(tl==null||tl>c0) break; k++; }
    return Math.max(x.lap,Math.min(r.len,k+1));
  }
  function crashTalkCtx(x){
    return function(){ var called=REC&&!!x.heard;   /* number 28: "that crash" only when the listener heard of his */
      var cl=rclock(), rows=cl!=null?liveRows(cl):null; if(!rows) return null;
      var me=rowOf(rows,x.s); if(!me) return null;
      var c=talkBase("crash",cl,rows), sl=c.slots, t=c.tags, id=seatId(x.s), was=crashPlace(x), told=crashLapTold(x);
      riderSlots(sl,id); sl.crashLap=numV(told); sl.from=ordV(was); c.facts.crash2={s:x.s,lap:told,own:x.lap,called:x.calledLap!=null,kind:x.kind,was:was}; c.facts.named=[id];
      var out=!!(me.dnf&&me.dnf.why==="crash");
      if(out&&x.kind!=="out") return null;   /* he is out after a later crash: this one did not end his race */
      if(out){ t.out=1; c.facts.out=true; c.facts.livePlace=was; }
      else { if(!onTrack(me)||me.status==="down") return null; t.remount=1; sl.place=ordV(me.place); c.facts.lp=me.place; c.facts.livePlace=me.place;
        if(me.place>was){ if(!(REC&&A.race.lostT&&A.race.lostT[x.s])) t.lost=1; sl.lostN=cntV(me.place-was,"spot","spots"); } else t.back=1; }
      if(called) t.called=1;
      if(isHumanSeat(x.s)){ t.you=1; sl.you=nameRec(id).full; c.human=true; c.facts.you=id; }
      c.story={kind:"battle",riders:[x.s]};
      return c;
    };
  }

  /* ---- 7. the points as they run (a final that pays points race by race: the season's points + this round's finals so far + this race now) ---- */
  function pointsCase(rows){
    var r=A.race, Gs=A.G, rc=r.rc||roundCtx(), F=r.F; if(!r.isFinal||!F||F.pointsOn!=="race"||!F.table||!rc||!rc.cal||!rc.cal.title) return null;
    var mult=rc.cal.mult||1, T2=F.table, now={}, base={}, RG=Gs.round&&Gs.round.ri===rc.ri?Gs.round:null;
    /* the engine may have scored this round already (its last race ended; the picture still shows the last lap): the points before it */
    var done=(Gs.results||[]).filter(function(x){ return x.ri===rc.ri; })[0], dp=done&&done.pts||{};
    var L0=sstand(); if(L0.length<2) return null;
    L0.forEach(function(x){ base[x.id]=(x.pts||0)-(dp[x.id]||0); });
    var L=L0.slice().sort(function(a,b){ return base[b.id]-base[a.id]; }); if(!(base[L[0].id]>0)) return null;
    var fin=RG?RG.races.filter(function(x){ return x.st<0; }):(done?(done.races||[]).filter(function(x){ return /^final-/.test(x.key); }):[]);
    fin.forEach(function(x){ if(x.res&&x.key!==r.key) x.res.forEach(function(id,p){ base[id]=(base[id]||0)+(T2[p]||0)*mult; }); });
    var al=rows.filter(function(x){ return !!x; });
    for(var id in base) now[id]=base[id];
    al.forEach(function(x){ var rid=seatId(x.s); now[rid]=(now[rid]||base[rid]||0)+(T2[x.place-1]||0)*mult; });
    return {T:T2,mult:mult,base:base,now:now,red:L[0].id,second:L[1].id};
  }
  function topicPoints(rows,cl){
    var pc=pointsCase(rows); if(!pc) return null;
    var redRow=rowOf(rows,(A.rmap||[]).indexOf(pc.red)), vs=[], top=null, tn=-1, tie=false;
    for(var id in pc.now){ if(pc.now[id]>tn){ tn=pc.now[id]; top=id; tie=false; } else if(pc.now[id]===tn) tie=true; }
    /* each points fact again only when it changed or three minutes on (review fixes: no restated facts) */
    if(!tie&&top===pc.red&&redRow&&factFresh("PT|keeps|"+pc.red,180000)) vs.push({v:"keeps",w:1});
    if(!tie&&top!==pc.red&&(A.rmap||[]).indexOf(top)>=0&&factFresh("PT|new|"+top,180000)) vs.push({v:"newRed",w:2.5});
    if(redRow&&onTrack(redRow)&&factFresh("PT|red|"+pc.red,180000,redRow.place,1)) vs.push({v:"red",w:1});
    var sRow=rowOf(rows,(A.rmap||[]).indexOf(pc.second)); if(redRow&&sRow&&onTrack(sRow)&&sRow.place<redRow.place&&(pc.T[sRow.place-1]||0)>(pc.T[redRow.place-1]||0)&&factFresh("PT|gain|"+pc.second,180000,((pc.T[sRow.place-1]||0)-(pc.T[redRow.place-1]||0))*pc.mult,1)) vs.push({v:"gain",w:1.5});
    var hs=humanSeats().filter(function(s){ var x=rowOf(rows,s); return x&&onTrack(x)&&(pc.T[x.place-1]||0)>0&&factFresh("PT|you|"+s,180000,(pc.T[x.place-1]||0)*pc.mult,1); }); if(hs.length) vs.push({v:"you",w:1.5});
    var pk=pickVar("points",vs); if(!pk) return null;
    return {k:"points",ev:"talk_points",sc:pk.v==="newRed"?1.3:1,fp:0.35,ctx:pointsTalkCtx(pk.v,top,hs[0]),mark:function(){ useVar("points",pk.v); }};
  }
  function pointsTalkCtx(v,top,hseat){
    return function(){
      var cl=rclock(), rows=cl!=null?liveRows(cl):null; if(!rows) return null;
      var pc=pointsCase(rows); if(!pc) return null;
      var c=talkBase("points",cl,rows), sl=c.slots, t=c.tags, seatOfId=function(id){ return (A.rmap||[]).indexOf(id); }, redS=seatOfId(pc.red), redRow=rowOf(rows,redS);
      var nr=nameRec(pc.red); sl.red=nr.full; sl.redLast=nr.last; c.facts.v=v; c.facts.points={red:pc.red,second:pc.second};
      if(v==="keeps"){ var tn=-1, tp=null; for(var id in pc.now) if(pc.now[id]>tn){ tn=pc.now[id]; tp=id; } if(tp!==pc.red) return null; t.keeps=1; t.red=1; c.facts.named=[pc.red]; c.facts.points.now=pc.now[pc.red]; c.fk={_:{k:"PT|keeps|"+pc.red}}; }
      else if(v==="newRed"){ if(!top||seatOfId(top)<0) return null; var tn2=pc.now[top]; for(var id2 in pc.now) if(id2!==top&&pc.now[id2]>=tn2) return null; t.newRed=1; riderSlots(sl,top); c.facts.named=[top]; c.facts.points.top=top; c.facts.points.now=tn2; c.facts.livePlace=(rowOf(rows,seatOfId(top))||{}).place; c.fk={_:{k:"PT|new|"+top}}; }
      else if(v==="red"){ if(!onTrack(redRow)) return null; t.red=1; sl.place=ordV(redRow.place); c.facts.lp=redRow.place; c.facts.named=[pc.red]; c.facts.livePlace=redRow.place; c.fk={_:{k:"PT|red|"+pc.red,v:redRow.place}}; }
      else if(v==="gain"){ var sRow=rowOf(rows,seatOfId(pc.second)); if(!sRow||!redRow) return null; var g=((pc.T[sRow.place-1]||0)-(pc.T[redRow.place-1]||0))*pc.mult; if(!(g>0)) return null;
        t.gain=1; var ns=nameRec(pc.second); sl.secondLast=ns.last; sl.place=ordV(sRow.place); sl.gainN=cntV(g,"point","points"); c.facts.gain=g; c.facts.lp=sRow.place; c.facts.named=[pc.second,pc.red]; c.facts.livePlace=Math.min(sRow.place,redRow.place); c.fk={_:{k:"PT|gain|"+pc.second,v:g}}; }
      else if(v==="you"){ var me=rowOf(rows,hseat); if(!me) return null; var pts=(pc.T[me.place-1]||0)*pc.mult; if(!(pts>0)) return null; t.you=1; sl.you=nameRec(seatId(hseat)).full; sl.ptsN=cntV(pts,"point","points"); c.facts.youPts=pts; c.facts.lp=me.place; c.human=true; c.facts.named=[seatId(hseat)]; c.facts.livePlace=me.place; c.fk={_:{k:"PT|you|"+hseat,v:pts}}; }
      if(c.facts.named.some(function(id){ var R=rider(id); return R&&R.kind==="human"; })) c.human=true;
      return c;
    };
  }

  /* ---- 8. the race's numbers: wars, lead changes at the line, riders down, laps and wars won, the holeshot rider ---- */
  function topicStats(rows,cl){
    var r=A.race, vs=[], b=r.lap|0;
    /* each number again only when it has grown (three more wars, a crash more ...) or five minutes on (review fixes: no restated facts) */
    if((r.wars|0)>=3&&factFresh("S|wars",300000,r.wars|0,3)) vs.push({v:"wars"});
    var KL=rows[0]?lapsBy(rows[0].s,cl):0, ch=0; for(var k=2;k<=KL;k++){ var l1=lineLeader(k), l0=lineLeader(k-1); if(l1>=0&&l0>=0&&l1!==l0) ch++; }
    if(REC) ch=Math.max(ch,r.changes|0);   /* (recorded mode: every pass for the lead counts, as the listener has heard them called; the count at the line said "two" after six) */
    if(ch>=(REC?3:2)&&!(REC&&!(r.tlAt&&A.now-r.tlAt<100000))&&factFresh("S|changes",300000,ch,1)) vs.push({v:"changes"});   /* (number 28: "what a fight" six minutes after the last change for the lead is no news) */
    var down=(r.crashLog||[]).filter(function(x){ return x.at<=A.now; }), who={}; down.forEach(function(x){ who[x.s]=1; }); var nd=Object.keys(who).length;
    if(nd>=2&&factFresh("S|crashes",300000,nd,1)) vs.push({v:"crashes"}); else if(nd===1&&b>=4&&factFresh("S|crash1|"+down[0].s,600000)) vs.push({v:"crash1"}); else if(nd===0&&b>=4&&b>=r.len/4&&factFresh("S|nocrash",300000)) vs.push({v:"nocrash"});
    var lw=r.lapWins||{}, ls=-1, ln=0; for(var s in lw) if(lw[s]>ln){ ln=lw[s]; ls=+s; } if(ln>=3&&factFresh("S|lapsWon|"+ls,300000,ln,3)) vs.push({v:"lapsWon"});
    var ww=r.warsWon||{}, ws=-1, wn=0; for(var s2 in ww) if(ww[s2]>wn){ wn=ww[s2]; ws=+s2; } if(wn>=2&&factFresh("W|"+ws,300000,wn,3)) vs.push({v:"warsWon"});
    if(r.hs>=0&&b>=3){ var hx=rowOf(rows,r.hs); if(hx&&onTrack(hx)&&factFresh("S|hs|"+r.hs,300000,hx.place,1)) vs.push({v:hx.place===1?"hslead":"hsnow"}); }
    var pk=pickVar("stats",vs); if(!pk) return null;
    return {k:"stats",ev:"talk_stats",sc:1,fp:0.3,ctx:statsTalkCtx(pk.v,ch,nd,down,ls,ln,ws,wn),mark:function(){ useVar("stats",pk.v); }};
  }
  function statsTalkCtx(v,ch,nd,down,ls,ln,ws,wn){
    return function(){
      var r=A.race, cl=rclock(), rows=cl!=null?liveRows(cl):null; if(!rows) return null;
      var c=talkBase("stats",cl,rows), sl=c.slots, t=c.tags; c.facts.v=v; t[v]=1;
      if(v==="wars"){ sl.warsN=cntV(r.wars,"war","wars"); c.facts.wars=r.wars; c.fk={_:{k:"S|wars",v:r.wars|0}}; }
      else if(v==="changes"){ sl.changesN=cntV(ch,"lead change","lead changes"); c.facts.changes=ch; c.fk={_:{k:"S|changes",v:ch}}; }
      else if(v==="crashes"){ sl.crashedN=cntV(nd,"rider","riders"); c.facts.crashed=nd; c.fk={_:{k:"S|crashes",v:nd}}; }
      else if(v==="crash1"){ riderSlots(sl,seatId(down[0].s)); c.facts.crashed=1; c.facts.named=[seatId(down[0].s)]; if(isHumanSeat(down[0].s)) c.human=true; c.fk={_:{k:"S|crash1|"+down[0].s}}; }
      else if(v==="nocrash"){ c.facts.crashed=0; c.fk={_:{k:"S|nocrash"}}; }
      else if(v==="lapsWon"){ riderSlots(sl,seatId(ls)); sl.wonN=cntV(ln,"lap","laps"); c.facts.lapsWon={s:ls,n:ln}; c.facts.named=[seatId(ls)]; if(isHumanSeat(ls)) c.human=true; c.fk={_:{k:"S|lapsWon|"+ls,v:ln}}; }
      else if(v==="warsWon"){ riderSlots(sl,seatId(ws)); sl.warsWonN=cntV(wn,"war","wars"); c.facts.warsWon={s:ws,n:wn}; c.facts.named=[seatId(ws)]; if(isHumanSeat(ws)) c.human=true; c.fk={_:{k:"W|"+ws,v:wn}}; }
      else if(v==="hslead"||v==="hsnow"){ var hx=rowOf(rows,r.hs); if(!hx||!onTrack(hx)||(v==="hslead")!==(hx.place===1)) return null; riderSlots(sl,seatId(r.hs)); sl.place=ordV(hx.place); c.facts.hs=r.hs; c.facts.lp=hx.place; c.facts.named=[seatId(r.hs)]; c.facts.livePlace=hx.place; if(isHumanSeat(r.hs)) c.human=true; c.fk={_:{k:"S|hs|"+r.hs,v:hx.place}}; }
      if(sl.you) c.human=true;
      return c;
    };
  }

  /* ---- 9. the riders' season so far (THIS season, as raced here: the game's own results) ---- */
  function talkRiders(rows){
    var out=[], seen={}; function add(s){ if(s==null||s<0||seen[s]) return; var x=rowOf(rows,s); if(!x||!onTrack(x)) return; seen[s]=1; out.push(s); }
    var st=A.story; if(st&&st.riders) st.riders.forEach(add);
    rows.slice(0,10).forEach(function(x){ add(x.s); });
    return out;
  }
  function seasonFacts(id){
    var Gs=A.G, res=resNow(); if(!res.length) return null;
    var sp=splaceNow(id), L=standNow(), f={wins:0,lastWin:false,lastPlace:0,lastCity:null,pts:sp?sp.pts:0,place:sp?sp.place:0,pod:sp?sp.pod:0,hs:sp?sp.hs:0,rounds:res.length};
    res.forEach(function(x){ if(x.winner===id) f.wins++; });
    var lr=res[res.length-1]; f.lastCity=lr.city||lr.venue||null; var lp=lr.cls?lr.cls.indexOf(id):-1; f.lastPlace=lp>=0?lp+1:0; f.lastWin=lr.winner===id;
    var hsMax=0, hsTie=false; L.forEach(function(x){ if(x.id===id) return; if(x.hs>hsMax){ hsMax=x.hs; } }); f.hsMost=f.hs>=3&&f.hs>hsMax;
    return f;
  }
  /* a FACT (a rider's wins, his last result, a title...) is told once in a race, in whatever words: never the same fact twice over (and not again
     inside 30 minutes in the next race of the round) */
  function factUsed(key){ var m=A.tk.facts||(A.tk.facts={}), x=m[key]; if(!x) return false; if(A.tk.relax) return A.now-x.at<600000;   /* the last resort before a silence: a fact told 10 minutes ago may be told again */
    return !!((A.race&&x.race===A.race.key)||A.now-x.at<1800000); }
  function factSay(key){ (A.tk.facts||(A.tk.facts={}))[key]={race:A.race?A.race.key:null,at:A.now}; }
  function seasonVars(f){
    var vs=[];
    if(f.wins>=1) vs.push({v:"wins",w:f.wins>=3?2:1.5});
    if(f.lastCity&&placeV(f.lastCity)&&(f.lastWin||(f.lastPlace>=2&&f.lastPlace<=10))) vs.push({v:"last",w:f.lastWin?2:1});
    if(f.pts>0&&f.place>=1&&f.place<=10) vs.push({v:"pts",w:f.place===1?2:1});
    if(f.pod>=2) vs.push({v:"pod",w:1});
    if(f.hsMost) vs.push({v:"hs",w:1});
    if(f.wins===0&&f.rounds>=3&&f.pts>0&&f.place<=8) vs.push({v:"nowin",w:1});
    return vs;
  }
  /* mxann4: the season so far is memory now: only about a rider in focus (not the top ten on track), mid race only, through the same ledger and
     budget as the memory topic (its facts are claims: a fact once a round) */
  function seasonClaims(id,v,f){
    var R=memRi(), c=[];
    if(v==="wins") c.push({k:"wins|"+id+"|"+R,v:f.wins});
    else if(v==="last"){ if(f.lastWin) c.push({k:"win|"+(R-1),v:id}); else c.push({k:"place|"+(R-1)+"|"+id,v:f.lastPlace}); c.push({k:"city|"+(R-1),v:f.lastCity},{k:"lastround|"+R,v:R-1}); }
    else if(v==="pts"){ if(f.place===1) c.push({k:"red|"+(R-1),v:id}); else c.push({k:"ptsplace|"+id+"|"+(R-1),v:f.place}); }
    else if(v==="pod") c.push({k:"pods|"+id+"|"+R,v:f.pod});
    else if(v==="hs") c.push({k:"hs|"+id+"|"+R,v:f.hs});
    else if(v==="nowin") c.push({k:"wins|"+id+"|"+R,v:0});
    return c;
  }
  function topicSeason(rows,cl){
    var mem=memOn(); if(mem&&!memGate()) return null;
    var rl=!!A.tk.relax, R=memRi(), focus=mem?memFocus():null, cand=(mem?focus.filter(function(s){ var x=rowOf(rows,s); return x&&onTrack(x); }):talkRiders(rows)).filter(function(s){ var id=seatId(s); return A.now-(A.tk.rider[id]||-1e9)>(rl?10000:20000)&&A.now-(A.tk.season&&A.tk.season[id]||-1e9)>(rl?60000:150000)&&(!mem||riderRoom(id,R,true))&&(!isHumanId(id)||pnFree(id)); });   /* mxann4: a person whose name was just said: the others first */
    for(var i=0;i<cand.length;i++){ var s=cand[i], id=seatId(s), f=seasonFacts(id); if(!f) return null;
      var vs=seasonVars(f).filter(function(x){ if(factUsed(id+"|s|"+x.v)) return false; if(!mem) return true; return !MEM().anySaid({claims:seasonClaims(id,x.v,f)},memL().claims[R]||{}); }); if(!vs.length) continue;
      vs.sort(function(a,b){ return b.w-a.w; }); var pk=vs[Math.floor(rnd()*Math.min(2,vs.length))];
      return {k:"season",ev:"talk_season",sc:1,fp:0,ctx:seasonTalkCtx(s,pk.v),subj:[s],mark:function(){ (A.tk.season=A.tk.season||{})[id]=A.now; A.tk.rider[id]=A.now; factSay(id+"|s|"+pk.v); if(mem){ var r=A.race; if(r){ memRace(r); } } }}; }
    return null;
  }
  function seasonTalkCtx(s,v){
    return function(){
      var cl=rclock(), rows=cl!=null?liveRows(cl):null; if(!rows) return null;
      var id=seatId(s), f=seasonFacts(id); if(!f) return null;
      var c=talkBase("season",cl,rows), sl=c.slots, t=c.tags, hum=isHumanSeat(s), me=rowOf(rows,s);
      riderSlots(sl,id); if(hum){ t.you=1; sl.you=nameRec(id).full; c.human=true; c.facts.you=id; }
      c.facts.season={id:id,wins:f.wins,lastWin:f.lastWin,lastPlace:f.lastPlace,lastCity:f.lastCity,place:f.place,pts:f.pts,pod:f.pod,hs:f.hs}; c.facts.named=[id]; if(me) c.facts.livePlace=me.place;
      if(v==="wins"){ if(f.wins<1) return null; t.wins=1; sl.winsN=cntV(f.wins,"win","wins"); if(f.wins>=3) t.winsMany=1; }
      else if(v==="last"){ var lc=f.lastCity?placeV(f.lastCity):null; if(!lc) return null; sl.lastCity=lc; if(f.lastWin) t.lastwin=1; else if(f.lastPlace>=2&&f.lastPlace<=10){ t.lastRound=1; sl.lastPlace=ordV(f.lastPlace); } else return null; }
      else if(v==="pts"){ if(!(f.pts>0)) return null; if(f.place===1) t.ptsLead=1; else if(f.place>=2&&f.place<=10){ t.ptsPos=1; sl.ptsPlace=ordV(f.place); } else return null; }
      else if(v==="pod"){ if(f.pod<2) return null; t.pod=1; sl.podN=cntV(f.pod,"podium","podiums"); }
      else if(v==="hs"){ if(!f.hsMost) return null; t.hs=1; t.hsMost=1; sl.hsN=cntV(f.hs,"holeshot","holeshots"); }
      else if(v==="nowin"){ if(f.wins!==0) return null; t.nowin=1; }
      else return null;
      c.facts.fact=v;
      if(memOn()) c.facts.mem=seasonClaims(id,v,f);   /* mxann4: its facts are claims (the ledger, the checker) */
      c.story={kind:"battle",riders:[s]};
      return c;
    };
  }

  /* ---- 10. history (EARLIER seasons only: data/history.js read as of this round's date) ---- */
  function hbook(){
    var H=HIST(), Gs=A.G, rc=(A.race&&A.race.rc)||roundCtx(); if(!H||!Gs||!rc||!rc.cal) return null;
    if(Gs.tier) return null;   /* class2: the history book is the premier class's; a smaller-class season never reads it (a premier champion "won here" would be said about the wrong class) */
    var date=String(rc.cal.date||""), key=Gs.sid+"|"+date; if(A.hb&&A.hb.key===key) return A.hb;
    var ok={}, S=H.s;
    H.seasons.forEach(function(x,i){ if(date&&x[4]&&x[4]<date&&x[0]!==Gs.sid&&x[2]<=Gs.year) ok[i]=1; });
    var hb={key:key,date:date,H:H,ok:ok,people:{},city:normName(String(rc.cal.city||"").replace(/\s*,.*$/,""))};
    H.rs.forEach(function(r){ if(!ok[r[1]]) return; var p=hb.people[r[0]]||(hb.people[r[0]]={rs:[],titles:[]}); p.rs.push({i:r[1],pos:r[2],w:r[3]}); });
    H.seasons.forEach(function(x,i){ if(!ok[i]) return; var p=hb.people[x[5]]||(hb.people[x[5]]={rs:[],titles:[]}); p.titles.push(i); });
    hb.rounds=H.rounds.filter(function(rr){ return ok[rr[0]]&&rr[2]<date; });
    hb.series=[]; H.seasons.forEach(function(x,i){ if(ok[i]&&x[1]===Gs.series) hb.series.push(i); });
    hb.series.sort(function(a,b){ return H.seasons[a][4]<H.seasons[b][4]?-1:1; });
    A.hb=hb; return hb;
  }
  function hsx(i){ var x=A.hb.H.seasons[i]; return {i:i,id:x[0],series:x[1],year:x[2],last:x[4],champ:x[5],label:x[7]}; }
  function hname(pi){ var H=HIST(); return H.s[H.p[pi]]; }
  function personOf(id){ var H=HIST(), R=rider(id); if(!H||!R||R.kind==="human") return null; var k=normName(R.name), a=H.amb&&H.amb[k]; if(a) return a[A.G.sid]!=null?a[A.G.sid]:null; var p=H.names[k]; return p!=null?p:null; }
  function riderHist(pi){
    var hb=hbook(); if(!hb||pi==null) return null; var p=hb.people[pi]; if(!p) return null;
    var Gs=A.G, ser=Gs.series, out={titles:[],titlesSer:0,defending:false,lastYear:null,bestPos:null,lastWins:null,careerWins:0,wonHere:null};
    p.titles.forEach(function(i){ var x=hsx(i); out.titles.push(x); if(x.series===ser) out.titlesSer++; });
    out.titles.sort(function(a,b){ return a.last<b.last?-1:1; });
    var lastSer=hb.series.length?hsx(hb.series[hb.series.length-1]):null; if(lastSer&&lastSer.champ===pi) out.defending=lastSer;
    p.rs.forEach(function(r){ var x=hsx(r.i); if(x.series!==ser) return; out.careerWins+=r.w;
      if(x.year===Gs.year-1&&r.pos>=1&&r.pos<=10) out.lastYear={x:x,pos:r.pos};
      if(r.pos>=2&&r.pos<=3&&x.year!==Gs.year-1&&(!out.bestPos||r.pos<out.bestPos.pos||(r.pos===out.bestPos.pos&&x.year>out.bestPos.x.year))) out.bestPos={x:x,pos:r.pos};
      if(r.w>0&&(!out.lastWins||x.last>out.lastWins.x.last)) out.lastWins={x:x,w:r.w}; });
    hb.rounds.forEach(function(rr){ var x=hsx(rr[0]); if(x.series!==ser||rr[4]!==pi||normName(hb.H.s[rr[3]])!==hb.city) return; if(!out.wonHere||rr[2]>out.wonHere.date) out.wonHere={x:x,date:rr[2]}; });
    return out;
  }
  function topicRider(rows,cl){
    if(!hbook()) return null;
    var cand=talkRiders(rows).filter(function(s){ var id=seatId(s); return A.now-(A.tk.rider[id]||-1e9)>15000; });
    for(var i=0;i<cand.length;i++){
      var s=cand[i], id=seatId(s), pi=personOf(id), h=pi!=null?riderHist(pi):null; if(!h) continue;
      var vs=[], lt=h.titles.length?h.titles[h.titles.length-1]:null, add=function(v,w,key){ key="P"+pi+"|"+key; if(!factUsed(key)) vs.push({v:v,w:w,key:key}); };   /* keyed by the person: the venue and the series talk share them */
      if(lt) add("champ",2,"t"+lt.i); if(h.titlesSer>=2) add("titles",2,"n"+h.titlesSer); if(h.defending) add("defending",3,"t"+h.defending.i);
      if(h.lastYear) add("lastyear",1.5,(h.lastYear.pos===1?"t":"p")+h.lastYear.x.i); if(h.bestPos) add("pos",1,"p"+h.bestPos.x.i); if(h.lastWins) add("hwins",1.2,"w"+h.lastWins.x.i);
      if(h.careerWins>=3) add("cwins",1.2,"c"); if(h.wonHere) add("wonhere",2,"h"+h.wonHere.date);
      if(!vs.length) continue;
      vs.sort(function(a,b){ return (b.w||1)-(a.w||1); }); var pk=vs[Math.floor(rnd()*Math.min(2,vs.length))];
      return {k:"rider",ev:"talk_history",sc:1,fp:0,ctx:riderTalkCtx(s,pi,pk.v),subj:[s],mark:function(){ factSay(pk.key); A.tk.rider[id]=A.now; }};
    }
    return null;
  }
  function riderTalkCtx(s,pi,v){
    return function(){
      var cl=rclock(), rows=cl!=null?liveRows(cl):null; if(!rows) return null;
      var id=seatId(s), h=riderHist(pi), me=rowOf(rows,s); if(!h||!me) return null;
      var c=talkBase("history",cl,rows), sl=c.slots, t=c.tags, refs=[];
      riderSlots(sl,id); sl.place=ordV(me.place); c.facts.lp=me.place; c.facts.named=[id]; c.facts.livePlace=me.place; c.facts.v=v; c.facts.person=pi;
      function yr(x){ refs.push({sid:x.id,year:x.year,last:x.last}); return V(String(x.year),yearWords(x.year)); }
      if(v==="champ"){ var tl=h.titles[h.titles.length-1]; t.champ=1; if(REC&&!h.defending) t.former=1;   /* (the reigning champion is not "a former champion") */
        sl.hyear=yr(tl); sl.hseries=V(tl.label); }
      else if(v==="titles"){ t.titles=1; sl.titlesN=cntV(h.titlesSer,"title","titles"); sl.titlesT=V(TIMESW[h.titlesSer]||words(h.titlesSer)+"-time"); h.titles.forEach(function(x){ if(x.series===A.G.series) yr(x); }); c.facts.titles=h.titlesSer; }
      else if(v==="defending"){ t.defending=1; yr(h.defending); }
      else if(v==="lastyear"){ t.lastyear=1; sl.hpos=ordV(h.lastYear.pos); yr(h.lastYear.x); c.facts.hpos=h.lastYear.pos; }
      else if(v==="pos"){ t.pos=1; sl.hpos=ordV(h.bestPos.pos); sl.hyear=yr(h.bestPos.x); c.facts.hpos=h.bestPos.pos; }
      else if(v==="hwins"){ t[h.lastWins.x.year===A.G.year-1?"hwinsLast":"hwins"]=1; sl.hwinsN=cntV(h.lastWins.w,"win","wins"); sl.hyear=yr(h.lastWins.x); c.facts.hwins=h.lastWins.w; }
      else if(v==="cwins"){ t.cwins=1; sl.cwinsN=cntV(h.careerWins,"win","wins"); c.facts.cwins=h.careerWins; refs.push({sid:"all-before",year:A.G.year-1,last:A.hb.date}); }
      else if(v==="wonhere"){ t.wonhere=1; sl.hyear=yr(h.wonHere.x); var cv=placeV((A.race&&A.race.rc&&A.race.rc.cal&&A.race.rc.cal.city)||""); if(cv) sl.city=cv; c.facts.wonHere=h.wonHere.date; }
      c.facts.hist=refs;
      c.story={kind:"battle",riders:[s]};
      return c;
    };
  }
  /* the venue: this series in this city before (earlier seasons), and earlier this season (the game's own results). A city the series has already
     raced THIS season (Anaheim 2 and 3, the double-headers of the 1970s and 80s): the last visit is that round, the count of visits and the most
     wins here include it (the review: never "the last time this series came to Anaheim, back in 2025" at the season's second Anaheim) */
  function venueFacts(){
    var hb=hbook(), Gs=A.G; if(!hb) return null;
    var ser=Gs.series, here=hb.rounds.filter(function(rr){ var x=hsx(rr[0]); return x.series===ser&&normName(hb.H.s[rr[3]])===hb.city; });
    here.sort(function(a,b){ return a[2]<b[2]?-1:1; });
    var f={n:here.length,first:here[0]||null,last:here[here.length-1]||null,most:null,earlier:null,earlierN:0,total:here.length};
    var rc=(A.race&&A.race.rc)||roundCtx(), earl=[]; (Gs.results||[]).forEach(function(x){ if(rc&&x.ri<rc.ri&&normName(String(x.city||"").replace(/\s*,.*$/,""))===hb.city) earl.push(x); });
    var earlT=earl.filter(function(x){ return x.title&&x.winner; });   /* the count and the most wins: championship rounds, as the history book counts them */
    if(earl.length){ f.earlier=earl[earl.length-1]; f.earlierN=earlT.length; f.total=here.length+earlT.length; }
    var cnt={}; here.forEach(function(rr){ cnt["p"+rr[4]]=(cnt["p"+rr[4]]||0)+1; });
    earlT.forEach(function(x){ var pi=personOf(x.winner), k2=pi!=null?"p"+pi:"r"+x.winner; cnt[k2]=(cnt[k2]||0)+1; });   /* this season's winners here count too (a person of the book, or a rider the book does not know) */
    var mx=0, mk=null, tie=false; for(var k in cnt){ if(cnt[k]>mx){ mx=cnt[k]; mk=k; tie=false; } else if(cnt[k]===mx) tie=true; }
    if(mx>=2&&!tie&&mk.charAt(0)==="p") f.most={pi:+mk.slice(1),n:mx};
    return f;
  }
  function topicVenue(rows,cl){
    var f=venueFacts(); if(!f) return null; var vs=[], rl=!!A.tk.relax;
    var lastKey=f.last?"P"+f.last[4]+"|h"+f.last[2]:null;
    if(f.last&&f.n>=1&&!f.earlier&&!factUsed(lastKey)) vs.push({v:"lastHere"}); if(f.total>=2) vs.push({v:"countHere"}); if(f.n>=2&&f.first) vs.push({v:"firstHere"}); if(f.most) vs.push({v:"mostHere"});
    /* mxann4: "won here earlier this season" is a memory line: like every memory line in a race, only in the middle laps and under their spacing */
    if(f.total===0) vs.push({v:"newHere"}); if(f.earlier&&(!memOn()||(memGate()&&memFocus().indexOf((A.rmap||[]).indexOf(f.earlier.winner))>=0))) vs.push({v:"earlierHere",w:2});   /* and about a rider in focus */
    vs=vs.filter(function(x){ return A.now-((A.tk.vv||{})[x.v]||-1e9)>(rl?300000:900000); });
    var pk=pickVar("venue",vs); if(!pk) return null;
    return {k:"venue",ev:"talk_venue",sc:1,fp:0,ctx:venueTalkCtx(pk.v),mark:function(){ useVar("venue",pk.v); (A.tk.vv=A.tk.vv||{})[pk.v]=A.now; if(pk.v==="lastHere") factSay(lastKey); if(pk.v==="earlierHere"&&memOn()){ var r=A.race; if(r){ memRace(r); } } }};
  }
  function venueTalkCtx(v){
    return function(){
      var cl=rclock(), rows=cl!=null?liveRows(cl):null, f=venueFacts(); if(!f) return null;
      var c=talkBase("venue",cl,rows), sl=c.slots, t=c.tags, refs=[], H=HIST(); c.facts.v=v; t[v]=1;
      function yr(rr){ var x=hsx(rr[0]); refs.push({sid:x.id,year:x.year,last:x.last,date:rr[2]}); return V(String(x.year),yearWords(x.year)); }
      if(v==="lastHere"){ if(f.earlier||!f.last) return null; sl.hyear=yr(f.last); sl.hwinner=nameV(hname(f.last[4])); }
      else if(v==="newHere"){ if(f.total>0||f.last||f.earlier) return null; }   /* (2026-12-28: "the first time the series has come here" only when this place has no round in the book and none earlier this season: it was said right after "Webb won the last time we were here") */
      else if(v==="countHere"){ if(f.total<1) return null; sl.countN=cntV(f.total,"round","rounds"); refs.push({sid:"all-before",year:A.G.year-1,last:A.hb.date}); c.facts.count=f.total; c.facts.countThis=f.earlierN; }
      else if(v==="firstHere"){ if(!f.first) return null; sl.hfirst=yr(f.first); }
      else if(v==="mostHere"){ if(!f.most) return null; sl.hwinner=nameV(hname(f.most.pi)); sl.winsHereN=cntV(f.most.n,"time","times"); refs.push({sid:"all-before",year:A.G.year-1,last:A.hb.date}); c.facts.most=f.most; }
      else if(v==="earlierHere"){ if(!f.earlier||!f.earlier.winner) return null; sl.hwinner=nameRec(f.earlier.winner).full; c.facts.earlier=f.earlier.ri; if(rider(f.earlier.winner)&&rider(f.earlier.winner).kind==="human") c.human=true;
        if(memOn()){ var ecl=[{k:"win|"+f.earlier.ri,v:f.earlier.winner},{k:"city|"+f.earlier.ri,v:f.earlier.city}]; if(MEM().anySaid({claims:ecl},memL().claims[memRi()]||{})) return null; c.facts.mem=ecl; } }   /* mxann4: a memory line, under the ledger */
      c.facts.hist=refs;
      return c;
    };
  }
  /* the series: how long it has run, its first champion, last year's champion, the most titles so far (earlier seasons only) */
  function seriesFacts(){
    var hb=hbook(); if(!hb) return null; var L=hb.series.map(hsx), f={n:L.length,first:L[0]||null,last:L[L.length-1]||null,most:null};
    var cnt={}; L.forEach(function(x){ cnt[x.champ]=(cnt[x.champ]||0)+1; }); var mx=0, mi=null, tie=false; for(var k in cnt){ if(cnt[k]>mx){ mx=cnt[k]; mi=+k; tie=false; } else if(cnt[k]===mx) tie=true; } if(mx>=2&&!tie) f.most={pi:mi,n:mx};
    return f;
  }
  function topicSeries(rows,cl){
    var f=seriesFacts(); if(!f) return null; var vs=[];
    if(f.n>=1) vs.push({v:"nth"}); if(f.n===0) vs.push({v:"firstSeason"}); if(f.first&&f.n>=2) vs.push({v:"firstChamp"});
    var defKey=f.last?"P"+f.last.champ+"|t"+f.last.i:null;
    if(f.last&&!factUsed(defKey)){ vs.push({v:"defending"}); var dp=f.last.champ, id=null; (A.rmap||[]).forEach(function(rid){ if(personOf(rid)===dp) id=rid; }); if(id) vs.push({v:"defendingIn",w:2}); }
    if(f.most) vs.push({v:"mostTitles"});
    vs=vs.filter(function(x){ return A.now-((A.tk.sv||{})[x.v]||-1e9)>1200000; });
    var pk=pickVar("series",vs); if(!pk) return null;
    return {k:"series",ev:"talk_series",sc:1,fp:0,ctx:seriesTalkCtx(pk.v),mark:function(){ useVar("series",pk.v); (A.tk.sv=A.tk.sv||{})[pk.v]=A.now; if(pk.v==="defending"||pk.v==="defendingIn") factSay(defKey); }};
  }
  function seriesTalkCtx(v){
    return function(){
      var cl=rclock(), rows=cl!=null?liveRows(cl):null, f=seriesFacts(); if(!f) return null;
      var c=talkBase("series",cl,rows), sl=c.slots, t=c.tags, refs=[]; c.facts.v=v; t[v]=1;
      function yr(x){ refs.push({sid:x.id,year:x.year,last:x.last}); return V(String(x.year),yearWords(x.year)); }
      if(v==="nth"){ sl.hfirst=yr(f.first); sl.nthN=numV(f.n+1); c.facts.nth=f.n+1; }
      else if(v==="firstChamp"){ sl.hfirst=yr(f.first); sl.hchamp=nameV(hname(f.first.champ)); }
      else if(v==="defending"){ sl.hyear=yr(f.last); sl.hchamp=nameV(hname(f.last.champ)); }
      else if(v==="defendingIn"){ var id=null; (A.rmap||[]).forEach(function(rid){ if(personOf(rid)===f.last.champ) id=rid; }); var me=id&&rows?rowOf(rows,(A.rmap||[]).indexOf(id)):null; if(!me) return null; sl.hyear=yr(f.last); sl.hchamp=nameRec(id).full; sl.place=ordV(me.place); c.facts.lp=me.place; c.facts.named=[id]; c.facts.livePlace=me.place; }
      else if(v==="mostTitles"){ sl.hchamp=nameV(hname(f.most.pi)); sl.titlesN=cntV(f.most.n,"title","titles"); refs.push({sid:"all-before",year:A.G.year-1,last:A.hb.date}); c.facts.most=f.most; }
      c.facts.hist=refs;
      return c;
    };
  }

  /* ---- 11. the opening lap ---- */
  function topicOpen(rows,cl){
    var r=A.race; if((r.lap|0)>1||!rows[0]||lapsBy(rows[0].s,cl)>0) return null;
    var before1=function(){ return !r.hsCalled&&!(REC&&A.now>(r.t1At||(r.gateAt||0)+9000)+1500); }, pre1=before1();   /* before the holeshot call: the drag race into turn one (short calls that fit before it); number 28: and never after the leader has been through it, when that call did not come */
    return {k:"open",ev:"talk_open",sc:pre1?3:1,fp:pre1?0:0.2,ctx:function(){
      var cl2=rclock(), rows2=cl2!=null?liveRows(cl2):null; if(!rows2) return null;
      var c=talkBase("open",cl2,rows2), sl=c.slots, t=c.tags;
      if(before1()){ t.turn1=1; if(REC) t[A.now-(r.gateAt||0)<((r.t1At||(r.gateAt||0)+9000)-(r.gateAt||0))*0.6?"run":"near"]=1; return c; } t.after1=1;   /* (run = still on the straight, near = the turn is there) */
      if(REC&&A.now<(r.t1At||(r.gateAt||0)+9000)+25000) t.soon=1;
      if(r.hs>=0&&A.now>=(r.gateAt||0)+6000){ t.hs=1; sl.hsLast=nameRec(seatId(r.hs)).last; c.facts.hs=r.hs; if(rows2[0]&&rows2[0].s===r.hs){ t.hslead=1; c.facts.livePlace=1; } if(isHumanSeat(r.hs)) c.human=true; }
      var hs2=humanSeats(); if(hs2.length){ t.you=1; sl.you=nameRec(seatId(hs2[0])).full; c.human=true; }
      var red=redPre(), rs=red&&A.rmap?A.rmap.indexOf(red):-1; if(rs>=0&&!isHumanSeat(rs)&&!(REC&&rows2[0]&&rows2[0].s===rs)){ t.red=1; sl.redLast=nameRec(red).last; }
      return c; }};
  }

  /* ---- 12. colour (the analyst's eye, the bikes, the crowd, the race's records) and the pack (mid-pack fights, teammates, a privateer, a
     runaway leader): the old fillers, now one topic each. In the closing laps colour is only a fallback (talkCands) ---- */
  function topicColour(rows,cl){
    var r=A.race, rl=!!A.tk.relax; if(r.lap<=1&&lapLen(1)<40000) return null;
    var vs=[]; if(r.colorLap!==r.lap||rl){ vs.push({v:"color_technique",w:curSection()?3:1}); vs.push({v:"color_bike",w:0.8}); }
    vs.push({v:"idle_filler",w:1.2}); if(!(r.recN|0)) vs.push({v:"records",w:0.8});
    var tot=vs.reduce(function(s,a){ return s+a.w; },0), x=rnd()*tot, k=0; for(;k<vs.length-1;k++){ x-=vs[k].w; if(x<=0) break; }
    var ev=vs[k].v, ctxf=fillerCtx(ev); if(!ctxf) return null;
    return {k:"colour",ev:ev,sc:r.lap===1?1.8:1,fp:0,ctx:ctxf,mark:function(){ if(ev==="color_technique"||ev==="color_bike") r.colorLap=r.lap; if(ev==="records") r.recN=1; }};
  }
  function topicPack(rows,cl){
    var r=A.race, rl=!!A.tk.relax; if(r.lap<=1&&lapLen(1)<40000) return null; if(!r.cur) return null;
    var vs=[]; if(r.lap-r.lastMid>=(rl?1:3)) vs.push({v:"midpack_battle",w:1.4},{v:"teammates",w:1},{v:"privateer",w:1}); if(r.lap-r.lastRun>=(rl?2:4)) vs.push({v:"runaway",w:1.5});
    if(!vs.length) return null;
    var tot=vs.reduce(function(s,a){ return s+a.w; },0), x=rnd()*tot, k=0; for(;k<vs.length-1;k++){ x-=vs[k].w; if(x<=0) break; }
    var ev=vs[k].v;
    return {k:"pack",ev:ev,sc:r.lap===1?1.5:1,fp:0,ctx:fillerCtx(ev),mark:function(){ if(ev==="runaway") r.lastRun=r.lap; else r.lastMid=r.lap; }};
  }

  /* ---- 13. the race so far (the review: a clear leader, and the person winning by a margin, left the race topics with nothing new and the booth
     went quiet before the flag): the laps the leader has led and since when, where he was after the opening lap, what a win here would mean in
     the season, the riders he has lapped, the fight for second behind him; the person's own race (his best place, the laps he led, the wars he
     won, his best lap); and in the closing laps of a clear race, bringing it home. Each fact once a race, or again when its number changes ---- */
  function lineLapsLed(s,KL){ var led=0, run=0; for(var k=1;k<=KL;k++){ if(lineLeader(k)===s){ led++; run++; } else run=0; } return {led:led,run:run}; }
  function bestLinePlace(s,K){   /* his best place at the line (the timing screen's order as he crossed it), laps 1..K */
    var best=0, n=A.R.tm.r.length;
    for(var k=1;k<=K;k++){ var ts=crossT(s,k); if(ts==null) continue; var p=1; for(var x=0;x<n;x++){ if(x===s) continue; var tx=crossT(x,k); if(tx!=null&&tx<ts) p++; } if(!best||p<best) best=p; }
    return best;
  }
  /* what a win here would mean: a night with one final (one Main Event) is won by winning it; the wins this season before this round */
  function winsNow(id){
    var r=A.race, F=r&&r.F; if(!r||!r.isFinal||!F||!F.finals||F.finals.races!==1||!r.rc||!r.rc.cal||!r.rc.cal.title) return null;
    var res=resNow(), n=0; if(!res.length) return null; res.forEach(function(x){ if(x.winner===id) n++; });
    return n===0&&res.length<2?null:n;   /* "a first win of the season" says something from the third round on */
  }
  function clearLead(rows,al){ var b2=al[1]; return !!(b2&&((b2.gs!=null&&b2.gs>=5)||lapsDown(rows,b2)>0)); }
  function topicRecap(rows,cl){
    var r=A.race; if(!TMm()||!rows||(r.lap|0)<3) return null;
    var al=rows.filter(onTrack), lead=al[0], b2=al[1], c3=al[2]; if(!racingRow(lead)) return null;
    var ls=lead.s, lid=seatId(ls), late=r.lap>=r.len-1, half=r.lap>r.len/2, rl=!!A.tk.relax, clear=clearLead(rows,al), vs=[], F=recapFacts(rows,al,cl,ls), NEVER=1e12;
    function add(v,w){ vs.push({v:v,w:w||1}); }
    if(F.led>=3&&(half||clear)&&factFresh("R|led|"+lid,300000,F.led,3)) add("led",1);   /* the laps he has led: again after three more */
    if(F.since&&factFresh("R|since|"+lid+"|"+F.since,NEVER)) add("since",1.2);
    if(F.start>=3&&(half||clear)&&factFresh("R|start|"+lid,NEVER)) add("start",1.3);
    if(F.wins!=null&&(half||clear)&&factFresh("R|win|"+lid,NEVER)) add(F.wins===0?"firstwin":"nthwin",1.5);
    if(F.lapped>=3&&factFresh("R|lapped|"+lid,300000,F.lapped,5)) add("lappedN",0.8);   /* the most riders he has had a lap down (one who pulls off still was lapped): again after five more */
    if(half&&F.g23!=null&&factFresh("R|second|"+seatId(b2.s)+"|"+seatId(c3.s),180000,F.g23,gapStep(F.g23,true))) add("second",0.9);
    if(r.lap>=r.len-2&&clear) add("home",1.4);
    if(F.fin) add("fin",1.8);   /* the end of the last lap: the leader is nearly home */
    /* the person's own race */
    var ys=humanSeats().filter(function(s){ var x=rowOf(rows,s); return x&&onTrack(x); })[0], ym=ys!=null?rowOf(rows,ys):null;
    if(ym){ var yid=seatId(ys), KY=lapsBy(ys,cl);
      var bp=KY>=2?bestLinePlace(ys,KY):0; if(bp>0&&bp<ym.place&&bp<=10&&factFresh("R|ybest|"+yid,NEVER,bp,1)) add("ybest",1.2);
      var yl=ys!==ls?lineLapsLed(ys,F.KL).led:0; if(yl>=1&&factFresh("R|yled|"+yid,300000,yl,1)) add("yled",1.3);
      var yw=(r.warsWon&&r.warsWon[ys])|0; if(yw>=1&&factFresh("W|"+ys,300000,yw,3)) add("ywars",1);
      var rb=null; rows.forEach(function(x){ if(x.best!=null&&x.bestK>=2&&(!rb||x.best<rb.best)) rb=x; });   /* the fastest lap of the race is the lap-times talk's fact */
      if(ym.best!=null&&ym.bestK>=2&&rb!==ym&&factFresh("R|ylap|"+yid+"@"+ym.bestK,NEVER)) add("ylap",0.9); }
    vs=vs.filter(function(x){ return A.now-((A.tk.rv||{})[x.v]||-1e9)>(x.v==="fin"?8000:rl?15000:x.v==="home"?60000:40000); });
    var pk=pickVar("recap",vs); if(!pk) return null;
    var you=pk.v.charAt(0)==="y";
    /* no follow-up from the analyst: it would tell the same fact again in other words */
    return {k:"recap",ev:"talk_recap",sc:late?1.6:clear?1.25:1,fp:0,ctx:recapCtx(pk.v,ls,ys),subj:[you?ys:ls],mark:function(){ useVar("recap",pk.v); (A.tk.rv=A.tk.rv||{})[pk.v]=A.now; A.tk.rider[you?seatId(ys):lid]=A.now; }};
  }
  /* the leader's race so far at clock cl: laps led and since when, his place after lap one, his wins this season before this round, the most riders he
     has had a lap down in this race (kept per race: never a number that goes down), the gap from second to third */
  function recapFacts(rows,al,cl,ls){
    var r=A.race, lid=seatId(ls), KL=lapsBy(ls,cl), lr=lineLapsLed(ls,KL), b2=al[1], c3=al[2];
    var nl=al.filter(function(x){ return lapsDown(rows,x)>0; }).length, mx=(r.lapMax=r.lapMax||{}); if(!(mx[ls]>=nl)) mx[ls]=nl;
    var Ln=A.R&&A.R.tm&&A.R.tm.Lf>0?A.R.tm.Lf:r.len, ld=rowOf(rows,ls), fin=r.lap>=r.len&&r.len>1&&ld&&ld.pr!=null&&ld.pr-(Ln-1)>=0.55&&ld.pr<Ln;   /* the leader is past the middle of the last lap */
    return {KL:KL,led:lr.led,since:lr.run>=3&&lr.run<KL?KL-lr.run+1:0,start:(r.startPlace&&r.startPlace[ls])|0,wins:winsNow(lid),lapped:mx[ls],fin:!!fin,
      g23:racingRow(b2)&&c3&&c3.int!=null&&c3.int>=2&&!lapsDown(rows,c3)?c3.int:null};
  }
  function recapCtx(v,ls,ys){
    return function(){
      var r=A.race, cl=rclock(), rows=cl!=null?liveRows(cl):null; if(!rows) return null;
      var al=rows.filter(onTrack), lead=al[0], b2=al[1], c3=al[2]; if(!racingRow(lead)) return null;
      var c=talkBase("recap",cl,rows), sl=c.slots, t=c.tags, ls2=lead.s, lid=seatId(ls2), KL=lapsBy(ls2,cl), same=ls2===ls;
      c.facts.v=v; c.facts.named=[lid]; c.facts.livePlace=1; c.facts.leader=lid;
      if(clearLead(rows,al)) t.clear=1;
      if(isHumanSeat(ls2)){ c.human=true; t.youLead=1; }
      var F=recapFacts(rows,al,cl,ls2);
      if(v==="led"){ if(!same||F.led<3) return null; t.led=1; sl.ledN=cntV(F.led,"lap","laps"); c.facts.led=F.led; c.fk={_:{k:"R|led|"+lid,v:F.led}}; }
      else if(v==="since"){ if(!same||!F.since) return null; t.since=1; sl.sinceLap=numV(F.since); c.facts.since=F.since; c.fk={_:{k:"R|since|"+lid+"|"+F.since}}; }
      else if(v==="start"){ if(!same||!(F.start>=3)) return null; t.start=1; sl.startPlace=ordV(F.start); c.facts.startPlace=F.start; c.fk={_:{k:"R|start|"+lid}}; }
      else if(v==="firstwin"||v==="nthwin"){ if(!same) return null; var wn=F.wins; if(wn==null||(wn===0)!==(v==="firstwin")) return null; if(REC&&!t.clear&&!(lineLapsLed(ls2,KL).run>=3)) return null;   /* (number 28: "on the way to another win" five seconds after he took the lead) */
        if(wn===0) t.firstwin=1; else { t.nthwin=1; sl.nthW=ordV(wn+1); sl.winsN=cntV(wn+1,"win","wins"); } c.facts.winsBefore=wn; c.fk={_:{k:"R|win|"+lid}}; }
      else if(v==="lappedN"){ if(!same||!(F.lapped>=3)) return null; t.lappedN=1; sl.lappedN=cntV(F.lapped,"rider","riders"); c.facts.lappedN=F.lapped; c.fk={_:{k:"R|lapped|"+lid,v:F.lapped}}; }
      else if(v==="second"){ if(F.g23==null) return null; var g=gapSecV(F.g23); if(!g) return null;
        t.second=1; if(F.g23>=4&&t.clear) t.alone2=1;   /* "all alone in second": nobody near him either way */ sl.gap=g; c.facts.named=[lid,seatId(b2.s),seatId(c3.s)]; c.facts.livePlace=2; c.facts.order=[lid,seatId(b2.s),seatId(c3.s)]; c.facts.gap23=F.g23; if(isHumanSeat(b2.s)||isHumanSeat(c3.s)) c.human=true; c.fk={_:{k:"R|second|"+seatId(b2.s)+"|"+seatId(c3.s),v:F.g23}}; }
      else if(v==="home"){ if(!same||!t.clear) return null; t.home=1; }
      else if(v==="fin"){ if(!same||!F.fin) return null; t.fin=1; }
      else if(v.charAt(0)==="y"){ var ym=ys!=null?rowOf(rows,ys):null; if(!onTrack(ym)) return null; var yid=seatId(ys);
        delete t.youLead; if(ys===ls2) t.youLead=1; t.you=1; sl.you=nameRec(yid).full; c.human=true; c.facts.you=yid; c.facts.named=[yid]; c.facts.livePlace=ym.place; c.facts.lp=ym.place;
        if(v==="ybest"){ var bp=bestLinePlace(ys,lapsBy(ys,cl)); if(!(bp>0&&bp<ym.place)) return null; t.ybest=1; sl.bestPlace=ordV(bp); c.facts.bestPlace=bp; c.fk={_:{k:"R|ybest|"+yid,v:bp}}; }
        else if(v==="yled"){ if(ys===ls2) return null; var yl=lineLapsLed(ys,KL).led; if(yl<1) return null; t.yled=1; sl.ledN=cntV(yl,"lap","laps"); c.facts.led=yl; c.fk={_:{k:"R|yled|"+yid,v:yl}}; }
        else if(v==="ywars"){ var yw=(r.warsWon&&r.warsWon[ys])|0; if(yw<1) return null; t.ywars=1; sl.warsWonN=cntV(yw,"war","wars"); c.facts.warsWon=yw; c.fk={_:{k:"W|"+ys,v:yw}}; }
        else if(v==="ylap"){ if(ym.best==null||!(ym.bestK>=2)) return null; t.ylap=1; sl.bestLap=lapTimeV(ym.best); sl.bestLapNo=numV(ym.bestK); c.facts.best={s:ys,t:ym.best,k:ym.bestK}; c.fk={_:{k:"R|ylap|"+yid+"@"+ym.bestK}}; }
        else return null; }
      else return null;
      c.story={kind:"leader",riders:[v.charAt(0)==="y"?ys:ls2]};
      return c;
    };
  }

  /* =================================================================================================================================
     MEMORY (mxann4; the CEO, 2026-10-19: "The announcers should remember previous races ... give their analysis on how riders did in the previous
     races. They should have their own brain and be ever learning as the season goes on. Everything must be balanced though ... just make it sound
     like a normal announcer on TV throughout the season"). The season's journal (G.jr, mxwar/journal.js) and the brain (mxwar/memory.js) give the
     storylines; the booth says them where a TV booth puts them: the round's opening (Hutch's lead story in place of the old show_open line, Wes's
     second story at Medium and Slow, the person's earlier seasons once), Hutch's pick before the first final, a context line in the race about a
     rider who just became the subject (mid race only, 75 s apart, at most one per 3 minutes of racing), and the wrap (the round in the season
     story, the person's round, how the pick did). The ledger (A.mem, kept by state()) holds what was SAID: a claim once a round in any words, a
     story once until it changes, the picks that count, the views the booth took (BG_audit/sprint/mxann4/design/MEMORY-PLAN.md 5).
     ================================================================================================================================= */
  function memOn(){ var Gs=A.G; return !!(MEM()&&Gs&&Gs.jr&&Gs.jr.r&&Gs.results); }
  function memNew(jid){ return {v:1,jid:jid,picks:{},told:{},views:{},per:{},career:{},roundN:{},claims:{},lead:{},leadKey:{},youV:{},youSig:{},careerMile:{},patternAt:null,missAt:null,scoreAt:null,rider:{}}; }
  function memL(){ var Gs=A.G, jid=Gs&&Gs.jr?Gs.jr.id:null, m=A.mem; if(!Gs&&m) return m; if(!m||m.v!==1||m.jid!==jid) m=A.mem=memNew(jid); return m; }   /* a ledger restored before the season is fed is kept until it can be checked */
  function memRi(){ var r=A.race; return r&&r.ri!=null?r.ri:(A.G?A.G.ri:0); }
  /* the ledger stays small: the claims of the last two rounds, the 60 latest stories, the riders' counts of this round; a save from earlier in the
     season loaded back forgets what was said about rounds that have not been raced */
  function memPrune(){
    var m=A.mem; if(!m) return; var ri=memRi(), k;
    for(k in m.claims) if(+k<ri-1) delete m.claims[k];
    for(k in m.rider) if(+k<ri) delete m.rider[k];
    for(k in m.roundN) if(+k<ri-2) delete m.roundN[k];
    for(k in m.lead) if(+k<ri-2){ delete m.lead[k]; delete m.leadKey[k]; }
    for(k in m.youSig){ var ys=m.youSig[k]; for(var sg in ys) if(ys[sg]<ri-6) delete ys[sg]; }
    var keys=Object.keys(m.told); if(keys.length>60){ keys.sort(function(a,b){ return (m.told[a].ri|0)-(m.told[b].ri|0); }); keys.slice(0,keys.length-60).forEach(function(x){ delete m.told[x]; }); }
    var Gs=A.G, done=Gs&&Gs.results?Gs.results.length:0;
    if(Gs&&Gs.results) for(k in m.picks) if(+k>done) delete m.picks[k];   /* (a ledger restored from a save, before the season is fed: nothing to compare yet) */
  }
  /* the brain's environment for the round: the history book (last season's place, the defending champion: only seasons over before this round) and
     the person's earlier seasons on this device (create({career})) */
  function memEnv(){
    var Gs=A.G, rc=(A.race&&A.race.rc)||roundCtx(), k=(Gs?Gs.sid:"")+"|"+(rc?rc.ri:0);
    if(A.menv&&A.menv.k===k) return A.menv.e;
    var cache={}, e={book:function(id){ if(id in cache) return cache[id]; var out=null; try{ var pi=personOf(id), h=pi!=null?riderHist(pi):null; if(h){ if(h.defending) out={pos:1,defending:true}; else if(h.lastYear) out={pos:h.lastYear.pos}; } }catch(x){ out=null; } cache[id]=out; return out; },
      career:function(name){ if(typeof o.career!=="function") return []; try{ return o.career(name)||[]; }catch(x){ return []; } }};
    A.menv={k:k,e:e}; return e;
  }
  function isHumanId(id){ var R=rider(id); return !!(R&&R.kind==="human"); }
  /* the story's raw values as slots (MEMSLOT); a value that cannot be said makes the line fail (never a gap) */
  function memSlots(sl,d){
    for(var k in d){ var v=d[k], ty=MEMSLOT[k], x=null; if(v==null||ty==null) continue;
      if(ty==="nl"||ty==="nf"){ var n=nameRec(v); if(!n) return false; x=ty==="nl"?n.last:n.full; }
      else if(ty==="o") x=v>0?ordV(v):null; else if(ty==="c") x=placeV(v); else if(ty==="w") x=v>0?V(words(v)):null; else if(ty==="g") x=gapSecV(v);
      else if(ty==="y") x=V(String(v),yearWords(v)); else if(ty==="s") x=V(String(v),sayify(String(v))); else if(ty==="r") x=raceName(v);
      else if(Array.isArray(ty)) x=v>=0?cntV(v,ty[0],ty[1]):null;
      if(!x) return false; sl[k]=x; }
    return true;
  }
  /* a memory line's context: the round's context as always, the story's variant (the templates it may use), its slots and claims (facts.mem) */
  function memCtx(s,ev){
    var c=baseCtx(), sl=c.slots, t=c.tags; c.facts.ev=ev; c.facts.named=(s.ids||[]).filter(Boolean); c.facts.mem=s.claims.slice(); c.facts.memKey=s.key; c.facts.memVer=s.ver; c.facts.memKind=s.kind; c.facts.memV=s.v||s.kind;
    (s.tags||[]).forEach(function(x){ t[x]=1; }); c.must=s.v||s.kind; if(t.early) c.only="early";
    if(!memSlots(sl,s.d||{})) return null;
    if(s.you){ t.you=1; c.human=true; c.facts.you=s.you; if(!sl.you) sl.you=nameRec(s.you).full; }
    if(c.facts.named.some(isHumanId)) c.human=true;
    if(s.kind==="you"&&MILESTONE[s.v]) c.nameAlways=true;   /* the person's milestone of the night names him, whenever his name was last said */
    c.mem=s;
    return c;
  }
  /* is a story new to the booth (its key at this version never told) and are its claims unsaid this round (in any words)? */
  function memFresh(s,R){ var m=memL(), t=m.told[s.key]; if(t&&t.ver===s.ver) return false; return !MEM().anySaid(s,m.claims[R]||{}); }
  function memRoom(R,cap){ return (memL().roundN[R]|0)<(cap||14); }   /* a round: 14 memory lines at most (all phases) */
  /* a rider: 3 memory lines a round; a person 4, the last of them kept for after the flag (the person's night in the season, a milestone) */
  function riderRoom(id,R,inRaceToo,wrap){ var m=memL(), rr=m.rider[R]||{}; if((rr[id]|0)>=(isHumanId(id)?(wrap?4:3):3)) return false; if(inRaceToo&&A.race){ var mr=A.race.memRider||{}; if((mr[id]|0)>=2) return false; } return true; }
  /* a memory line was SAID: its claims, the story, the counts, the views and picks the booth now owns */
  function memSaid(ctx,it){
    var m=memL(), ri=memRi(), bag=m.claims[ri]||(m.claims[ri]={}), s=ctx.mem, rk=A.race?A.race.key:null;
    ctx.facts.mem.forEach(function(c){ bag[c.k]=c.v; });
    m.roundN[ri]=(m.roundN[ri]|0)+1;
    var rr=m.rider[ri]||(m.rider[ri]={}), mr=A.race?(A.race.memRider||(A.race.memRider={})):{};
    var cnt=it.ev==="pick_result"?[]:(ctx.facts.named||[]);   /* the pick and its result are one thread (Hutch's call), counted once */
    if(it.ev==="analyst_pick") cnt=cnt.filter(function(id){ return !isHumanId(id)||(s&&s.v==="pickYou"); });   /* a pick that only mentions the person ("keep an eye on ...") is about the picked rider */
    cnt.forEach(function(id){ rr[id]=(rr[id]|0)+1; mr[id]=(mr[id]|0)+1; });
    if(s){
      if(s.key) m.told[s.key]={ver:s.ver,ri:ri,race:rk};
      if(s.view&&s.ids&&s.ids[0]) m.views[s.ids[0]]={v:s.view,ri:ri};
      if(s.kind==="mind"&&s.ids&&m.views[s.ids[0]]) m.views[s.ids[0]].done=1;
      if(s.kind==="pattern") m.patternAt=ri;
      if(s.kind==="you"&&s.you){ m.youV[s.you]={v:s.v,ri:ri}; if(s.sig) (m.youSig[s.you]=m.youSig[s.you]||{})[s.sig]=ri; }
      if(s.you) m.per[s.you]=ri;
      if(s.careerMile&&s.you) m.careerMile[s.you]=ri;
      if(s.kind==="career"&&s.you) m.career[s.you]=ri;
    }
    if(typeof ctx.memDone==="function") try{ ctx.memDone(); }catch(e){}
    memPrune();
  }
  /* a line that stated the standings (a red show_open or finals intro): the claims its template's slots state are said */
  function memMark(list,text){ if(!memOn()) return; var m=memL(), ri=memRi(), bag=m.claims[ri]||(m.claims[ri]={}); (list||[]).forEach(function(c){ if(!c.slot||String(text).indexOf("{"+c.slot+"}")>=0) bag[c.k]=c.v; }); }
  /* the standings after the last round, from the journal: the claims a red line states */
  function standMarks(){
    var Gs=A.G, R=memRi(); if(!memOn()||R<1) return null; var jx=null; Gs.jr.r.forEach(function(x){ if(x.ri===R-1) jx=x; }); if(!jx||!jx.tb||jx.tb.length<2||!(jx.tb[0][2]>0)) return null;
    var a=jx.tb[0], b=jx.tb[1]; return [{k:"red|"+(R-1),v:a[0],slot:"red"},{k:"ptsgap|"+a[0]+"|"+b[0]+"|"+(R-1),v:a[2]-b[2],slot:"leadN"},{k:"ptsplace|"+b[0]+"|"+(R-1),v:2,slot:"second"}];
  }
  /* ---- the round's opening: the lead story (Hutch), the second story (Wes), the person's earlier seasons ---- */
  function storyCtx(which){
    return function(){
      if(!memOn()) return null; var Gs=A.G, R=memRi(), M=MEM(); if(R<1||!memRoom(R)) return null;
      var m=memL(), said=m.claims[R]||{}, env=memEnv(), s=null;
      var skip=function(x){ return (x.ids||[]).concat(x.you!=null?[x.you]:[]).some(function(id){ return isHumanId(id)&&!pnFree(id,which==="lead"?"A":"C"); }); };   /* mxann4: a person just named (the show open's red plate): another story first */
      if(which==="lead") s=M.lead(Gs,R,env,m,said,{skip:skip});
      else s=M.second(Gs,R,env,m,said,m.leadKey[R]||null,{standingsSaid:said["red|"+(R-1)]!=null,leadKind:m.lead[R]||null,skip:skip});
      if(!s||(s.ids||[]).some(function(id){ return !riderRoom(id,R,false); })) return null;
      var c=memCtx(s,"season_story"); if(!c) return null;
      if(which==="lead") c.memDone=function(){ m.lead[R]=s.kind; m.leadKey[R]=s.key; };
      return c;
    };
  }
  function careerCtx(){
    return function(){
      if(!memOn()) return null; var Gs=A.G, R=memRi(), M=MEM(), m=memL(); if(!memRoom(R)) return null;
      var s=M.stories(Gs,R,memEnv(),m).filter(function(x){ return x.kind==="career"&&m.career[x.you]==null; })[0];
      return s?memCtx(s,"career_note"):null;
    };
  }
  /* ---- the finals intro: Hutch's pick (the person on this gate for the first time this round: a you line that names the person too) ---- */
  function pickCtx(yf){
    return function(){
      if(!memOn()) return null; var Gs=A.G, r=A.race, R=memRi(), M=MEM(), m=memL(), sh=fav61("bram"); if((!r&&!sh)||!memRoom(R)) return null;   /* [fix61] sh: the rider he put first on his fantasy sheet is his pick; on the qualifying and picks screens there is no race yet */
      if(m.picks[R]&&m.picks[R].said) return null;
      var env=memEnv(); env.sheet=sh; env.qp=function(id){ var w=qRow61(q61(R),id); return w?w.place:0; };
      var p=M.pick(Gs,R,r?(A.rmap||[]).slice():field61(R),env,m); if(!p) return null;
      var hum=(A.rmap||[]).filter(isHumanId);
      if(p.v==="none"&&yf&&hum.length) return null;   /* no pick to give, and the person must be named: the old intro line */
      var s={kind:"pick",key:"pick|"+R,ver:"1",v:p.v,tags:["pick",p.v],d:p.d||{},claims:p.claims.slice(),ids:p.id?[p.id]:[]};
      if(p.v!=="none"&&!p.you&&MEM().anySaid(s,m.claims[R]||{})){ s.v="plain"; s.tags=["pick","plain"]; s.d={last:p.id}; s.claims=[{k:"pick|"+R,v:p.id}]; }   /* its reason was said this round already: the pick alone */
      if(sh&&p.v!=="gone"&&x61().w[R]&&x61().w[R].id===p.id&&lastEv61("wes_pick")){ s.v=p.you?"sameYou":"same"; s.tags=["pick",s.v]; s.d=p.you?{}:{last:p.id}; s.claims=[{k:"pick|"+R,v:p.id}]; }   /* [fix61] Wes has just named the same rider (a person: Hutch agrees without saying the name again a second later) */
      if(p.you&&s.v!=="sameYou"){ s.you=p.you; s.tags.push("you"); }
      else if(yf&&hum.length&&p.id&&!/^(same|sameYou|gone)$/.test(s.v)){ s.v="youIn"; s.tags=["pick","youIn","you"]; s.d={last:p.id,you:hum[0]}; s.claims=[{k:"pick|"+R,v:p.id}]; s.you=hum[0]; s.ids=[p.id,hum[0]]; }
      var c=memCtx(s,"analyst_pick"); if(!c) return null; if(sh) full61(c);
      c.memDone=function(){ m.picks[R]={id:p.id,why:p.why,v:s.v,said:1}; };
      return c;
    };
  }
  /* ---- the wrap: the round in the season story; the person's round; how the pick did; the season's scorecard ---- */
  function wrapCtx(which){
    return function(){
      if(!memOn()) return null; var Gs=A.G, R=memRi(), M=MEM(), m=memL(), pend=m.picks[R]&&m.picks[R].said&&m.picks[R].id&&!Gs.over; if(!memRoom(R,pend?11:12)) return null;   /* the pick's result keeps its place inside 12 */
      var L=M.wrap(Gs,R,memEnv(),m).filter(function(s){ return memFresh(s,R)&&(s.ids||[]).every(function(id){ return riderRoom(id,R,false,true); }); }), s=null;
      var ys=L.filter(function(x){ return x.kind==="you"; }); ys.sort(function(a,b){ var pa=m.per[a.you]!=null?m.per[a.you]:-1, pb=m.per[b.you]!=null?m.per[b.you]:-1; return b.score-a.score||pa-pb; });
      var lk=A.race&&A.race.wrapKind, st=L.filter(function(x){ return x.kind!=="you"&&x.kind!==lk; });
      var yfree=ys[0]&&(MILESTONE[ys[0].v]||pnFree(ys[0].you));   /* his name was just said (his points line): his night comes later in the wrap */
      if(which==="you") s=yfree?ys[0]:null; else if(which==="youfirst") s=(yfree?ys[0]:null)||st[0]; else s=st[0];
      if(!s) return null;
      var c=memCtx(s,"round_wrap"); if(!c) return null;
      if(s.kind!=="you"&&A.race){ var rr=A.race; c.memDone=function(){ rr.wrapKind=s.kind; }; }
      return c;
    };
  }
  /* a wrap line within the round's wrap budget (A.race.wrapW, set in onRoundDone), and, after a race watched to its flag, while the round's
     post-race talk stays within 45% the season: the points lines and the memory lines said since the flag (wrapL / wrapS, counted in emit2 as the
     lines are said), this one too. A single-Main night with the person in it (the flag, the winner, two rundowns, two points lines) has room for
     one: the most interesting one comes first (onRoundDone). A race skipped to its finish or simmed has its short summary instead of the
     post-race show: the wrap's own cap only. The person's milestone of the night (a first win or podium of the season, a season best, a career
     mark) is the night's story: it is said even past the 45% */
  var MILESTONE={youFirstWin:1,youFirstPod:1,youBest:1,youCareer:1};
  function wrapBudget(fn){ return function(){ var rr=A.race; if(!rr||(rr.wrapN|0)>=(rr.wrapW|0)) return null; var over=rr.ckSaid&&((rr.wrapS|0)+1)/((rr.wrapL|0)+1)>0.45; var c=fn(); if(c&&over&&!(c.mem&&c.mem.kind==="you"&&MILESTONE[c.mem.v])) c=null; if(c){ var d0=c.memDone; c.memDone=function(){ rr.wrapN=(rr.wrapN|0)+1; if(d0) d0(); }; } return c; }; }
  /* how the pick did (final: the season's scorecard). good: only a pick that won or made the podium (news, said first in the wrap) */
  function pickResCtx(final,good){
    return function(){
      if(!memOn()) return null; var Gs=A.G, R=memRi(), M=MEM(), m=memL(); if(!final&&!memRoom(R,12)) return null;
      if(!final&&m.told["pickres|"+R]) return null;   /* said already this round */
      var p=m.picks[R], n=0, hits=0, k;
      for(k in m.picks){ var pk=m.picks[k]; if(!pk||!pk.said||!pk.id||+k>R) continue; var gx=M.grade(Gs,+k,pk.id); if(!gx) continue; n++; if(gx.cls==="hit") hits++; }
      var sc=[{k:"score|"+R,v:hits+"/"+n}], s, due=R-(m.scoreAt==null?-9:m.scoreAt)>=4;
      if(final){ if(n<2) return null; s={kind:"pickres",key:"score|final",ver:String(n),v:"final",tags:["pickres","final"],d:{hitsN:hits,picksN:n},claims:sc,ids:[]}; }
      else {
        if(!p||!p.said||!p.id) return null; var g=M.grade(Gs,R,p.id); if(!g) return null;
        if(good&&g.cls!=="hit"&&g.cls!=="podium") return null;
        var v=g.cls, d={last:p.id}, cl=g.claims.slice(), you=isHumanId(p.id);
        if(you){ v=g.cls==="hit"?"hitYou":g.place>0&&g.place<=20?"missYou":"missYouOut"; d={you:p.id}; if(v==="missYou") d.place=g.place; }
        else if(v==="hit"){ if(n>=3&&due){ v="hitscore"; d.hitsN=hits; d.picksN=n; cl=cl.concat(sc); } }
        else if(v==="podium"||v==="top5"||v==="back"){ if(g.place>0&&g.place<=20) d.place=g.place; else v="backout"; }
        if(v==="back"||v==="backout"){   /* a plain miss: every other round at most; the scorecard instead when it is due */
          if(n>=4&&due){ v="score"; d={hitsN:hits,picksN:n}; cl=[{k:"pick|"+R,v:p.id}].concat(sc); }
          else if(m.missAt===R-1) return null; }
        s={kind:"pickres",key:"pickres|"+R,ver:"1",v:v,tags:["pickres",v],d:d,claims:cl,ids:[p.id]};
        var NP={podium:"podiumnp",top5:"top5np",back:"backout",missYou:"missYouOut"};
        if(NP[v]&&M.anySaid(s,m.claims[R]||{})){ s.v=NP[v]; s.tags=["pickres",s.v]; s.d=you?{you:p.id}:{last:p.id}; s.claims=[{k:"pick|"+R,v:p.id},{k:"pickgrade|"+R+"|"+p.id,v:g.cls}]; }   /* its place was said already: the grade without the number */
        if(you){ s.you=p.id; s.tags.push("you"); }
      }
      var c=memCtx(s,"pick_result"); if(!c) return null; if(f61(R)) full61(c);   /* [fix61] */
      c.memDone=function(){ if(s.v==="back"||s.v==="backout") m.missAt=R; if(s.v==="score"||s.v==="hitscore"||s.v==="final") m.scoreAt=R; };
      return c;
    };
  }
  /* ---- 14. the season, as context in the race: a rider who just became the subject (a fight, a pass, a crash, the leader, the person, the shot),
     mid race only (never the gate, the start, the last laps), 75 s apart (Chatter More 50 s), at most one per 3 minutes of racing (Fast fewer,
     More more), two per rider a race; never within 4 s of a big call; never eased by the last resort before a silence ---- */
  function memGate(){
    var r=A.race; if(!memOn()||!r||A.tk.relax||o.chatter==="less") return false;
    if(!r.isFinal&&!humanSeats().length) return false;
    /* a qualifier (a heat, a semi, the LCQ) with a person in it: one memory line a race, two a round, so the round's budget keeps room for its final */
    if(!r.isFinal&&((r.memN|0)>=1||((A.memQ&&A.memQ.k===memL().jid+"|"+memRi())?A.memQ.n:0)>=2)) return false;
    var len=r.len|0, lap=r.lap|0, edge=Math.max(2,Math.round(0.15*len)); if(lap<=edge||lap>len-edge) return false;
    var now=A.now; if(now-(r.memAt||-1e9)<(o.chatter==="more"?50000:75000)) return false;
    if(now-A.booth.lastAction<4000) return false; var n3=nextDue(now,3); if(n3&&n3.due-now<4000) return false;
    var cl=rclock(); if(cl==null) return false;
    var per=180000/((o.speed==="fast"?0.7:1)*(o.chatter==="more"?1.3:1)), n=r.memN|0;
    if(n>=Math.floor(cl/per)+1) return false;
    if(Lms()<15000&&n>=1) return false;     /* a race shown short (the 2D view): one at most */
    return memRoom(memRi(),10);             /* the round's budget: the wrap keeps its room (a round stays within 12) */
  }
  /* a memory line said in a race: its time, its count, and a qualifier's share of the round (memGate) */
  function memRace(r){ r.memAt=A.now; r.memN=(r.memN|0)+1; if(!r.isFinal){ var k=memL().jid+"|"+memRi(); if(!A.memQ||A.memQ.k!==k) A.memQ={k:k,n:0}; A.memQ.n++; } }
  /* the riders in focus: the story of the last 12 s, the camera's shot of the last 8 s, the person when the last line was about the person */
  function memFocus(){
    var out=[], seen={}, now=A.now; function add(s){ if(s==null||s<0||seen[s]) return; seen[s]=1; out.push(s); }
    var st=A.story; if(st&&now-st.at<=12000) (st.riders||[]).forEach(add);
    var sh=A.shotInfo; if(sh&&now-sh.at<=8000) (sh.riders||[]).forEach(add);
    var h=A.hist[A.hist.length-1]; if(h&&h.facts&&h.facts.you!=null){ var s=(A.rmap||[]).indexOf(h.facts.you); if(s>=0) add(s); }
    return out;
  }
  /* the person's season against the race now (the live place is the stake): best so far, better than last time, the arc, the rival right there */
  function youLive(hid,x,rows){
    var M=MEM(), R=memRi(), out=[], p=x.place; if(!(p>=1&&p<=20)) return out;
    M.youNotes(A.G,R,hid).forEach(function(n){
      var s=null, key="youlive|"+hid+"|"+R+"|"+n.v;
      if(n.v==="youBest"&&p<n.best.p&&n.best.p<=20) s={v:"youBest",d:{you:hid,bestPlace:n.best.p},sc:0.95,ok:function(q){ return q<n.best.p; }};
      else if(n.v==="youLast"&&p<n.last.p) s={v:"youLast",d:{you:hid,lastPlace:n.last.p},sc:0.85,ok:function(q){ return q<n.last.p; }};
      else if(n.v==="youArc") s={v:"youArc",d:{you:hid,placeA:n.two[0].p,placeB:n.two[1].p},sc:0.75,ok:function(){ return true; }};
      else if(n.v==="youRival"&&p>1){ var ah=rows[p-2]; if(ah&&seatId(ah.s)===n.rival.id&&onTrack(ah)) s={v:"youRival",d:{you:hid,rivalLast:n.rival.id},sc:0.9,ok:function(q,rws){ var a2=rws[q-2]; return !!(a2&&seatId(a2.s)===n.rival.id); },noPlace:1}; }
      if(!s) return;
      out.push({kind:"you",key:key,ver:"1",score:s.sc,v:s.v,tags:["you",s.v],d:s.d,claims:n.claims.slice(),ids:[hid],you:hid,live:!s.noPlace,ok:s.ok});
    });
    return out;
  }
  /* Wes on Hutch's pick (once a race): out front, or buried */
  function pickLive(id,x){
    var m=memL(), R=memRi(), pk=m.picks[R]; if(!pk||!pk.said||pk.id!==id||A.race.teased) return null;
    var v=x.place===1?"pickLead":x.place>=8?"pickBack":null; if(!v) return null;
    return {kind:"pick",key:"picklive|"+R+"|"+A.race.key,ver:"1",score:0.7,v:v,tags:["pick",v],d:{last:id},claims:[{k:"pick|"+R,v:id}],ids:[id],live:v==="pickBack",ok:function(q){ return v==="pickLead"?q===1:q>=8; }};
  }
  function topicMemory(rows,cl){
    if(!memGate()) return null;
    var Gs=A.G, R=memRi(), M=MEM(), m=memL(), env=memEnv(), focus=memFocus(), best=null;
    function cand(s,seat){ if(!s||!memFresh(s,R)) return; if((s.ids||[]).some(function(id){ return !riderRoom(id,R,true); })) return; if(s.you!=null&&!pnFree(s.you)) return; if(!best||s.score>best.s.score) best={s:s,seat:seat}; }   /* mxann4: his name was just said: the others in focus first */
    focus.forEach(function(seat){ var x=rowOf(rows,seat); if(!onTrack(x)) return; var id=seatId(seat); if(!id) return;
      /* the person: the live stake against the season only in the night's one final (a heat or a moto place is not the round's result); the season notes anywhere */
      if(isHumanSeat(seat)){ var one=A.race.isFinal&&A.race.F&&A.race.F.finals&&A.race.F.finals.races===1; youLive(id,x,rows).forEach(function(s){ if(one||(A.race.isFinal&&s.v==="youRival")) cand(s,seat); });
        M.notes(Gs,R,id,env,m).forEach(function(s){ cand(s,seat); }); cand(M.heatNote(Gs,R,id),seat); return; }
      M.notes(Gs,R,id,env,m).forEach(function(s){ cand(s,seat); });
      cand(M.heatNote(Gs,R,id),seat); cand(pickLive(id,x),seat); });
    if(focus.length>=2){ var a=seatId(focus[0]), b=seatId(focus[1]); if(a&&b&&!isHumanId(a)&&!isHumanId(b)) cand(M.rivalNote(Gs,R,a,b),focus[0]); }
    if(!best) return null;
    var pk=best;
    return {k:"memory",ev:"talk_memory",sc:1,fp:0,ctx:memTalkCtx(pk),subj:[pk.seat],mark:function(){ var r=A.race; if(r){ memRace(r); } }};
  }
  function memTalkCtx(pk){
    return function(){
      var cl=rclock(), rows=cl!=null?liveRows(cl):null; if(!rows) return null;
      var s=pk.s, x=rowOf(rows,pk.seat); if(!onTrack(x)) return null;
      if(s.ok&&!s.ok(x.place,rows)) return null;   /* the stake no longer holds: nothing is said */
      var c=memCtx(s,"talk_memory"); if(!c) return null;
      c.facts.livePlace=x.place; c.facts.clock=cl;
      if(s.live){ c.slots.place=ordV(x.place); c.facts.mem.push({k:"live|"+memRi()+"|"+A.race.key+"|"+cl+"|"+seatId(pk.seat),v:x.place}); }
      if(s.kind==="pick"){ var rr=A.race; c.memDone=function(){ rr.teased=1; }; }
      return c;
    };
  }

  /* [fix61] =================================================================================================================================
     THE STORY OF THE DAY (brief 121, number 22 of the CEO's list): the qualifying laps, everybody's fantasy picks, the real history of the real tracks.
     Everything is read from the season: G.ql (quali.js: today's times), G.fan (fantasy.js: the sheets and the points), places.js (real, published facts).
       on the qualifying screen  the fastest rider and by how much, the story of the session, the person's own time (phase "quali"; what is not heard there comes in the round's opening)
       on the picks screen       each announcer's own favorite and why: the rider HE put first on his sheet (phase "picks"; else at the first final's intro)
       in a final                a rider who qualified badly and is up front now, a fast one who is nowhere; what a person's sheet says and how it stands (only after the gate has dropped, at
                                 most twice a race for one person); a fact about the place, when the leader reaches that hill or in a quiet moment (two a race at most, never twice a season)
       after the round           whose sheet was the best
     The ledger A.mem.x61 (kept in the save): pl {fact: round}, q / w {round: said}, s {round: {story: 1}}. Every line's facts are in line.facts (story61.js checks them against the season).
     ================================================================================================================================= */
  var EV61={quali_open:1,quali_story:1,fan_open:1,wes_pick:1,talk_place:1};
  LIVEFACT.talk_quali=1; LIVEFACT.talk_picks=1; LIVEFACT.talk_place=1;
  function x61(){ var m=memL(), x=m.x61||(m.x61={pl:{},q:{},s:{},w:{}}), ri=memRi(), k; for(k in x.s) if(+k<ri-1) delete x.s[k]; return x; }
  function q61(ri){ var Gs=A.G; if(!Gs||!Gs.o||Gs.o.quali!=="on"||!Gs.ql) return null; var w=Gs.ql[ri==null?memRi():ri]; return w&&w.rows&&w.rows.length>3?w:null; }
  function qRow61(w,id){ if(w) for(var i=0;i<w.rows.length;i++) if(w.rows[i].id===id) return w.rows[i]; return null; }
  function field61(ri){ var w=q61(ri); return w?w.rows.filter(function(x){ return !x.extra; }).map(function(x){ return x.id; }):[]; }
  function f61(ri){ var Gs=A.G; if(!Gs||!Gs.o||Gs.o.quali!=="on"||Gs.o.fantasy!=="on"||!Gs.fan||!Gs.fan.rounds) return null; var F=Gs.fan.rounds[ri==null?memRi():ri]; return F&&F.sheets&&!F.old?F:null; }
  function fav61(key){ var F=f61(), s=F&&F.sheets[key], id=s&&s.p?s.p[0]:null; return id&&rider(id)?id:null; }
  function lastEv61(ev){ var L=A.hist[A.hist.length-1]; return !!(L&&L.ev===ev&&A.now-lastEnd()<9000); }
  function slots61(sl,ri){ var Gs=A.G, w=q61(ri); sl.dayw=V(Gs.series==="mx"?"today":"tonight"); if(w) sl.qword=V(/practice/i.test(w.title)?"timed practice":"qualifying"); }
  function sesV(note){ var m=String(note||"").match(/^crashed in ([a-z]+) (\d)$/); return m?V((m[2]==="1"?"the first ":"the second ")+(m[1]==="practice"?"practice":"qualifying session")):null; }
  function ctx61(ev,v){ var c=baseCtx(); c.facts.ev=ev; c.facts.v=v; c.facts.ri=memRi(); c.facts.named=[]; c.tags[v]=1; c.must=v; return c; }
  function person61(c,id){ c.tags.you=1; c.human=true; c.facts.you=id; c.slots.you=nameRec(id).full; }
  /* two riders of one last name on today's list (the Lawrences, the Martins): "Lawrence is down in 12th" right after "Jett Lawrence was fastest" says nothing: these lines use the whole name then */
  function twin61(id){ var w=q61(), n=nameRec(id), k=w&&n&&!n.human?String(n.last.c).toLowerCase():""; if(!k) return false;
    return w.rows.some(function(x){ if(x.id===id) return false; var m=nameRec(x.id); return m?!m.human&&String(m.last.c).toLowerCase()===k:String(x.name||"").toLowerCase().split(" ").pop()===k; }); }
  function full61(c){ if(c) ["last","last1","last2","last3"].forEach(function(k){ var v=c.slots[k]; if(v&&v.rid!=null&&twin61(v.rid)) c.slots[k]=nameRec(v.rid).whole; }); return c; }

  /* ---- the headline: who was fastest, and by how much ---- */
  function qOpenCtx61(){
    return function(){
      var R=memRi(), w=q61(R), x=x61(); if(!w||x.q[R]) return null;
      var a=w.rows[0], b=w.rows[1], na=nameRec(a.id), nb=nameRec(b.id), g1=(b.best-a.best)/1000; if(!na||!nb) return null;
      var v=g1<0.1?"qtight":g1>=(A.G.series==="mx"?1.2:0.5)?"qbig":"qtop", c=ctx61("quali",v), sl=c.slots;
      sl.p1=na.full; sl.p2=nb.full; sl.qtime=lapTimeV(a.best/1000); sl.qgap=gapSecV(g1); c.facts.named=[a.id,b.id]; c.facts.q={p1:a.id,p2:b.id,t:a.best,gap:b.best-a.best};
      if(na.human||nb.human){ c.human=true; c.nameAlways=true; }   /* the headline of the day says a person's name, never his number */
      c.said=function(){ x.q[R]=1; }; return c;
    };
  }
  /* ---- the stories of the session, the best first: a crash, a contender far down, somebody up there who is nowhere in the points, a privateer in the top ten, the points leader on top, three
          riders in nothing, the last spot; and the people's own time ---- */
  function qStories61(R){
    var w=q61(R), out=[]; if(!w) return out; var L=sstand(), pp={}, any=L.length&&L[0].pts>0, nres=(A.G.results||[]).length, env=null; if(any) L.forEach(function(x){ pp[x.id]=x.place; });
    function add(v,id,wt,d){ out.push({v:v,id:id,key:v+"|"+id,w:wt,d:d||{}}); }
    var inn=w.rows.filter(function(x){ return x.in; }), lastIn=inn[inn.length-1], out1=w.rows.filter(function(x){ return !x.in&&!x.prov; })[0], cal=A.G.cal[R]||{};
    w.rows.forEach(function(x){
      if(x.extra||!rider(x.id)) return; var R0=rider(x.id), hum=R0.kind==="human", p=pp[x.id]||0, ses=sesV(x.note);
      if(hum){ if(x.place<=2) return;   /* (the headline has just named him: not his name again) */
        add(ses?"qyoucrash":x.prov?"qprov":x.place<=5?"qyoutop":"qyou",x.id,2,{you:1,ses:ses}); return; }
      var known=any&&nres>=2&&p>=1&&p<=8;
      if(ses&&x.place>=9&&(known||(R0.pos!=null&&nres<2&&bookPos61(x.id)))) add("qcrash",x.id,3.2-(p||5)*0.05,{ses:ses});
      else if(!ses&&any&&nres>=2&&p>=1&&p<=5&&x.place>=11) add(p===1?"qslowred":"qslow",x.id,2.8+(x.place-11)*0.03,{pts:p});
      else if(!ses&&nres<2&&x.place>=11){ var b=bookPos61(x.id); if(b>=1&&b<=5) add(b===1?"qchamp":"qlast",x.id,2.6-b*0.1,{hpos:b}); }
      if(any&&nres>=2&&x.place<=5&&p>=11) add(p>25?"qjumpfar":"qjump",x.id,2.7+Math.min(p-11,15)*0.02,{pts:p});
      if(x.place<=10&&(R0.kind==="privateer"||/^privateer$/i.test(String(R0.bike||"")))) add("qpriv",x.id,2.2);
      if(x.place===1&&any&&nres>=1&&p===1) add("qred",x.id,1.9);
    });
    var t3=w.rows[2]; if(t3&&t3.gap<=(A.G.series==="mx"?500:250)) add("qclose",w.rows[0].id,1.7,{ids:[w.rows[0].id,w.rows[1].id,t3.id],gap:t3.gap});
    if(lastIn&&out1&&rider(lastIn.id)&&rider(lastIn.id).kind!=="human"&&out1.best>lastIn.best) add("qcut",lastIn.id,1.4,{gap:out1.best-lastIn.best});
    out.sort(function(a,b){ return b.w-a.w||(a.key<b.key?-1:1); }); return out;
  }
  function bookPos61(id){ try{ var b=memEnv().book(id); return b&&b.pos?b.pos:0; }catch(e){ return 0; } }
  function qStoryCtx61(who){   /* who: "you" = the people's own time, else the best story not told yet */
    return function(){
      var R=memRi(), w=q61(R), x=x61(), told=x.s[R]||{}; if(!w) return null;
      var L=qStories61(R).filter(function(z){ return !told[z.key]&&!!z.d.you===(who==="you")&&!(z.v==="qred"&&told.qclose)&&!(z.v==="qclose"&&(told.qred||z.d.ids.some(function(id){ return isHumanId(id)&&!pnFree(id); }))); });   /* (a person the headline has just named: another story) */
      if(who==="you") L.sort(function(a,b){ return (b.w-a.w)||(qRow61(w,a.id).place-qRow61(w,b.id).place); });
      var z=L[0]; if(!z) return null; var r0=qRow61(w,z.id), c=ctx61("quali",z.v), sl=c.slots;
      c.facts.rid=z.id; c.facts.named=z.d.ids?z.d.ids.slice():[z.id]; c.facts.qp=r0.place; c.facts.q={id:z.id,qp:r0.place,gap:z.d.gap!=null?z.d.gap:r0.gap,pts:z.d.pts||0,hpos:z.d.hpos||0,note:r0.note||""};
      riderSlots(sl,z.id); sl.qplace=ordV(r0.place); sl.qses=z.d.ses||null; if(z.d.pts) sl.ptsPlace=ordV(z.d.pts); if(z.d.hpos) sl.hpos=ordV(z.d.hpos);
      sl.qgap=gapSecV((z.d.gap!=null?z.d.gap:r0.gap)/1000);
      if(z.v==="qred") sl.red=nameRec(z.id).full;
      if(z.v==="qclose") ["last1","last2","last3"].forEach(function(k,i){ sl[k]=nameRec(z.d.ids[i]).last; });
      if(z.d.you) person61(c,z.id); else if(c.facts.named.some(isHumanId)){ c.human=true; c.nameAlways=true; }
      c.said=function(){ (x.s[R]=x.s[R]||{})[z.key]=1; x.s[R][z.v]=1; }; return full61(c);
    };
  }

  /* ---- the picks: the sheets are open; Wes's favorite (the rider he put first) and why ---- */
  function fanOpenCtx61(){ return function(){ var F=f61(); if(!F||F.locked||F.res) return null; var c=ctx61("picks","fopen"); if(F.bonus){ c.tags.fbonus=1; c.slots.bonus=ordV(F.bonus); c.facts.bonus=F.bonus; } return c; }; }
  function wesCtx61(){
    return function(){
      var R=memRi(), x=x61(), id=fav61("cal"); if(!id||x.w[R]) return null;
      var w=q61(R), row=qRow61(w,id), hum=isHumanId(id), vs=[], v="wplain", c, sl, d={};
      if(A.race&&A.rmap&&A.rmap.indexOf(id)<0) v="wgone";
      else if(hum) v="wyou";
      else {
        var res=resNow(), n=res.length, r1=res[n-1], r2=res[n-2], p1=r1?r1.cls.indexOf(id)+1:0, p2=r2?r2.cls.indexOf(id)+1:0, T=null; try{ T=QLM().track(A.G,id); }catch(e){ T=null; }
        if(row&&row.place===1) vs.push({v:"wqtop",w:2.6}); else if(row&&row.place<=5) vs.push({v:"whigh",w:1.7});
        if(T&&T.place===1&&T.year<A.G.year) vs.push({v:"where",w:2.3,y:T.year});
        if(r1&&r1.winner===id&&placeV(r1.city)) vs.push({v:"wlast",w:2.2});
        else if(p1>=1&&p1<=5&&p2>=1&&p2<=5) vs.push({v:"wform",w:2});
        if(redNow()===id) vs.push({v:"wred",w:1.6});
        vs.forEach(function(z){ z.w*=0.75+0.5*rnd(); }); vs.sort(function(a,b){ return b.w-a.w; }); if(vs[0]){ v=vs[0].v; d=vs[0]; }
      }
      c=ctx61("picks",v); sl=c.slots; c.facts.rid=id; c.facts.named=[id]; c.facts.pick={key:"cal",id:id,v:v}; riderSlots(sl,id);
      if(hum) person61(c,id);
      if(v==="wqtop"||v==="whigh"){ sl.qplace=ordV(row.place); if(row.gap) sl.qgap=gapSecV(row.gap/1000); c.facts.qp=row.place; c.facts.pick.gap=row.gap; }
      else if(v==="where"){ sl.hyear=V(String(d.y),yearWords(d.y)); c.facts.pick.y=d.y; }
      else if(v==="wlast"){ sl.lastCity=placeV(r1.city); c.facts.pick.city=r1.city; }
      else if(v==="wform"){ sl.placeA=ordV(p2); sl.placeB=ordV(p1); c.facts.pick.ab=[p2,p1]; }
      c.said=function(){ x.w[R]={id:id,v:v}; }; return full61(c);
    };
  }

  /* ---- BOTH CLASSES ON ONE RACE DAY (raceday.js): ONE announcer, one memory of the lines used (used, recent, said, showRing, usedRn stay shared so nothing repeats), and what belongs to a SEASON (names, hype, who was named,
     the clinch talk, the ledger of what was said, the night's facts, the rounds, the log of calls) is kept per season and swapped when the season of the race changes: "r5" is another man in the other class. Without MXWar.Day nothing is swapped. ---- */
  var CB={}, CBF=["names","hype","named","sit","mem","menv","night","rounds","dayLog"];
  function dayTwoPair(a,b){ try{ var D=MX.Day; return !!(D&&D.cur&&D.small&&(D.small(a)||D.small(b))); }catch(e){ return false; } }
  function bucketSwap(from,to){
    var r=A.race; if(r&&r.callLog&&r.callLog.length&&!r.flushed&&(!r.sid||r.sid===from)){ var DL=A.dayLog||(A.dayLog=[]); DL.push({ key:r.key, L:r.callLog }); if(DL.length>6) DL.shift(); r.flushed=true; }
    var b={}, n=CB[to]; CBF.forEach(function(f){ b[f]=A[f]; }); b.tkr=A.tk.rider; b.tkp=A.tk.pair; CB[from]=b;
    if(n){ CBF.forEach(function(f){ A[f]=n[f]; }); A.tk.rider=n.tkr; A.tk.pair=n.tkp; }
    else { A.names={}; A.hype={}; A.named={}; A.sit={party:!!(A.sit&&A.sit.party),lcqSaid:false,redHist:[],redSeen:-1,clinched:false}; A.mem=null; A.menv=null; A.night={key:"",set:{},cur:{}}; A.rounds={}; A.dayLog=[]; A.tk.rider={}; A.tk.pair={}; }
  }
  function setG(Gs){ var og=A.G; A.G=Gs; if(A.sid!==Gs.sid){ if(A.sid&&og&&dayTwoPair(og,Gs)) bucketSwap(A.sid,Gs.sid); else A.names={}; A.sid=Gs.sid; } }
  function withG(Gx,fn){ var og=A.G; if(!Gx||!og||Gx===og||Gx.sid===og.sid) return fn(); setG(Gx); try{ return fn(); } finally{ setG(og); } }
  function eveKeyOf(Gs){ try{ var D=MX.Day, e=D&&D.cur&&Gs?D.eve(Gs):null; return e&&e.key?String(e.key):""; }catch(x){ return ""; } }
  function dayProg(){ try{ var D=MX.Day, p=D&&D.cur?D.cur.program():null; return p&&p.some(function(x){ return x&&x.small; })?p:null; }catch(x){ return null; } }

  /* ---- the two screens before the round (game.js, firestick/games/mxwar.js: booth.phase("quali" | "picks" | "showend", {G})) ----  /* ---- the two screens before the round (game.js, firestick/games/mxwar.js: booth.phase("quali" | "picks" | "showend", {G})) ----
     The last race is over: nothing of it is in these lines. Chatter Less: the headline, the person's own time and the two picks; More: one story more. */
  function show61(kind,info){
    var Gs=info&&info.G, prev=null, less=o.chatter==="less";
    if(kind==="showend"){ dropQ(function(x){ return !!x.show&&(!(info&&info.keep)||x.ev==="fan_open"); }); return; }
    if(Gs&&A.G!==Gs) setG(Gs);
    if(!A.G||A.G.over) return;
    if(A.race){ if(A.race.ri===A.G.ri&&!A.race.done) return; A.race=null; A.R=null; A.rmap=null; }   /* (a race of this round is under way: the screens are long gone) */
    if(kind==="picks") dropQ(function(x){ return !!x.show&&x.ev==="quali_story"; });
    A.q.forEach(function(x){ if(x.show) prev=x; });
    function sh(ev,opt){ opt.pri=1; opt.budget=false; opt.ttl=opt.ttl||25; opt.after=prev?prev.id:null; opt.delay=prev?600:0; opt.due=A.now+(prev?0:900); var it=q(ev,opt); if(it){ it.show=1; prev=it; } }
    var ri=A.G.ri, x=x61(), sk=kind+"|"+ri; if(A.show61===sk+"|"+A.G.sid) return; A.show61=sk+"|"+A.G.sid;   /* (several people pick one after the other on one phone: the talk starts once) */
    if(kind==="quali"){ if(!q61(ri)) return;
      sh("quali_open",{role:"C",ctx:qOpenCtx61()}); if(!less) sh("quali_story",{role:"A",ctx:qStoryCtx61("")});
      if((A.G.humans||[]).length) sh("quali_story",{role:"any",ctx:qStoryCtx61("you")}); if(!less) sh("quali_story",{role:"any",ctx:qStoryCtx61("")}); if(o.chatter==="more") sh("quali_story",{role:"any",ctx:qStoryCtx61("")}); }
    else { if(!f61(ri)) return;
      if(!x.q[ri]&&!A.q.some(function(z){ return z.ev==="quali_open"; })) sh("quali_open",{role:"C",ctx:qOpenCtx61()});
      if(!less) sh("fan_open",{role:"any",ctx:fanOpenCtx61()}); sh("wes_pick",{role:"C",ctx:wesCtx61()}); sh("analyst_pick",{role:"A",ctx:pickCtx(false)}); }
  }
  /* the round's opening at the gate, in the place of Wes's second season story: the headline of the qualifying when nobody has heard it, else (not when that story is about a person) a fact about
     this real track */
  function open61(chain){
    var R=memRi(), x=x61();
    if(q61(R)&&!x.q[R]){ chain("quali_open",{role:"C",ctx:qOpenCtx61()}); return true; }
    var L=facts61().filter(function(f){ return f.open; }); if(!L.length) return false;
    try{ var m=memL(), s2=memOn()&&R>=1?MEM().second(A.G,R,memEnv(),m,m.claims[R]||{},null,{standingsSaid:true}):null; if(s2&&s2.kind==="you") return false; }catch(e){ if(o.debug) throw e; }
    chain("talk_place",{role:"any",pri:1,ttl:40,ctx:placeCtx61(L[Math.floor(rnd()*L.length)].id),alt:{ev:"season_story",role:"C",ctx:storyCtx("second")}}); return true;
  }

  /* ---- in a final: qualifying against the race now ---- */
  function qNow61(w,x,lap){   /* what a rider's qualifying says against his place now: {v, w} or null */
    var p=x.place, k=w.place; if(k>=12&&p<=6&&k-p>=8) return {v:"tqup",w:2+(k-p)*0.03}; if(k<=3&&p>=10) return {v:"tqdown",w:1.3}; if(k===1&&p===1&&lap>=3) return {v:"tqlead",w:1.1}; return null;
  }
  function topicQuali(rows,cl){
    var r=A.race, w; if(!r.isFinal||(r.lap|0)<2||!(w=q61(r.ri))) return null; var T=r.q61||(r.q61={}), best=null;
    if((r.q61n|0)>=(o.chatter==="less"?1:o.chatter==="more"?5:3)) return null;
    rows.forEach(function(x){ if(!racingRow(x)) return; var id=seatId(x.s), k=qRow61(w,id), z=k&&!k.extra?qNow61(k,x,r.lap):null; if(!z||T[id]||A.now-(A.tk.rider[id]||-1e9)<9000) return; if(isHumanId(id)&&!pnFree(id)) return; var sc=z.w*(0.85+0.3*rnd()); if(!best||sc>best.sc) best={s:x.s,id:id,v:z.v,sc:sc}; });
    if(!best) return null; var b=best;
    return {k:"quali",ev:"talk_quali",sc:1,fp:0,subj:[b.s],mark:function(){ T[b.id]=1; r.q61n=(r.q61n|0)+1; A.tk.rider[b.id]=A.now; },ctx:function(){
      var c2=rclock(), rw=c2!=null?liveRows(c2):null, x=rw&&rowOf(rw,b.s), k=qRow61(q61(r.ri),b.id), z=x&&racingRow(x)&&k?qNow61(k,x,r.lap):null; if(!z||z.v!==b.v) return null;
      var c=talkBase("quali",c2,rw), sl=c.slots; c.tags[b.v]=1; c.must=b.v; c.facts.v=b.v; riderSlots(sl,b.id); sl.qplace=ordV(k.place); sl.place=ordV(x.place);
      c.facts.rid=b.id; c.facts.named=[b.id]; c.facts.lp=x.place; c.facts.livePlace=x.place; c.facts.qp=k.place; if(isHumanId(b.id)) person61(c,b.id); c.story={kind:"battle",riders:[b.s]}; return full61(c); }};
  }
  /* ---- in a final: the sheets against the race now. Only after the drop (the sheets are closed), only what is on them; a person at most twice a race, the announcers' favorite once ---- */
  function sheet61(key){   /* what one sheet says now: [{v, slot, id, w}] */
    var r=A.race, F=f61(r.ri), s=F&&F.sheets[key], out=[]; if(!s||!s.p||s.skip) return out; var cl=rclock(), rows=cl!=null?liveRows(cl):null; if(!rows) return out;
    function row(id){ var k=(A.rmap||[]).indexOf(id); return k>=0?rowOf(rows,k):null; }
    var ok=0; s.p.forEach(function(id,i){ var x=id?row(id):null; if(!racingRow(x)) return; var p=x.place, w0=1.7-i*0.12;
      if(p===i+1){ ok++; out.push({v:"exact",slot:i+1,id:id,p:p,w:w0+0.7}); } else if(p<=5&&Math.abs(p-i-1)===1) out.push({v:"near",slot:i+1,id:id,p:p,w:w0}); else if(i<3&&p>=8) out.push({v:"bad",slot:i+1,id:id,p:p,w:w0-0.2}); });
    if(F.bonus&&s.b){ var y=row(s.b); if(racingRow(y)){ if(y.place===F.bonus) out.push({v:"bonusok",slot:F.bonus,id:s.b,p:y.place,w:2.1}); else if(Math.abs(y.place-F.bonus)<=2) out.push({v:"bonus",slot:F.bonus,id:s.b,p:y.place,w:1.2}); } }
    if(ok>=2) out.push({v:"count",slot:0,id:null,p:ok,w:2.2+ok*0.2});
    return out;
  }
  function topicPicks(rows,cl){
    var r=A.race, F; if(!r.isFinal||!r.gated||(r.lap|0)<3||r.lap>=r.len||!(F=f61(r.ri))||!F.locked) return null;
    if(o.chatter==="less"&&((r.p61n|0)>=1||A.now-lastEnd()<7000)) return null; if((r.p61n|0)>=(o.chatter==="more"?7:5)) return null;
    var T=r.p61||(r.p61={}), best=null, P=[];
    (A.G.humans||[]).forEach(function(h,k){ P.push({key:"h"+k,id:h}); }); if(!P.length) P.push({key:"you",id:null});
    P.forEach(function(p){ if((T[p.key]|0)>=2||(p.id!=null&&!pnFree(p.id))) return; var last=T["at"+p.key]||0; sheet61(p.key).forEach(function(z){ if(T[p.key+z.v+z.slot]||(z.id!=null&&(z.id===p.id||(isHumanId(z.id)&&!pnFree(z.id))))) return; var sc=z.w*(0.8+0.4*rnd())+(last?0:0.5); if(!best||sc>best.sc) best={key:p.key,you:p.id,z:z,sc:sc}; }); });
    if(!T.cal){ sheet61("cal").forEach(function(z){ if(z.slot!==1||z.v==="near"&&z.p>3||(isHumanId(z.id)&&!pnFree(z.id))) return; var v=z.p<=3?"wpgood":z.v==="bad"?"wpbad":null, sc=1.5*(0.8+0.4*rnd()); if(v&&(!best||sc>best.sc)) best={key:"cal",you:null,z:z,wv:v,sc:sc}; }); }
    if(!best) return null; var b=best, z0=b.z;
    return {k:"picks",ev:"talk_picks",sc:1,fp:0,subj:z0.id!=null?[(A.rmap||[]).indexOf(z0.id)]:null,mark:function(){ T[b.key]=(T[b.key]|0)+1; T["at"+b.key]=A.now; T[b.key+z0.v+z0.slot]=1; r.p61n=(r.p61n|0)+1; },ctx:function(){
      var z=sheet61(b.key).filter(function(y){ return y.v===z0.v&&y.slot===z0.slot&&y.id===z0.id&&(z0.v!=="count"||y.p>=2); })[0]; if(!z||(b.wv==="wpgood"&&z.p>3)||(z.id!=null&&isHumanId(z.id)&&!pnFree(z.id))) return null;   /* (a person who was just named: "my favorite, the leader, is first" says nothing) */
      var c2=rclock(), rw=liveRows(c2), c=talkBase("picks",c2,rw), sl=c.slots, v=b.wv||(b.key==="you"?"tpw":"tp")+z.v; if(b.key==="you"&&(z.v==="bonus"||z.v==="bonusok")) return null;
      c.tags[v]=1; c.must=v; c.facts.v=v; c.facts.sheet={key:b.key,slot:z.slot,id:z.id,p:z.p,v:z.v}; c.facts.named=[];
      if(z.id!=null){ riderSlots(sl,z.id); delete sl.you; c.facts.rid=z.id; c.facts.named.push(z.id); c.facts.lp=z.p; c.facts.livePlace=z.p; sl.place=ordV(z.p); if(isHumanId(z.id)) c.human=true; else c.tags.pr=1; c.story={kind:"battle",riders:[(A.rmap||[]).indexOf(z.id)]}; }
      else sl.okN=cntV(z.p,"rider","riders");
      if(z.v==="bonus"||z.v==="bonusok") sl.bonus=ordV(z.slot); else if(z.slot) sl.slot=ordV(z.slot);
      if(b.you!=null){ person61(c,b.you); c.facts.named.push(b.you); }
      return full61(c); }};
  }
  /* ---- after the round: whose sheet was the best ---- */
  function best61(ri){
    var F=f61(ri), rs=F&&F.res; if(!rs||!rs.best||!rs.byKey[rs.best]||!(rs.byKey[rs.best].pts>0)) return null;
    var k=rs.best, b=rs.byKey[k], pts=b.pts, ex=b.x|0, n=0, i, s=F.sheets[k], hid=/^h\d+$/.test(k)?(A.G.humans||[])[+k.slice(1)]:null; for(i in rs.byKey) if(rs.byKey[i].pts===pts) n++;
    return function(){
      var v=n>1?"fbtie":hid!=null?(ex>=6?"fbperfect":"fbyou"):k==="cal"?"fbwes":k==="bram"?"fbhutch":k==="you"?"fbwatch":"fbfan", c=ctx61("fan_best",v), sl=c.slots;
      sl.ptsN=cntV(pts,"point","points"); c.facts.best={ri:ri,key:k,pts:pts,x:ex,n:n}; if(ex>=2){ c.tags.fbx=1; sl.exN=cntV(ex,"rider","riders"); } if(v==="fbfan"){ sl.fan=nameV(s.name); if(!sl.fan) return null; }
      if(v==="fbyou"||v==="fbperfect"){ person61(c,hid); c.facts.named=[hid]; c.nameAlways=true; }
      c.story={kind:"podium"}; return c;
    };
  }

  /* ---- the real places (places.js) ---- */
  function facts61(){ var P=PLC(), Gs=A.G, cal=Gs&&Gs.cal[memRi()]; if(!P||!cal||Gs.series!=="mx") return []; var key=P.forVenue(cal.venue); if(!key) return []; var told=x61().pl; return P.facts(key,Gs.year).filter(function(f){ return told[f.id]==null; }); }
  /* a fact's context; when Wes has said it and it has an answer (then), the same context asked again (the follow-up) is Hutch's answer */
  function placeCtx61(id){
    var r0=A.race, done=false;
    return function(){
      var P=PLC(), Gs=A.G, x=x61(), R=memRi(), f=P.get(id), ans=done; if(ans){ f=f&&f.then?P.facts(f.place,Gs.year).filter(function(z){ return z.id===f.then||(f.id==="bc_henry"&&z.id==="bc_96"); })[0]:null; }
      if(!f||x.pl[f.id]!=null||!(f.y<+Gs.year)) return null;
      var r=A.race||r0; if(r&&(r.placeN|0)>=2) return null;
      var c=ctx61("place","pl_"+f.id), sl=c.slots, k; if(!ans) c.tags.nf=1; else c.must="fol";
      sl.c125=V("125","one twenty-five"); sl.c250=V("250","two-fifty"); sl.c500=V("500","five hundred"); for(k in (f.n||{})) sl[k]=nameV(f.n[k]); for(k in (f.s||{})) sl[k]=V(f.s[k][0],f.s[k][1]);
      c.facts.topic="place"; c.facts.place=undefined; delete c.facts.place; c.facts.fact={id:f.id,at:f.at||null,ans:ans}; if(A.race&&A.race.gated){ var cl=rclock(), rows=cl!=null?liveRows(cl):null, ld=rows&&rows.filter(racingRow)[0]; if(ld){ c.facts.fact.f=ld.pr>=1?+(ld.pr-Math.floor(ld.pr)).toFixed(3):null; if(f.at) c.story={kind:"leader",riders:[ld.s]}; } }
      c.said=function(){ x.pl[f.id]=R; if(r){ r.placeN=(r.placeN|0)+1; r.placeAt=A.now; } done=true; };
      return c;
    };
  }
  function topicPlace(rows,cl){
    var r=A.race; if((r.lap|0)<1||(r.placeN|0)>=2||A.now-(r.placeAt||-1e9)<90000) return null; var L=facts61(); if(!L.length) return null;
    var ld=rows.filter(racingRow)[0], f=ld&&ld.pr>=1?ld.pr-Math.floor(ld.pr):-1, hill=L.filter(function(z){ return z.at&&f>=z.at[0]&&f<=z.at[1]; })[0];
    if(!hill&&(r.lap<2||r.lap>=r.len-1||A.now-lastEnd()<1200)) return null;
    var pl=x61().pl, z=hill; if(!z){ var Q=L.filter(function(y){ return !y.at&&(!y.only||(y.L.some(function(t){ return t.split("|")[1]==="nf"; })&&PLC().list[y.place].some(function(u){ return u.then===y.id&&pl[u.id]!=null; }))); });   /* (an answer that never came, Hutch was cut off: told later on its own) */
      if((r.placeN|0)===1&&L.some(function(y){ return y.at; })&&r.lap<r.len*0.6) return null; z=Q.length?Q[Math.floor(rnd()*Q.length)]:null; }   /* (a race with a famous hill keeps its second one for it) */
    if(!z) return null; var pair=!!z.then&&(r.placeN|0)===0;
    return {k:"place",ev:"talk_place",sc:hill?7:1,role:pair?"C":"any",fp:pair?1:0,ctx:placeCtx61(z.id),mark:function(){}};
  }

  /* ---- 15. brief 95 B: THE RIVALRIES (rivals.js; the CEO: "real competition between any 2 riders"): on the gate (rivalGate, onRace) and when the two are right behind each other on the track. One fact out of the book a
     line, each told once a round (a final may bring up a heat's pair again, with something else); a pair at most twice a race, three such calls a race. Only what happened in the game's own races ---- */
  function rivOn(){ var V=RIV(), Gs=A.G; return V&&Gs&&Gs.rv&&V.on(Gs)?V:null; }
  function rivTold(a,b){ var r=A.race, rc=(r&&r.rc)||{}, m=rc.rvTold||(rc.rvTold={}), k=a<b?a+"|"+b:b+"|"+a; return m[k]||(m[k]={}); }
  /* the same two are on every gate all season: a fact that was told is not told again for the next three rounds (a new score, a new fall is a new fact) */
  function rivSaid(P,q,mark){ var m=A.rvSaid||(A.rvSaid={}), k=P.a+"|"+P.b+"|"+q[0]+"|"+q[2].join("."), n=A.G.year*100+A.G.ri; if(mark) m[k]=n; return m[k]!=null&&Math.abs(n-m[k])<4&&n!==m[k]; }
  function rivalGate(){
    var V=rivOn(), r=A.race; if(!V||!r||!A.rmap) return null; var best=null;
    V.top(A.G,12,{ids:A.rmap,min:V.K.tell}).forEach(function(P){ if(!rivalFacts(V,P).some(function(q){ return !rivSaid(P,q); })) return; var h=V.heat(P), hum=isHumanId(P.a)||isHumanId(P.b), sc=h+(hum?0.3:0)-(rivTold(P.a,P.b).gate?1:0); if(!best||sc>best.sc) best={P:P,h:h,hum:hum,sc:sc}; });
    if(!best||(rivTold(best.P.a,best.P.b).gate&&!r.isFinal)) return null; return best;
  }
  /* what can be said of a pair, the best first: [variant, slots] */
  function rivalFacts(M,P){
    var Gs=A.G, out=[], n=function(id){ return nameRec(id); }, cn=Gs.cal[Math.min(Gs.ri,Gs.cal.length-1)]||{}, here=cn.city||cn.venue||"";
    M.reasons(Gs,P).forEach(function(e){ if(e[2]===Gs.year&&(e[3]===Gs.ri+1||e[4]===here)) return;   /* (from an earlier race of this same day, or of this year's first visit to this city: "in Tampa" said in Tampa is nobody's English) */
      var w=e[1]===1?P.b:P.a, x=e[1]===1?P.a:P.b, old=e[2]!==Gs.year, d={rvCity:placeV(e[4]),rvYear:V2(e[2])}, v=null; if(e[1]>=0){ d.last=n(w).last; d.otherLast=n(x).last; }
      if(e[0]==="dn") v=old?"dny":"dn"; else if(e[0]==="t1") v=old?null:"t1"; else if(e[0]==="ti"){ v="ti"; d.rvPtsN=cntV(e[5],"point","points"); if(!(e[5]>0)) v=null; } else if(e[0]==="ll") v=old?"lly":"ll"; else if(e[0]==="tr") v=old?null:"tr"; else if(e[0]==="sw"){ v=old?"swy":"sw"; d.timesN=cntV(e[5],"time","times"); }
      if(v&&!out.some(function(q){ return q[0]===v; })) out.push([v,d,e.slice()]); });
    var a=P.w[0], b=P.w[1], hi=Math.max(a,b), lo=Math.min(a,b), sc={rvScore:V(hi+" to "+lo,words(hi)+" to "+words(lo)),rvFightsN:cntV(P.n,"battle","battles")};
    if(P.n>=3&&hi>lo){ sc.leadLast=n(a>b?P.a:P.b).last; out.push(["score",sc,[a,b]]); } else if(P.n>=4&&hi===lo) out.push(["level",sc,[a,b]]);
    if(P.y[0]<Gs.year) out.push(["since",{sinceYear:V2(P.y[0])},[P.y[0]]]);
    return out;
  }
  function V2(y){ return V(String(y),yearWords(y)); }
  /* seats: null = on the gate; [ahead, behind] = on the track right now */
  function rivalCtx(q,seats){
    return function(){
      var V=rivOn(); if(!V||!A.race) return null; var P=q.P, told=rivTold(P.a,P.b), L=rivalFacts(V,P), c, sl, t, pick=null, i, ia=P.a, ib=P.b, a=null, b=null;
      if(seats){ var cl=rclock(), rows=cl!=null?liveRows(cl):null; if(!rows) return null; a=rowOf(rows,seats[0]); b=rowOf(rows,seats[1]); if(!racingRow(a)||!racingRow(b)) return null; if(a.place>b.place){ var z=a; a=b; b=z; }
        if(b.place!==a.place+1||b.int==null||b.int>1.6) return null; ia=seatId(a.s); ib=seatId(b.s); if(!told["meet@"+A.race.key]) L.unshift(["meet",{},[]]); }
      for(i=0;i<L.length&&!pick;i++) if(!told[L[i][0]+(L[i][0]==="meet"?"@"+A.race.key:"")]&&(L[i][0]==="meet"||!rivSaid(P,L[i]))) pick=L[i];
      if(!pick) return null;
      c=baseCtx(); sl=c.slots; t=c.tags; ["last","otherLast"].forEach(function(k){ delete sl[k]; });
      sl.aLast=nameRec(ia).last; sl.bLast=nameRec(ib).last; for(var k in pick[1]) sl[k]=pick[1][k];
      if(a){ sl.place=ordV(a.place); c.facts.seats=[a.s,b.s]; c.facts.places=[a.place,b.place]; c.facts.gapS=b.int; c.facts.livePlace=a.place; c.story={kind:"battle",riders:[a.s,b.s]}; }
      t[pick[0]]=1; c.must=pick[0]; c.facts.ev=seats?"rival_meet":"rival_gate"; c.facts.named=[ia,ib]; c.facts.rival={a:P.a,b:P.b,v:pick[0],e:pick[2]};
      if(isHumanId(ia)||isHumanId(ib)) c.human=true;
      c.done=function(){ told[pick[0]+(pick[0]==="meet"?"@"+A.race.key:"")]=1; if(!seats) told.gate=1; if(pick[0]!=="meet") rivSaid(P,pick,true); };
      return c;
    };
  }
  function topicRival(rows,cl){
    var V=rivOn(), r=A.race, R=A.R; if(!V||!r||!R||!R.tm||!R.tm.rv||!R.tm.rv.length||(r.rvN|0)>=3||!(cl>=V.K.open)) return null; var best=null, m=r.rvAt||(r.rvAt={});
    R.tm.rv.forEach(function(x){ if(x[2]<V.K.tell) return; var a=rowOf(rows,x[0]), b=rowOf(rows,x[1]); if(!racingRow(a)||!racingRow(b)||Math.abs(a.place-b.place)!==1) return; var f=a.place<b.place?a:b, s=f===a?b:a; if(s.int==null||s.int>1.2) return;
      var key=x[0]+"|"+x[1], at=m[key]; if(at&&(at[0]>=2||A.now-at[1]<150000)) return; var hum=isHumanSeat(a.s)||isHumanSeat(b.s); if(!hum&&f.place>10) return;   /* (as the line on the screen: two others only in the top ten, a person's own rival anywhere) */
      var sc=x[2]+(hum?0.4:0)-Math.min(f.place,15)*0.02; if(!best||sc>best.sc) best={sc:sc,key:key,f:f.s,s:s.s,ids:[seatId(x[0]),seatId(x[1])]}; });
    if(!best) return null; var P=V.pair(A.G,best.ids[0],best.ids[1]); if(!P) return null;
    return {k:"rival",ev:"rival_meet",sc:1+best.sc,fp:0.6,ctx:rivalCtx({P:P},[best.f,best.s]),subj:[best.f,best.s],mark:function(){ m[best.key]=[(m[best.key]?m[best.key][0]:0)+1,A.now]; r.rvN=(r.rvN|0)+1; A.tk.pair[Math.min(best.f,best.s)+"|"+Math.max(best.f,best.s)]=A.now; }};
  }

  /* ---- the choice: the race topics first (higher weight, shorter rest), the context ones when the race has been told. In the closing laps (and
     with Chatter Less) the talk is the race: the context comes only after every race topic has failed (with Chatter Less, after 10 s of quiet).
     The review: the closing laps went silent for up to 52 s when the person was winning by a margin; the CEO, 2026-10-18: "talk the entire time,
     even if they got to bring up history. But it should be talking about the race itself" ---- */
  var TOPICS=[["rival",topicRival,13,40000,1],["open",topicOpen,9,6000,1],["battle",topicBattle,10,7000,1],["you",topicYou,9,13000,1],["leader",topicLeader,8,17000,1],["crash",topicCrash,7.5,18000,1],
    ["laps",topicLaps,6,22000,1],["recap",topicRecap,5.5,24000,1],["top5",topicTop5,5.5,30000,1],["points",topicPoints,5,40000,1],["stats",topicStats,4.5,40000,1],["pack",topicPack,4,28000,1],
    ["memory",topicMemory,4,45000,0],["season",topicSeason,3.6,26000,0],["rider",topicRider,3.2,34000,0],["colour",topicColour,2.6,34000,0],["venue",topicVenue,1.1,140000,0],["series",topicSeries,1,190000,0]];
  TOPICS.push(["quali",topicQuali,4.8,45000,1],["picks",topicPicks,4.6,55000,1],["place",topicPlace,2.4,80000,0]);   /* [fix61] */
  var TCAP={leader:75000,laps:120000};   /* ms of the race clock a talk line of the topic (talkCands) */
  function youOver(){ var r=A.race, ck=rclock(); return !!(r&&ck!=null&&(r.youTalkN|0)>=Math.floor(ck/90000)+1); }
  function talkCands(rows,cl){
    var r=A.race, t=A.now, out=[], late=r.lap>=r.len-1, less=o.chatter==="less", tk=A.tk, quiet=t-lastEnd();
    /* the context (season, history, colour) gets about one talk line in five: more when it has been quiet for a while, none in a row */
    var rk=tk.recentK||[], ctxShare=rk.length?rk.filter(function(x){ return !x; }).length/rk.length:0, ctxBoost=(t-tk.ctxAt>35000&&ctxShare<0.2)?3:1;
    TOPICS.forEach(function(T){
      var k=T[0], race=T[4], fb=false;
      if(!race&&(late||less)){ if(less&&quiet<10000) return; fb=true; }   /* a fallback: tried only after every race topic */
      if(!rows&&k!=="colour"&&k!=="pack") return;
      var el=t-(tk.at[k]||-1e9), x=el/T[3], f=x>=1?Math.min(1.8,1+(x-1)*0.3):0.06+0.22*x*x;
      if(!race){ if(t-tk.ctxAt<18000) f*=0.25; else f*=ctxBoost; }
      var cd=null; try{ cd=T[1](rows||[],cl); }catch(e){ if(o.debug) throw e; cd=null; }
      if(!cd) return;
      var tw=TR?TR.weigh(k,cd):1; if(!tw) return;
      if(cd.now&&f<1) f=1;   /* news of this second (a new fastest lap): not held back because the topic was heard a moment ago */
      cd.k=k; cd.race=race; cd.fb=fb; cd.score=T[2]*f*(cd.sc||1)*(0.8+0.4*rnd())*tw;
      { var bm6=BMM(); if(bm6){ cd.score*=bm6.topicW(k); if(k==="battle"){ var sh6=bm6.shape(), ck6=rclock(); if(ck6!=null&&(r.battleN|0)>ck6/(sh6&&sh6.calm?40000:33000)+2){ cd.score*=0.12; if(rnd()<0.75) return; } } } }   /* number 41: tonight's likes; about 45 fight lines a race, not 84 */
      if(TCAP[k]&&!tk.relax&&!(TR&&TR.closing())){ var ck7=rclock(), nk7=(r.topN&&r.topN[k])|0; if(ck7!=null&&nk7>ck7/TCAP[k]+2){ cd.score*=0.1; if(rnd()<0.8) return; } }   /* (2026-12-27) a long race outruns a topic's lines: the leader about once in 75 s of racing, the lap times once in 2 minutes (a moto said the leader 34 times from 111 lines, and the next moto said them again); the last laps are the front's own */
      if(PIC&&cd.subj&&cd.subj.length&&!PICFREE.test(cd.ev||"")){ var q9=2; try{ q9=PIC.reach(cd.subj); }catch(e){} if(q9<1) return; if(q9>=2) cd.score*=1.6; }   /* (the calm cameraman: talk about what the picture shows or the camera can take now; a line it could not show would only be dropped) */
      if(cd.sig&&tk.sigAt&&tk.sigAt[cd.sig]!=null&&t-tk.sigAt[cd.sig]<45000) cd.score*=0.3;   /* the same fact again inside 45 s: only when there is nothing fresher */
      if(cd.subj&&cd.subj.some(function(s){ return isHumanSeat(s)&&pnRest(seatId(s)); })) cd.score*=0.35;   /* mxann4: the person was just talked about: the race around him first (the CEO: "saying my name a lot") */
      if(k==="you"&&youOver()) cd.score*=0.3;   /* (2026-12-27) the person's talk about once in 90 s of racing: the fresh-first talk gave it half as much again, and every one of those words is said with the same name */
      out.push(cd);
    });
    /* mxann4 (plan 6): a fresh memory line takes the context's turn: the book history and the colour give way to it, and behind its pace (fewer
       lines than one per 3 minutes of the race clock allows) it scores like the best context topic at least */
    var memC=null; out.forEach(function(c){ if(c.k==="memory") memC=c; });
    if(memC){ var ctxBest=0; out.forEach(function(c){ if(c!==memC&&!c.race){ ctxBest=Math.max(ctxBest,c.score); c.score*=0.3; } });
      var rr=A.race, clk=rclock(), per=180000/((o.speed==="fast"?0.7:1)*(o.chatter==="more"?1.3:1));
      if(rr&&clk!=null&&(rr.memN|0)<Math.floor(clk/per)) memC.score=Math.max(memC.score,ctxBest*1.2,memC.score*1.6); }
    { var hn2=A.homeN||{}, rr=A.race; out.forEach(function(c){ if(!c.subj||!c.subj.length||!rr) return; var early=rr.len>0&&rr.lap<=Math.max(1,Math.ceil(rr.len*0.4)); c.subj.forEach(function(s){ if(isHumanSeat(s)&&(hn2[s]|0)<2&&!homeAgain([s])) c.score*=(hn2[s]|0)===0&&early?5:3; }); }); }   /* E1: every rider steered from home is named at least twice in a race, the first time in the first 40 % (the score of a line about him is lifted until he has been; the line is a true topic of the moment and the story brings the camera to him) */
    if(PIC) out.forEach(function(c){ if(!c.subj||!c.subj.length||ANYPIC.test(c.ev||"")) return; var q=1; try{ q=PIC.reach(c.subj.slice(0,2)); }catch(e){ q=1; } c.score*=q>=2?3:q===1?0.75:0.05; });   /* E1 (v131): he talks about what he sees: the riders in the picture first, those the camera cannot show last */
    if(REC&&CF) CF.talkW(out);   /* (2026-12-28) the fight in the picture before a list; no third fact in a row (callflow.js) */
    out.sort(function(a,b){ return (a.fb?1:0)-(b.fb?1:0)||b.score-a.score; });
    return out;
  }
  /* the event lines that already said a topic's facts count as that topic (no "the lead is 2.1 s" right after the order read said it) */
  var TOPIC_OF={running_order:"top5",first_lap_order:"top5",halfway:"leader",laps_to_go:"leader",lead_battle:"leader",runaway:"leader",clock:"leader",white_flag:"leader",last_lap_lead:"leader",
    you_up:"you",you_down:"you",bubble:"you",crash_remount:"crash",crash_pile:"crash",crash_out:"crash",multi_crash:"crash"};
  /* the next lap's cards on the commentator's clock (the leader at the line, less the 350 ms the page turns them early); null when unknown */
  /* when the winner will be at the flag, on the last lap: the talk is over by then and the call finds the floor free */
  function flagEta(){ var r=A.race, c=rclock(), rows=c!=null?liveRows(c):null, pc=pageClock(); if(!r||r.lap<r.len||!lapsKnown()||!rows||!rows[0]||rows[0].pr==null||!(r.lapS>0)) return null; var Ln=A.R.tm&&A.R.tm.Lf>0?A.R.tm.Lf:A.R.tm&&A.R.tm.L>0?A.R.tm.L:r.len; return A.now+Math.max(0,Ln-rows[0].pr)*r.lapS*1000/(pc&&pc.rate>0?pc.rate:1)-250; }
  function lapEndAt(){ var r=A.race, R=A.R, T=TMm(); if(!T||!r||!r.gated||r.lap<1) return null; if(r.flagged) return r.flagAt||null; if(r.lap>=r.len) return flagEta(); if(R.tm.k<r.lap) return null; var tl=T.leaderLine(R,r.lap); return tl==null?null:screenAt(tl)-350; }
  function talkOK(){
    var r=A.race; if(!(r&&r.gated&&!r.sim&&!A.paused&&!r.sideways&&A.R)) return false;
    if(r.skipped||r.left) return false;   /* brief 106 (the CEO: "After the race, the announcers keep talking about the race. It's already over."): skipped to the finish, or the page has gone on: flagAt (the checkered moment as it was expected) says nothing any more */
    if(r.flagged) return A.now<(r.flagAt||0)-1500;   /* the flag is decided as the last lap STARTS: that lap is talked through, up to the checkered call */
    return !r.done&&!A.R.over;
  }
  function talkGapMs(){
    var lo=1000, hi=2500; if(o.chatter==="less"){ lo=5200; hi=8200; } else if(o.chatter==="more"){ lo=600; hi=1500; }
    var r=A.race, b=Math.max(1,r.lap|0), real=(b===1&&r.fl>0?r.fl:r.lapS)*1000, scr=lapLen(b), k=real>0&&scr<real*0.9?Math.max(0.3,scr/real):1;
    var bm7=BMM(), sh7=bm7&&bm7.shape(), gk=1, extra=0; if(sh7){ gk=sh7.gapK; if(rnd()<sh7.quiet) extra=2000+rnd()*3000; }   /* number 41: busy or calm; now and then the bikes are heard (2 to 5 s) */
    var ms=Math.round((lo+rnd()*(hi-lo))*k*gk+extra); return TR&&o.chatter!=="more"&&o.chatter!=="less"?TR.breath(ms,rnd):ms;   /* truth.js: a little more room in the middle, the voices the end (Chatter Less keeps its own long gaps, More its short ones) */
  }
  function talk(){
    if(!talkOK()) return false;
    if(REC&&A.q.some(function(x){ return x.ev==="gate_drop"; })) return false;   /* (number 28: the gate has just dropped and its call is a second away: nobody says "Look at them go!" before it) */
    if(A.q.some(function(x){ return x.picW&&(x.talk||!/^(crash_|multi_crash)/.test(x.ev||"")&&x.q2!==0)&&A.now<x.exp-300&&A.now-x.picW<3000; })) return false;   /* (a line waits for its picture: for 3 s the talk comes after it; a fall that waits for its replay, or a call the camera could not take when it asked, holds nothing back) */
    var t=A.now, tk=A.tk;
    if(t<tk.wait) return false;
    if(tk.gap==null) tk.gap=talkGapMs();
    var gapNow=tk.gap, bigSoon=nextBigAt(t); if(isFinite(bigSoon)&&bigSoon-lastEnd()<7000) gapNow=Math.min(gapNow,600);   /* a big call or the next cards are near: start sooner, so a line fits before them */
    if(t<lastEnd()+gapNow) return false;
    var nd=nextDue(t); if(nd&&nd.due-t<1200&&!(nd.pri<=1&&t-lastEnd()>=5000)) return false;   /* a call is about to come: it has the floor (2026-12-28: a read of the order that may not even be said does not hold a pause of 5 s past 7) */
    var n3=nextDue(t,3), room=n3?n3.due-t-300:Infinity;      /* a talk line ends before the next interrupt, or that call would cut it */
    /* the next lap's cards turn as the leader reaches the line (a war there is a call that cuts a talk line): a talk line should end before it */
    var lapEnd=lapEndAt();
    if(lapEnd!=null&&lapEnd-t<900&&lapEnd-t>-500) return false;   /* the next cards (or the flag) are a moment away: they have the floor */
    if(lapEnd!=null&&lapEnd>t) room=Math.min(room,lapEnd-t-300); else lapEnd=null;
    var bigAt=n3?n3.due:Infinity; if(lapEnd!=null&&lapEnd<bigAt) bigAt=lapEnd;
    var fit=room+700;   /* a line may end up to 0.7 s after the next call is due: that call waits for it (a line with under 0.9 s left is never cut) */
    if(lapEnd!=null&&A.race.lap>=A.race.len) fit=room;   /* (2026-12-28) but not over the flag: on the last lap a talk line ends before the winner is home */
    if(XC&&XC.talk(t,room)){ tk.gap=null; tk.n++; return true; }   /* (2026-12-28) the two of them about what is happening (exchanges.js) */
    var cl=rclock(), rows=cl!=null?liveRows(cl):null, short=null;
    function said(cd,it){ if(TR) TR.told(cd.k,cd); tk.at[cd.k]=t; if(!cd.race) tk.ctxAt=t; tk.gap=null; tk.n++; if(cd.mark) cd.mark(); tk.emptyRun=it&&it.pre&&it.pre.out&&it.pre.out.refs&&it.pre.out.refs.length?0:(tk.emptyRun|0)+1;
      if(cd.k==="you"&&A.race) A.race.youTalkN=(A.race.youTalkN|0)+1; if(A.race){ var tn9=A.race.topN||(A.race.topN={}); tn9[cd.k]=(tn9[cd.k]|0)+1; }
      { var rf0=it&&it.pre&&it.pre.out&&it.pre.out.refs&&it.pre.out.refs[0]; if(rf0){ tk.subjRun=tk.subjLast===rf0.id?(tk.subjRun|0)+1:1; tk.subjLast=rf0.id; } }
      (tk.recentK=tk.recentK||[]).push(!!cd.race); if(tk.recentK.length>10) tk.recentK.shift();
      if(cd.sig) (tk.sigAt=tk.sigAt||{})[cd.sig]=t; return true; }
    function drop(it){ A.q=A.q.filter(function(x){ return x!==it; }); }
    /* (2026-12-27, the owner: "there's too much repeating. Every single race should be different."): the talk first looks for a topic whose line now is made of
       phrases not heard in the last 5 races (booth-memory.js), and only then takes the best line heard lately: a topic that is said out (the top-five read
       has a dozen lines the recording can say, and was read ten times a race) gives way to the topics with fresh words */
    var fresh1=false, stale=[];
    function staleLine(cd,pre){ var bm=BMM(); if(!bm||!pre.out||!EV[cd.ev]) return false; var tx=tplText(pre.out.tpl), rn=A.usedRn[pre.out.tpl], tr=tx?bm.tierOf(cd.ev,pre.role,tx):0; if(tr<3&&rn!=null&&bm.races()-rn<=2) tr=3; if(tr<3&&(tk.emptyRun|0)>=2&&!(pre.out.refs&&pre.out.refs.length)) tr=3; if(tr<4&&(tk.subjRun|0)>=3&&pre.out.refs&&pre.out.refs[0]&&pre.out.refs[0].id===tk.subjLast) tr=4; if(tr<3&&cd.k==="you"&&youOver()) tr=3; cd.stT=tr; var ag=tx&&bm.ageOf?bm.ageOf(cd.ev,pre.role,tx):99; if(rn!=null) ag=Math.min(ag,bm.races()-rn); cd.stA=ag; cd.stR=tx&&bm.recentOf?bm.recentOf(cd.ev,pre.role,tx):0; return tr>=3; }   /* (a fourth talk line in a row about the same man waits too: a review heard "Hill" eleven times running) */   /* (and a third line in a row that names nobody: a review heard five such fillers in a row) */   /* (or the very template in the last 2 races: a read of places only, "{p4} in fourth, {p5} in fifth", has no phrase the memory ages) */
    function staleOK(cd){ var qt=t-lastEnd(), w=TR&&TR.closing()?(cd.stT>=4?3000:1500):(cd.stT>=4?6400:cd.stA<=2?6000:5500), nc; cd.fitTo=null; if(qt>=w) return true;
      if(qt>=3500&&(nc=nextDue(t,2))&&nc.due-lastEnd()>6800&&nc.due<lastEnd()+w+3000){ cd.fitTo=nc.due-t-300; return true; } return false; }   /* (2026-12-28) a call is coming, and the pause would run past 7 s before the waiting ends: a line heard lately now, if it ends before the call */   /* (2026-12-28) words of the last two races wait 6 s */   /* a line heard in the last races waits 5.5 s for news (2026-12-27: was 4.5 s; a moto filled every pause with words of the race before), one heard in this race 6.4 s (was 7 s: no pause over 7 s) (the last two laps: 1.5 s and 3 s) */
    var held=null;   /* mxann4: the talk lines that would refer to a person talked about in the last PN_REST: tried after the other RACE topics, before the
                        context (the race keeps its share of the talk) */
    function restHeld(pre){ return ((pre&&pre.out&&pre.out.refs)||[]).some(function(x){ var R=rider(x.id); return !!(R&&R.kind==="human"&&pnRest(x.id)); }); }
    function tryList(list){
      for(var i=0;i<list.length;i++){
        if(held&&held.length&&!list[i].race&&list[i].k!=="memory"){ var hq=held; held=[]; if(tryList(hq)) return true; }   /* the person's lines held back come before the context (the season memory keeps its place: it is about the riders in focus) */
        var cd=list[i], it=q(cd.ev,{pri:0,role:cd.role||"any",ctx:cd.ctx,ttl:4,budget:false,story:cd.story||null,followP:cd.fp||0,subj:cd.subj||null});
        if(!it) continue;
        it.talk=cd.k;
        var pre=inRace(it,function(){ return prepare(it); });
        if(!pre){ dropN("none"); drop(it); continue; }
        if(fresh1&&!cd.now&&staleLine(cd,pre)){ dropN("stale"); stale.push(cd); drop(it); continue; }   /* (news of this second is said in any words) */   /* (2026-12-27) its line was heard in the last 5 races: another topic's fresh line first */
        if(cd.fitTo!=null){ var ft=cd.fitTo; cd.fitTo=null; if(pre.est>ft){ dropN("long"); drop(it); continue; } }   /* (2026-12-28: a line that ends before the coming call) */
        if(pre.est>fit){ dropN("long"); if(!short||pre.est<short.pre.est) short={cd:cd,pre:pre,ev:cd.ev}; drop(it); continue; }
        if(PIC&&!picOK(pre,ANYPIC.test(cd.ev||""))){ dropN("picture"); drop(it); continue; }   /* E1: a line whose riders the picture cannot show is not begun */
        if(held&&!cd.held&&restHeld(pre)){ cd.held=true; held.push(cd); drop(it); continue; }   /* mxann4: he was just talked about: the race around him first */
        it.pre=pre;
        if(pre.role==="A"&&throwFirst(cd,it,pre)) return said(cd,it);   /* mxann4: Wes hands over to Hutch first, now and then */
        if(emit(it)) return said(cd,it);
        drop(it);
      }
      return false;
    }
    /* mxann4 (the CEO, 2026-10-19 evening: "more natural"): a two-man booth hands over. Before Hutch's analysis of a settled topic (the race so far, lap
       times, the numbers, a crash told later, the season, the earlier rounds, a rider's history, the track, the venue, the series: facts that stay true
       for the two seconds the hand-over takes) Wes throws to him by name ("Hutch, what are the lap times telling you?") and Hutch's line is the
       answer (it follows the throw, and is dropped with it if anything comes between). At most every 180 s (Chatter More 120 s, Less never), never
       75 s after another hand-off, never in the closing laps, never when the two lines would not fit before the next call. */
    function throwFirst(cd,it,pre){
      var r=A.race, TH={recap:"thRecap",laps:"thLaps",stats:"thStats",crash:"thCrash",season:"thSeason",memory:"thMemory",rider:"thRider",colour:"thColour",venue:"thVenue",series:"thSeries"};
      if(!r||!TH[cd.k]||o.chatter==="less"||r.lap<2||r.len-r.lap<Math.max(2,Math.round(r.len*0.15))) return false;
      if(((pre.ctx&&pre.ctx.facts&&pre.ctx.facts.mem)||[]).some(function(x){ return /^live\|/.test(x.k); })) return false;   /* a live place against the season is said the moment it is true */
      if(t-(tk.throwAt!=null?tk.throwAt:-1e9)<(o.chatter==="more"?120000:180000)||t-(tk.handAt!=null?tk.handAt:-1e9)<75000) return false;
      if(cd.k==="colour"&&!/^color_/.test(cd.ev)) return false;   /* the track and the bike, not a filler line */
      if((cd.k==="memory"||cd.k==="season")&&!(A.story&&t-A.story.at<=5000)) return false;   /* the season memory follows the rider in focus: a hand-over only while that focus is fresh */
      { var bm8=BMM(), sh8=bm8&&bm8.shape(); if(!chance(sh8?sh8.hand*0.7:0.5)) return false; }   /* number 41: how a line hands over tonight */
      if(REC){ var at=tplTags(pre.out.tpl), has=function(a){ return a.some(function(x){ return at.indexOf(x)>=0; }); };   /* number 28: a question Hutch's next line really answers, or none ("what's the story so far?" ... "Cooper was third in the championship last year") */
        if(cd.k==="recap"?!has(["led","since","start","firstwin","nthwin"]):cd.k==="crash"?!has(["lost"]):cd.k==="laps"?!has(["best","bestNew","bestYou","quick","leadLap"]):cd.k==="stats"?!has(["hsnow","crashes","changes"]):cd.k==="colour"?cd.ev!=="color_technique":false) return false; }
      var th=q("talk_throw",{role:"C",pri:0,ctx:throwCtx(TH[cd.k],cd.subj),ttl:4,budget:false,story:cd.story||null}); if(!th) return false;
      th.talk="throw"; var tp=inRace(th,function(){ return prepare(th); });
      var need=tp?tp.est+350+pre.est:0, nx=nextDue(t,1);
      if(!tp||need+250>room||(nx&&nx.due<t+need+300)){ drop(th); return false; }   /* the throw and its answer end before the next call or the next cards (no line is waiting to come between, nothing runs over) */
      th.pre=tp; if(!emit(th)){ drop(th); return false; }
      it.follow=true; it.role="A"; it.parent=A.booth.cur?A.booth.cur.id:null; it.pri=2; it.due=t+Math.round(tp.est*0.6); it.exp=t+tp.est+(REC?9000:5000); it.ttlMs=REC?9000:5000; it.answer=1;   /* first in line the moment Wes stops (number 28: and after a big call that cut in) */
      tk.throwAt=t; return true;
    }
    /* nothing fitted: a shorter way to say one of the best topics (another template) may fit before the next big call */
    function shorter(list){
      if(!(isFinite(room)&&room>=1800)) return false;
      for(var j=0;j<list.length&&j<4;j++){
        if(list[j].held) continue;   /* mxann4: held back (the person was just talked about) */
        for(var tr=0;tr<3;tr++){
          var cd3=list[j], it3=q(cd3.ev,{pri:0,ctx:cd3.ctx,ttl:4,budget:false,story:cd3.story||null,followP:0,subj:cd3.subj||null}); if(!it3) break;
          it3.talk=cd3.k; var pre3=inRace(it3,function(){ return prepare(it3); });
          if(pre3&&pre3.est<=fit){ it3.pre=pre3; if(emit(it3)) return said(cd3,it3); }
          drop(it3);
          if(!pre3) break;
        }
      }
      return false;
    }
    function attempt(){
      var cands=talkCands(rows,cl); if(REC&&recStart()){ cands=cands.filter(function(x){ return x.k==="open"; }); if(!cands.length) return false; }   /* number 28: between the drop and turn one only the start is called (no "Roczen has won here before" over it) */
      else if(REC&&recBusy()) cands=cands.filter(function(x){ return !RECIDLE[x.k]; });
      var main=cands.filter(function(x){ return !x.fb; }), fbk=cands.filter(function(x){ return x.fb; });
      held=[]; stale=[]; fresh1=!!BMM(); var ok1=tryList(main); fresh1=false; var st1=stale; stale=[]; ok1=ok1||tryList(st1.filter(staleOK).sort(function(x,y){ return x.stT-y.stT||(x.stR|0)-(y.stR|0)||(y.stA==null?99:y.stA)-(x.stA==null?99:x.stA); }))||shorter(main);   /* (2026-12-28) of the lines heard lately, the one with the fewest phrases heard lately, then the one heard longest ago, whatever its topic */ var hl=held; held=null;
      if(ok1||tryList(hl)||tryList(fbk)||shorter(fbk)) return true;
      /* the leader is a moment from the line (the next lap's cards) and nothing else fits before it: a few words on him there */
      if(lapEnd!=null&&lapEnd-t<5000&&room>=1100&&t-(tk.at.line||-1e9)>(tk.relax?8000:20000)){
        var itL=q("talk_line",{pri:0,ctx:lineTalkCtx(),ttl:4,budget:false,story:"leader",followP:0});
        if(itL){ itL.talk="line";
          for(var tl=0;tl<8;tl++){ var preL=inRace(itL,function(){ return prepare(itL); }); if(!preL) break; if(preL.est<=fit){ itL.pre=preL; if(emit(itL)) return said({k:"line",race:true},itL); break; } }
          drop(itL); }
      }
      return false;
    }
    if(attempt()) return true;
    /* the last resort before a silence (the review: never a quiet finish): when the race and the context have nothing new left, the rules that keep the
       talk fresh are eased for one more look: a line with no fact in it may come back, a fact told earlier in the race may be told again (neither
       inside 10 minutes), a fight or a crash may be told again sooner. The same words are still never said twice inside 10 minutes. */
    var rlx=PIC?5000:6400;   /* (the calm cameraman: with a picture to follow, the calls about riders out of it are left out, so the eased look comes sooner) */
    if(t-lastEnd()>=(TR?(TR.closing()?3000:rlx):1600)){ tk.relax=1; var ok=false; try{ ok=attempt(); }finally{ tk.relax=0; } if(ok) return true; }
    /* (2026-12-27) still nothing after 6.4 s (the last lap of a moto, a fight for the lead the topics leave to each other): the order at the front, which is always true,
       in words heard lately if need be, rather than a silence of 14 s */
    if(REC&&TR&&t-lastEnd()>=6400&&A.race&&A.race.lap>=1&&!(tk.roAt!=null&&t-tk.roAt<25000&&t-lastEnd()<6700)){   /* (2026-12-28: once every 25 s, unless the pause would pass 7 s) */
      var itR=q("running_order",{pri:0,ctx:function(){ var c=orderCtx("running_order")(); if(c) c.lastResort=true; return c; },ttl:4,budget:false,story:"leader",followP:0});
      if(itR){ itR.talk="order"; var preR=inRace(itR,function(){ return prepare(itR); }); if(preR&&preR.est<=fit){ itR.pre=preR; if(emit(itR)){ tk.roAt=t; return said({k:"top5",race:true},itR); } } drop(itR); }
    }
    /* nothing fits before the next big call: when waiting for it would leave more than 4 s of silence, the shortest line is said anyway (a calm or
       lively line may be cut by the call; a BIG or HUGE one never is, so a line that would be one is only said when the wait is longer) */
    if(short&&isFinite(bigAt)&&(bigAt-lastEnd()>4500||(bigAt-lastEnd()>3700&&calmish(short.pre,short.ev)))){
      var it2=q(short.ev,{pri:0,ctx:short.cd.ctx,ttl:4,budget:false,story:short.cd.story||null,followP:0,subj:short.cd.subj||null});
      if(it2){ it2.talk=short.cd.k; it2.pre=short.pre; if(emit(it2)) return said(short.cd,it2); drop(it2); }
    }
    tk.wait=t+(t-lastEnd()>=4800?200:600); return false;   /* (2026-12-28) near the end of a pause it looks again sooner: the waits of 5.5, 6 and 6.4 s are kept, and no pause runs past 7 s */
  }
  /* the level a prepared line would be said at, roughly (the moment's rules and the line's kind; no budget): is it calm or lively, a line a big call may cut? */
  function calmish(pre,ev){
    var IN=INT(), D=MX.IntensityData; if(!IN||!IN.flagsOf||!D||!D.events||!pre) return true;
    var evd=D.events[ev], ln=evd&&evd.lines[+String(pre.out.tpl).split("#")[1]]; if(!ln) return true;
    try{ var E=IN.evalEvent(evd,IN.flagsOf(A,{ev:ev},pre.ctx)).E; return Math.max(0,Math.min(ln.max,E+ln.d))<=1; }catch(e){ return false; }
  }
  function curSection(){
    var s=A.shotInfo; if(s&&s.section&&A.now-s.at<8000) return {type:s.section};
    var r=A.race; if(!r||!A.track.layout) return null;
    var x=(A.now-r.lapAt)/Math.max(1,lapLen(r.lap)); return sectionFromLayout(A.track.layout,((x%1)+1)%1);
  }
  function fillerCtx(ev){
    var r=A.race, L=r.cur||[], al=L.filter(function(z){ return !z.out; });
    return function(){
      var c=baseCtx(), sl=c.slots, t=c.tags; c.facts.ev=ev; c.facts.named=[];
      if(ev==="color_technique"){ var sec=curSection(); if(sec){ var sw=secWords(sec); if(sw){ t["section:"+sw.type]=1; sl.section=sw.n; c.story={kind:"section",section:sw.type}; } } return c; }
      if(ev==="idle_filler"){ sl.n=numV(al.length); if(al[0]) t.lead=1; return c; }
      if(ev==="color_bike"){
        var Gs=A.G; if(Gs.tier?Gs.year>=2009:Gs.year>=2006) t.fourstroke=1; if(/^500/.test(String(Gs.cls))) t.fivehundred=1;
        var top=al.slice(0,10), cnt={}; top.forEach(function(z){ var n=nameRec(seatId(z.s)); if(n&&n.make) cnt[n.make.c]=(cnt[n.make.c]||0)+1; });
        var best=null, bn=0; for(var m in cnt) if(cnt[m]>bn){ bn=cnt[m]; best=m; }
        if(best&&bn>=3){ t.make=1; sl.make=V(best,sayify(best)); sl.k=numV(bn); c.facts.make=best; c.facts.k=bn; }
        var m1=al[0]&&nameRec(seatId(al[0].s)), m2=al[1]&&nameRec(seatId(al[1].s));
        if(m1&&m2&&m1.make&&m2.make&&m1.make.c!==m2.make.c&&!(best&&bn>=3)){ t.make2=1; sl.make=m1.make; sl.make2=m2.make; c.facts.makes=[m1.make.c,m2.make.c]; }
        return c;
      }
      if(ev==="records"){
        var Rs=A.R&&A.R.st; if(!Rs) return null; var any=false;
        if(Rs.pot>=Math.max(2*r.n,20)){ sl.pot=numV(Rs.pot); t.pot=1; any=true; c.facts.pot=Rs.pot; }
        if(Rs.chain>=3){ sl.depthw=V(depthWord(Rs.chain)); t.deep=1; any=true; c.facts.depth=Rs.chain; }
        var nch=REC&&A.race&&!A.race.sim?A.race.changes|0:Rs.changes; if(nch>=4){ sl.changesN=cntV(nch,"lead change","lead changes"); t.changes=1; any=true; c.facts.changes=nch; if(REC&&A.race&&A.race.tlAt&&A.now-A.race.tlAt<45000) t.hot=1; }   /* (hot: the last change is less than a minute old: "the lead keeps changing") */
        var lid=al[0]&&seatId(al[0].s), sp=lid&&splaceNow(lid);
        if(sp&&sp.wins>=3){ riderSlots(sl,lid); sl.winsN=cntV(sp.wins,"win","wins"); t.wins=1; any=true; c.facts.rid=lid; c.facts.wins=sp.wins; }
        if(sp&&sp.hs>=3){ riderSlots(sl,lid); sl.hsN=cntV(sp.hs,"holeshot","holeshots"); t.hs=1; any=true; c.facts.rid=lid; c.facts.hs=sp.hs; }
        return any?c:null;
      }
      if(ev==="midpack_battle"||ev==="teammates"){
        var lo=5, hi=Math.min(al.length,r.cut>0?r.cut+1:15);
        for(var i=lo;i<hi-1;i++){
          var a1=al[i], b1=al[i+1], c1=al[i+2]; if(!a1||!b1) break;
          if(!nearRows(a1,b1)) continue;
          var na=nameRec(seatId(a1.s)), nb=nameRec(seatId(b1.s));
          if(ev==="teammates"){ if(!(na.make&&nb.make&&na.make.c===nb.make.c)) continue; if(i>=10) continue; sl.make=na.make; c.facts.make=na.make.c; }
          sl.a=na.full; sl.b=nb.full; sl.place=ordV(i+1); c.facts.place=i+1; c.facts.seats=[a1.s,b1.s]; c.facts.named=[na.id,nb.id];
          if(ev==="midpack_battle"&&c1&&nearRows(b1,c1)){ var nc=nameRec(seatId(c1.s)); sl.c=nc.full; t.many=1; c.facts.seats.push(c1.s); c.facts.named.push(nc.id); }
          if(na.human||nb.human) c.human=true;
          c.story={kind:"battle",riders:c.facts.seats.slice()};
          return c;
        }
        return null;
      }
      if(ev==="privateer"){
        for(var j=0;j<Math.min(10,al.length);j++){ var id2=seatId(al[j].s), Rp=rider(id2); if(Rp&&(Rp.kind==="privateer"||/^privateer$/i.test(String(Rp.bike||"")))){ riderSlots(sl,id2); sl.place=ordV(j+1); c.facts.rid=id2; c.facts.place=j+1; c.facts.named=[id2]; c.story={kind:"battle",riders:[al[j].s]}; return c; } }
        return null;
      }
      if(ev==="runaway"){
        if(al.length<3) return null; var g1=gapS(al[1]), d=al[0].count-al[1].count;
        if(g1!=null){ if(g1<Math.max(10,0.18*(r.lapS||55))) return null; d=g1; } else if(d<Math.max(6,Math.ceil(1.5*al.length))) return null;   /* mxtime: a runaway is 10 s (a fifth of a lap) clear */
        if((r.ledRun|0)<3) return null;
        riderSlots(sl,seatId(al[0].s)); sl.gap=g1!=null?gapV(al[0].s,al[1].s,null,g1):gapV(al[0].s,al[1].s,d); c.facts.rid=seatId(al[0].s); c.facts.gap=al[0].count-al[1].count; if(g1!=null) c.facts.secs=g1; c.facts.named=[c.facts.rid]; c.story={kind:"runaway",riders:[al[0].s]}; if(c.slots.you) c.human=true; return c;
      }
      return c;
    };
  }
  function depthWord(n){ return n<=1?"single":n===2?"double":n===3?"triple":n===4?"quadruple":n===5?"quintuple":words(n)+"-deep"; }

  /* =================================================================================================================================
     feeding the engine's events
     ================================================================================================================================= */
  function feed(Gs,evs,now,flags){
    if(now!=null) A.now=now;
    if(MX.Day&&MX.Day.quiet) return;   /* (a race simulated quietly for the other class of the day is not announced nor remembered) */
    if(Gs){ if(A.G!==Gs) setG(Gs); }
    evs=evs||[]; flags=flags||{};
    if(A.paused) return;
    if(A.race&&A.race.left&&!A.race.done) A.race.left=false;   /* (a race picked up again) */
    /* a whole race in one batch (Sim to results / Skip to the finish): the engine's run() returns no lap events, only the result */
    if(!evs.length&&Gs&&Gs.race&&Gs.rkey&&Gs.race.phase!=="gate"&&!Gs.race.over) ensureRace();   /* (2026-12-28: Continue in the middle of a race: the page sends an empty batch, so the booth knows the race that is running and talks about it at once, not only after the next lap) */
    var hasDone=evs.some(function(e){ return e.e==="raceDone"; }), hasFlag=evs.some(function(e){ return e.e==="flag"; }), hasRace=evs.some(function(e){ return e.e==="race"; });
    var lapDone=false;
    for(var i=0;i<evs.length;i++){
      var e=evs[i];
      switch(e.e){
        case "race": onRace(e,hasDone&&!hasFlag); break;
        case "gate": onGate(e); break;
        case "reveal": if(e.w===0) onLapStart(e); else onWarCards(e); break;
        case "war": onWar(e); break;
        case "win": onWin(e); lapDone=true; r10Live(); break;
        case "holeshot": onHoleshot(e); break;
        case "crash": if(A.race) A.race.crashQ.push(e); break;
        case "pileup": onPile(e); break;   /* the CEO's gate-drop pile-up: its own call (crash_pile), no lost war in it */
        case "crashCards": if(A.race) A.race.crashGain=(A.race.crashGain||0)+e.n; break;
        case "yellow": onYellow(e); break;
        case "out": case "short": onOut(e); break;
        case "deadlock": onDeadlock(e); lapDone=true; break;
        case "kitty": onKitty(e); break;
        case "lead": if(A.race) A.race.leadEv={s:e.s,from:e.from}; break;
        case "next": lapDone=true; break;
        case "flag": onFlag(e); lapDone=true; break;
        case "raceDone": onRaceDone(e,hasFlag||(A.race&&A.race.flagged)); break;
        case "roundDone": onRoundDone(e); break;
        case "seasonOver": onSeasonOver(e); break;
      }
    }
    if(lapDone&&A.race&&!A.race.sim) onLapDone();
    tick(A.now);
  }
  function ensureRace(){
    var Gs=A.G; if(!Gs||!Gs.race) return;
    if(A.race&&A.race.key===Gs.rkey&&A.R===Gs.race) return;
    if(A.race&&A.race.key===Gs.rkey&&(!A.race.sid||A.race.sid===Gs.sid)){ A.R=Gs.race; A.rmap=Gs.rmap.slice(); return; }   /* ("final-1" of the other class of the day is another race) */
    /* a race we did not see start (a reload mid-race): pick it up quietly */
    var RG=Gs.round, r=RG&&RG.races.filter(function(x){ return x.key===Gs.rkey; })[0];
    setupRace(Gs.rkey,r?r.label:"",Gs.race.kind||(r&&r.kind)||"main",Gs.race.n,Gs.rmap,true,Gs.ri);
    var R=Gs.race; A.race.lap=R.battle; A.race.gated=R.phase!=="gate"; A.race.gateAt=A.now; A.race.lapAt=A.now; A.race.cur=rstand(); A.race.prev=A.race.cur;
    A.race.hs=R.hs; A.race.changes=R.st?R.st.changes:0;
  }

  /* ---------------- before the gate ---------------- */
  /* ===== NUMBER 9: INJURIES (injury.js; the words are words-9.js: level, short, no detail, never about a real man: it is the game that makes them up). The opening of a round says who is out and who is back, once; a rider who will not race again
     (or has died: made-up riders only, and only when the very worst is on) takes the whole opening: nothing else is said after it. ===== */
  function injCtx(ev,id,you){ return function(){ if(!A.race) return null; var c=baseCtx(), sl=c.slots, t=c.tags, n=nameRec(id); if(!n) return null; delete sl.last; sl.last=n.last; if(you){ t.you=1; sl.you=n.full; c.human=true; } c.facts.ev=ev; c.facts.named=[id]; return c; }; }
  /* what the booth may know of a fall while the race is on: the model decided it at the gate (injury.js peek: the same draws as the book). Serious or long falls of a rider who is OUT: the medical team is on the track and the riders are waved around (inj_stop); a long one is then taken to be looked at (inj_hosp, a lap or so later). One line per man, never two in a row; the booth does not shout about him, or about anything else for a while (r.hush), and the talk never goes back to his fall as a crash. */
  function injPeek(){ var r=A.race; if(!r) return null; var I=MX.Injury; try{ return I&&A.G&&A.R&&A.G.rkey&&!A.G.one?I.peek(A.G,A.R,A.G.rkey):null; }catch(x){ return null; } }   /* (every time: the model decides its falls as the race goes on, a list kept from the first fall would miss the later ones) */
  function injDown(s,cit,at){
    var r=A.race, pk=injPeek(), id=pk?seatId(s):null, p=id?pk[id]:null; if(!p||!p.out||p.sev<3) return false;
    r.hurt=r.hurt||{}; if(r.hurt[s]) return true; r.hurt[s]=1; r.hush=Math.max(r.hush||0,at+10000); if(cit) cit.followP=0;   /* (a man is hurt on the ground: nobody shouts, with a recorded line about him or without one) */
    if(!EV.inj_stop||!nameRec(id)) return true; (A.injSaid=A.injSaid||{})[(A.G?A.G.ri:0)+":"+id]=1;
    var you=isHumanId(id);
    q("inj_stop",{role:"C",due:at,after:cit?cit.id:null,delay:1100,ttl:9,pri:2,rank:30,key:"inj@"+s,ctx:injCtx("inj_stop",id,you),followP:you?0:0.3,story:"crash",subj:[s]});
    if(p.sev>=4&&EV.inj_hosp) q("inj_hosp",{role:"C",due:at+20000,ttl:14,pri:2,rank:30,key:"inj2@"+s,ctx:injCtx("inj_hosp",id,you),followP:0,story:"crash",subj:[s]});
    return true;
  }
  function injOpen(chain,rc){
    var I=MX.Injury, Gs=A.G, nr=I&&Gs&&I.on(Gs)&&Gs.inj?Gs.inj.nr:null; if(!nr||nr.ri!==Gs.ri||!EV.inj_miss||rc.injSaid) return; rc.injSaid=1;
    function top(L){ return L.slice().sort(function(a,b){ return ((Gs.pts[b]|0)-(Gs.pts[a]|0))||(a<b?-1:1); })[0]; }
    function say(ev,id){ if(!id||!EV[ev]||!nameRec(id)) return false; var you=isHumanId(id); chain(ev,{role:"C",ctx:injCtx(ev,id,you),delay:900}); if(chance(0.7)) chain(ev,{role:"A",ctx:injCtx(ev,id,you),delay:700}); return true; }
    if(nr.gone.length&&say("inj_gone",nr.gone[0])) return;
    if(nr.end.length&&say("inj_end",nr.end[0])) return;
    say("inj_miss",top(nr.miss)); say("inj_back",top(nr.back));
  }
  function onRace(e,simmed){
    /* the last race's leftovers: its post-race lines may finish (8 s at most); nothing else from it is still true */
    A.q=A.q.filter(function(x){ return x.post; }); A.q.forEach(function(x){ x.hard=A.now+8000; x.exp=Math.min(x.exp,x.hard); });
    var r=setupRace(e.key,e.label,e.kind,e.n,e.riders,false,e.ri);
    var rc=r.rc, Gs=A.G, RG=Gs.round, first=!rc.opened;   /* the show opens with the round's first race, watched or simmed (a sim summary never comes before the welcome) */
    var eveK=eveKeyOf(Gs), prog=eveK?dayProg():null, isSm=!!(prog&&MX.Day.small(Gs)), eveDone=!!(prog&&A.eveOpen&&A.eveOpen.key===eveK);   /* a day of two classes: ONE welcome for the evening, the small class's story lines are its own */
    if(prog&&!simmed&&!eveDone&&!isSm&&first&&A.eveSmall&&A.eveSmall.key===eveK) eveDone=true;
    if(simmed) r.sim=true;
    var tail=A.q.filter(function(x){ return x.post; }).sort(function(a,b){ return b.id-a.id; })[0], prev=tail||null;
    /* a simmed race's lines are "post" lines (they outlive the sim's own cleanup); a watched race's build-up ends at the gate drop */
    function chain(ev,opt){ opt=opt||{}; if(simmed) opt.post=true; else opt.build=true; opt.after=prev?prev.id:null; opt.delay=opt.delay!=null?opt.delay:500; var it=q(ev,opt); if(it) prev=it; return it; }
    var seq0=A.seq;   /* mxann4: the round's opening lines (marked below): a first race simmed after its call keeps them, as post lines */
    if(first&&!rc.opened){
      rc.opened=true; rc.redBefore=redNow();
      if(!eveDone) chain("show_open",{role:"C",ctx:introCtx("show_open")});
      if(prog&&isSm&&!simmed&&!eveDone&&(prog.length>1)&&(MX.Day.eve(Gs)||{}).first){ chain("day_eve",{role:"C",ctx:introCtx("day_eve"),delay:600}); chain("day_eve",{role:"A",ctx:introCtx("day_eve"),delay:500}); }
      /* mxann4: the storylines coming in. Hutch's lead story takes the old show_open line's place (the old line when nothing qualifies); Wes adds
         the second story at Medium and Slow; the person's earlier seasons once a season. A simmed round: the lead story only */
      if(memOn()&&!isSm){
        chain("season_story",{role:"A",ctx:storyCtx("lead"),alt:eveDone?undefined:{ev:"show_open",role:"A",ctx:introCtx("show_open")},delay:700});
        if(!simmed&&o.speed!=="fast"&&o.chatter!=="less"&&!open61(chain)) chain("season_story",{role:"C",ctx:storyCtx("second")});   /* [fix61] open61: the qualifying headline (when the qualifying screen did not say it) or a fact about this real track takes the second story's place */
        if(!simmed) chain("career_note",{role:"any",ctx:careerCtx()});
      }
      else if(!eveDone) chain("show_open",{role:"A",ctx:introCtx("show_open"),delay:700});
      if(eveK&&prog) A.eveOpen={ key:eveK };
      if(Gs.series==="smx"&&rc.cal) chain("smx_playoff",{role:"C",ctx:introCtx("smx_playoff")});
      if(RG&&RG.tc) chain("triple_crown",{role:"C",ctx:introCtx("triple_crown")});
      if((Gs.humans||[]).length>=2&&!A.sit.party){ A.sit.party=true; chain("party_welcome",{role:"C",ctx:introCtx("party_welcome")}); chain("party_welcome",{role:"A",ctx:introCtx("party_welcome")}); }
      var cm=champCtx("intro"); if(cm) chain("championship_math",{role:"C",ctx:cm});
      if(!simmed) injOpen(chain,rc);   /* number 9 */
      A.q.forEach(function(x){ if(x.id>seq0) x.opening=true; });
    }
    if(simmed) return;
    if(prog){   /* the hand-over to the big class, the return of the small one, the last race of the day (words-class.js, day_*) */
      if(isSm){ if(A.eveBig&&A.eveBig.key===eveK&&r.kind==="moto"){ chain("day_back",{role:"C",ctx:introCtx("day_back"),delay:600}); chain("day_back",{role:"A",ctx:introCtx("day_back"),delay:500}); } A.eveSmall={ key:eveK }; }
      else { if(A.eveSmall&&A.eveSmall.key===eveK&&A.dayHand!==eveK){ A.dayHand=eveK; chain("day_hand",{role:"C",ctx:introCtx("day_hand"),delay:600}); chain("day_hand",{role:"A",ctx:introCtx("day_hand"),delay:500}); }
        if(r.kind==="moto"&&(r.motos|0)>1&&(r.i|0)===(r.motos|0)-1){ chain("day_last",{role:"C",ctx:introCtx("day_last"),delay:600}); chain("day_last",{role:"A",ctx:introCtx("day_last"),delay:500}); }
        A.eveBig={ key:eveK }; } }
    if(RG&&RG.tc&&r.kind==="main"&&r.i>0) chain("triple_crown",{role:"C",ctx:introCtx("triple_crown")});
    var ik="race_intro_"+(r.kind==="qual"?"qual":r.kind);
    /* the first race of the round a person rides in: the analyst always names him in its intro (later races: now and then) */
    var yf=!rc.youNamed&&(A.rmap||[]).some(function(id){ return rider(id)&&rider(id).kind==="human"; }); if(yf) rc.youNamed=true;
    /* mxann4: the round's first final (the Main, Main 1 of a Triple Crown night, Moto 1): Hutch's pick in his intro slot (the old line when there is none) */
    var pickNow=r.isFinal&&!rc.pickAsked&&memOn();
    if(EV[ik]){ chain(ik,{role:"C",ctx:introCtx(ik)});
      if(pickNow&&fav61("cal")&&!x61().w[r.ri]&&o.speed!=="fast"&&o.chatter!=="less") chain("wes_pick",{role:"C",ctx:wesCtx61(),delay:450});   /* [fix61] each announcer names his favorite before the gate */
      if(pickNow){ rc.pickAsked=true; chain("analyst_pick",{role:"A",ctx:pickCtx(yf),alt:{ev:ik,role:"A",ctx:introCtx(ik,yf)},delay:650}); }
      else if(yf||chance(0.8)) chain(ik,{role:"A",ctx:introCtx(ik,yf),delay:650}); }
    /* brief 95 B: two rivals on this gate: Wes brings it up; Hutch adds something when it is a big one and the show has no round to open */
    var rvg=rivalGate(); if(rvg){ chain("rival_gate",{role:"C",ctx:rivalCtx(rvg,null),delay:600}); if(!first&&o.speed!=="fast"&&o.chatter!=="less"&&(rvg.h>=0.4||rvg.hum)) chain("rival_gate",{role:"A",ctx:rivalCtx(rvg,null),delay:500}); }
    if(o.autoEngines!==false) chain("engines",{ctx:introCtx("engines"),delay:900});
  }
  function introCtx(ev,youFirst){
    return function(){
      var c=baseCtx(), sl=c.slots, t=c.tags, r=A.race, Gs=A.G; c.facts.ev=ev; c.facts.named=[];
      var red=redNow(), redIn=!!(red&&A.rmap&&A.rmap.indexOf(red)>=0);
      /* mxann4: the round's lead story is about the table (a new points leader, a run with the red plate, the title fight): the welcome leaves the
         standings to it (a red welcome first would leave the story nothing new to say) */
      if(ev==="show_open"&&red&&memOn()){ try{ var R0=memRi(), lds=R0>=1?MEM().lead(Gs,R0,memEnv(),memL(),memL().claims[R0]||{}):null; if(lds&&(lds.kind==="newred"||lds.kind==="redrun"||lds.kind==="title")) red=null; }catch(e){ if(o.debug) throw e; } }
      if(red&&(ev==="show_open"||ev==="championship_math"||redIn)){ t.red=1; c.facts.red=red;
        var sm=standMarks(); if(sm&&sm[0].v===red) c.memMark=sm; }   /* mxann4: a red line states the standings: the storyline after it never repeats them */
      var hum=(A.rmap||[]).filter(function(id){ return rider(id)&&rider(id).kind==="human"; });
      if(hum.length&&ev!=="show_open"&&ev!=="party_welcome"){ var hid=pick(hum); var hn=nameRec(hid); sl.you=hn.full; sl.num=hn.num; t.you=1; c.facts.you=hid; c.human=true; }
      if(ev==="show_open"&&(Gs.humans||[]).length===1){ sl.you=nameRec(Gs.humans[0]).full; t.you=1; c.facts.you=Gs.humans[0]; }
      if(youFirst&&t.you) c.only="you";
      if(ev==="party_welcome"){ sl.k=numV((Gs.humans||[]).length); }
      if(ev==="race_intro_lcq"&&r){ var star=starIn(A.rmap); if(star){ sl.star=nameRec(star).full; t.star=1; c.facts.star=star; } }
      if(ev==="race_intro_main"){ var vf=venueFacts();
        if(vf&&vf.earlier&&vf.earlier.winner&&nameRec(vf.earlier.winner)){ var ecl=[{k:"win|"+vf.earlier.ri,v:vf.earlier.winner},{k:"city|"+vf.earlier.ri,v:vf.earlier.city}];
          if(!memOn()||!MEM().anySaid({claims:ecl},memL().claims[memRi()]||{})){ t.histearlier=1; sl.hwinner=nameRec(vf.earlier.winner).full; c.facts.earlier=vf.earlier.ri; if(rider(vf.earlier.winner).kind==="human") c.human=true; if(memOn()) c.memBy={histearlier:ecl}; } }   /* the series was here earlier this season: that round is the last visit (the review); mxann4: a memory line, under the ledger */
        else if(vf&&vf.last){ var hx=hsx(vf.last[0]); t.histcity=1; sl.hyear=V(String(hx.year),yearWords(hx.year)); sl.hwinner=nameV(hname(vf.last[4])); c.facts.hist=[{sid:hx.id,year:hx.year,last:hx.last,date:vf.last[2]}]; } }
      if(ev==="smx_playoff"){ var mult=(r&&r.rc&&r.rc.cal&&r.rc.cal.mult)||1; t["x"+mult]=1; if(mult>1) t.mult=1; var F=Gs.round&&Gs.round.F; if(F&&F.direct&&F.qual&&F.qual.length){ t.seeds=1; sl.tm=numV(F.qual[0].toMain); sl.seedsN=numV(F.direct); } }
      if(ev==="triple_crown"&&r&&r.kind==="main"){ t["main"+(r.i+1)]=1; }
      if(ev==="triple_crown"&&(!r||r.kind!=="main")) t.main1=1;
      return c;
    };
  }
  function starIn(ids){ var L=sstand(); for(var i=0;i<Math.min(5,L.length);i++){ if(L[i].pts>0&&ids&&ids.indexOf(L[i].id)>=0&&L[i].kind!=="human") return L[i].id; } return null; }
  function onGate(){
    ensureRace();
    var r=A.race; if(!r) return;
    A.q=A.q.filter(function(x){ return !x.build&&x.race===r.key; });   /* the drop: the build-up and anything from before are over */
    r.gated=true; r.sideways=false; r.gateAt=A.now; r.lapAt=A.now; r.lap=0; r.cur=null;
    r.prev=gateOrder();
    q("gate_drop",{role:"C",ctx:simpleCtx("gate_drop"),due:REC?A.now+900:A.now,ttl:REC?3:4});   /* (number 28 / brief 91: the engines and the crowd have the drop to themselves, then the recorded Wes says "They're away!"; 2026-12-28, the owner: a call more than 1.2 s after a big moment is late, one second of engines and crowd is allowed: 0.9 s, the booth's quiet ends at 0.8) */
  }
  function gateOrder(){ var n=A.race?A.race.n:0, out=[]; for(var s=0;s<n;s++) out.push({s:s,place:s+1,count:0,out:false,gap:0}); return out; }
  function simpleCtx(ev,extra){ return function(){ var c=baseCtx(); c.facts.ev=ev; c.facts.named=[]; if(extra) extra(c); return c; }; }

  /* ---------------- a lap: the cards turn as the leader starts it ---------------- */
  function onLapStart(e){
    ensureRace();
    var r=A.race; if(!r) return;
    if(!r.gated){ r.gated=true; r.gateAt=A.now; }
    var b=e.b;
    if(r.lap>=1&&b===r.lap+1&&r.lapAt>0){ var d=A.now-r.lapAt; if(r.lap>=2&&d>800) r.lapLens.push(d); }
    A.q=A.q.filter(function(x){ return x.post||x.build||x.race!==r.key||x.lap>=b||((x.held||CARRY[x.ev]||x.ev==="gate_drop"||(REC&&(x.answer||x.keep||/^replay_/.test(x.ev))))&&x.exp>A.now); });   /* (2026-12-28 keep: the answer to a question asked just before the line) */   /* the last lap's unsaid lines are stale now (a line held back for the cards, and the call of a crash or a new leader that came at the very end of the lap, keep their own time to live: still true a moment later) */
    r.lap=b; r.lapAt=A.now; r.cards={}; r.up={}; r.warLap=null; r.crashQ=[]; r.crashGain=0; r.leadEv=null; r.winEv=null; r.dead=null;
    checkCompressed();
    (e.cards||[]).forEach(function(x){ r.cards[x.s]=x.c; r.up[x.s]=x.c; });
    /* the lap budget: lines this lap from its length on screen */
    var L=lapLen(b)/1000, base=L>=90?12:L>=40?8:L>=15?3:1.5, k=speedK()*chatK();   /* the calls (the action) have room every lap; the talk fills the silences without using the budget */
    r.tokens=Math.min(r.tokens,1.5)+base*k;
    if(b<=1) r.tokens=Math.max(r.tokens,base*k);
    /* the lap's milestones, as the leader reaches the line */
    var left=r.len-b+1;
    if(b===2&&r.cur&&!r.milestones.first){ r.milestones.first=true; q("first_lap_order",{role:"C",ctx:orderCtx("first_lap_order"),due:A.now+Math.min(1800,lapLen(b)*0.1),ttl:8,pri:2,followP:lapLen(b)>=40000?0.3:0}); }
    if(b===r.len&&r.len>1&&!r.milestones.white){ r.milestones.white=true; q("white_flag",{role:"C",ctx:whiteCtx(),ttl:5,followP:0.25}); }
    else if((r.timed&&A.R&&A.R.tm&&A.R.tm.fmt?clockLeft()<=r.timed.sec/2&&clockLeft()>r.timed.sec*0.3:b===Math.floor(r.len/2)+1)&&r.len>=6&&!r.milestones.half){ r.milestones.half=true; q("halfway",{ctx:milestoneCtx("halfway",b-1),due:A.now+300,ttl:8}); }
    else if((left===5||left===3||left===2)&&r.len>=8&&!r.milestones["l"+left]&&(!r.timed||b>r.timed.k0)){ r.milestones["l"+left]=true; q("laps_to_go",{ctx:milestoneCtx("laps_to_go",b),due:A.now+300,ttl:8}); }
    /* the yellow flag flies on this lap where the last one went down (CRASH-CONTRACT.md: the game's rule) */
    if(r.yellowNext&&r.yellowNext.lap===b){ var y=r.yellowNext, cw=null; r.yellowNext=null;
      A.q.forEach(function(x){ if(x.key==="crash@"+(b-1)) cw=x; });   /* a rider deep in the field goes down after the leader has started this lap: the yellow waits for the crash call */
      q("yellow_flag",{ctx:yellowCtx(y),due:A.now+Math.min(2500,lapLen(b)*0.12),ttl:10,pri:1,after:cw?cw.id:null,delay:2500}); }
  }
  function onWarCards(e){ var r=A.race; if(!r) return; (e.cards||[]).forEach(function(x){ if(!x.held&&x.c!=null) r.up[x.s]=x.c; }); }
  function onWar(e){
    var r=A.race; if(!r) return;
    var n=e.n, ev=n>=3?"triple_war":n===2?"double_war":"war_start";
    if(n===1) r.wars++;
    r.warLap=true; r.lastWarSeats=(e.seats||e.tied).slice();
    if(n>=2) A.q=A.q.filter(function(x){ return !(x.follow&&/war/.test(x.ev)&&x.lap===r.lap); });
    var tied=e.tied.slice(), L=r.cur||[], inTop=tied.some(function(s){ var p=placeIn(L,s); return p>0&&p<=5; }), hum=tied.some(isHumanSeat);
    if(n===1) r.curWar={lap:r.lap,seats:tied.slice(),card:r.up[tied[0]],depth:1}; else if(r.curWar) r.curWar.depth=n;   /* talk: the war the riders fought (who, the card, the depth), kept with its winner below */
    if(n===1&&r.wars>=(lapLen(r.lap)<15000?3:5)&&!inTop&&!hum) return;   /* from the 5th war (3rd on a short lap), only the front, the people or a deeper war get a call */
    /* a short (2D) lap has room for the big calls only (ANNOUNCERS.md D.1): a plain war just for the people, and a double war is
       carried by the crash call it causes */
    if(lapLen(r.lap)<15000&&((n===1&&!hum)||(n===2&&!hum))) return;
    var gateWait=r.gateAt?Math.max(0,r.gateAt+1500-A.now):0;
    var follow=n===1?(r.wars<=1?0.4:0.15):n===2?0.5:0.75;
    if(lapLen(r.lap)<15000) follow*=0.4;
    q(ev,{role:"C",key:"war@"+r.lap,ctx:warCtx(e),due:A.now+gateWait,ttl:6,followP:follow,story:"war"});   /* 6 s, not 4: a double war waits behind the war call that announced it (INTENSITY.md 6.3) */
  }
  function warCtx(e){
    var r=A.race, tied=e.tied.slice(), n=e.n, up=Object.assign({},r.up), L=(r.cur||[]).slice(), wl=r.lap;
    return function(){
      var c=baseCtx(), sl=c.slots, t=c.tags; c.facts.ev="war"; c.facts.depth=n; c.facts.seats=tied.slice(); c.facts.named=tied.map(seatId); c.facts.lap=wl;
      sl.riders=listV(tied.map(seatId),true); var c0=up[tied[0]]; if(c0!=null){ var wild=RC()&&A.R&&RC().isWild(A.R,c0); sl.cardp=wild?V("wild cards"):cardPV(c0); c.facts.rank=rankOf(c0); }
      if(tied.length===2){ t.two=1; sl.a=nameRec(seatId(tied[0])).full; sl.b=nameRec(seatId(tied[1])).full; }
      if(tied.length>=3){ t.many=1; sl.k=numV(tied.length); }
      if(tied.some(function(s){ return placeIn(L,s)===1; })) t.lead=1;
      var hs=tied.filter(isHumanSeat); if(hs.length){ t.you=1; sl.you=nameRec(seatId(hs[0])).full; c.human=true; c.facts.you=seatId(hs[0]); sl.others=listV(tied.filter(function(s){ return s!==hs[0]; }).map(seatId),true); }
      if(n===3) t.d3=1;                                    /* exactly a triple war: only these lines may say "triple" or "a third time" */
      if(n>=4){ t.deep=1; sl.depthw=V(depthWord(n)); }     /* four ties and more: the lines that name the depth (quadruple, quintuple ...) */
      c.story={kind:"war",riders:tied.slice(),label:n>=4?depthWord(n)+" war":n===3?"triple war":n===2?"double war":"a war"};
      return c;
    };
  }
  function onWin(e){ var r=A.race; if(!r) return; r.winEv={s:e.s,n:e.n,war:e.war,c:e.c}; if(e.war>0){ r.warsWon[e.s]=(r.warsWon[e.s]||0)+1; }
    (r.lapWins=r.lapWins||{})[e.s]=(r.lapWins[e.s]|0)+1;
    /* talk: the war that decided a fight (its riders, the card they tied on, the depth, who won it and with what) */
    if(e.war>0&&r.curWar&&r.curWar.lap===r.lap&&r.curWar.seats.indexOf(e.s)>=0){ var w=r.curWar; (r.warLog=r.warLog||[]).push({lap:w.lap,seats:w.seats.slice(),card:w.card,depth:Math.max(w.depth,e.war),win:e.s,wc:e.c}); }
    r.curWar=null; }
  function onHoleshot(e){
    var r=A.race; if(!r) return; r.hs=e.s;
    /* the leader is at turn 1 after THIS course's share of the first lap (the race's own number: 10 s at Seattle, not the old 12 percent: the call came 5 s before anybody was there); the 3D picture pulls the call to the very moment (shown); 1.22: off a standing start the leader is there a little later than the share says) */
    var tm=A.G&&A.G.race&&A.G.race.tm, sh=tm&&tm.v===4&&tm.t1>0&&tm.t1<1?tm.t1:0, L1=lapLen(1), d=Math.max(1500,sh?Math.min(L1*sh*1.22,22000):Math.min(L1*0.12,8000));
    r.t1At=(r.gateAt||A.now)+d;   /* (number 28: when the leader is at turn one) */
    q("holeshot",{role:"C",ctx:holeshotCtx(e.s),due:Math.max(A.now,(r.gateAt||A.now)+d),ttl:6,followP:L1>=15000?0.5:0.2,story:"holeshot"}); recGateFirst();
  }
  /* number 28 (recorded mode): the 2D view reports the holeshot a second after the drop, when the recorded Wes has not opened his mouth yet (the booth is quiet until 1.5 s after it): "Stewart gets the holeshot!" ... "And they're off!". First the gate, the holeshot right behind it */
  function recGateFirst(){ var r=A.race; if(!REC||!r||!r.gateAt||!A.q.some(function(x){ return x.ev==="gate_drop"; })) return; A.q.forEach(function(x){ if(x.ev==="holeshot"&&x.due<r.gateAt+2300) x.due=r.gateAt+2300; }); }
  function holeshotCtx(s){ return function(){ var c=baseCtx(), id=seatId(s); c.facts.ev="holeshot"; c.nameAlways=true; c.facts.rid=id; c.facts.seat=s; c.facts.named=[id]; riderSlots(c.slots,id); var n=nameRec(id); if(n.human){ c.tags.you=1; c.human=true; } if(n.make) c.tags.make=1; if(id===redNow()) c.tags.red=1; c.story={kind:"holeshot",riders:[s]}; return c; }; }
  function onYellow(e){
    var r=A.race; if(!r) return;
    var y=r.yellowNext;   /* one yellow event per rider who went down in this war: they share the lap and the place */
    if(y&&y.lap===e.lap&&y.sector===e.sector){ if(y.seats.indexOf(e.s)<0) y.seats.push(e.s); y.s=e.s; }
    else r.yellowNext={lap:e.lap,sector:e.sector,s:e.s,seats:[e.s]};
    r.yellowSector=e.sector;
  }
  function onOut(e){
    var r=A.race; if(!r) return;
    var seats=(e.seats||[]).slice(); if(!seats.length) return;
    r.outQ=(r.outQ||[]).concat([{seats:seats,short:e.e==="short"}]);
  }
  function onDeadlock(e){ var r=A.race; if(!r) return; r.dead={seats:e.seats.slice(),n:e.n}; }
  function onKitty(e){ var r=A.race; if(!r||r.kittySaid) return; r.kittySaid=true; r.kitty={s:e.s,n:e.n}; }

  /* the moment (screen time) the picture shows rider s make the pass of lap b that puts him in place pos (pos -1: his last pass of the lap),
     from the time model's passes; no model or no such pass: def */
  function passAt(b,s,pos,def){
    var T=TMm(); if(!T) return def; var R=A.R, ev=null, i; for(i=R.tm.laps.length-1;i>=0;i--) if(R.tm.laps[i].k===b){ ev=R.tm.laps[i].ev; break; } if(!ev) return def;
    var hit=null; ev.forEach(function(e){ if(e.e!=="pass"||e.a!==s||e.crash) return; if(pos>0&&e.pos!==pos) return; if(!hit||(pos<0&&e.at>hit.at)||(pos>0&&e.at<hit.at)) hit=e; });
    if(!hit) return def; var tp=null; try{ tp=T.timeAt(R,s,b-1+hit.at); }catch(x){ tp=null; } if(tp==null) return def;
    return Math.max(A.now+100,screenAt(tp)+300);
  }
  /* ---------------- after a lap's result: what the field will ride this lap, and what the booth says about it ---------------- */
  /* the gate-drop pile-up (the lowest card off the gate): called at once, as the bikes go down (the lap is not over: no lap bookkeeping here) */
  function onPile(e){
    var r=A.race; if(!r||r.sim||!e.seats||!e.seats.length) return;
    if(!r.cur) r.cur=gateOrder();
    var cq=e.seats.map(function(x){ return {e:"crash",s:x,kind:"remount",depth:0,by:-1,pile:1,lap:r.lap}; });
    var at=A.now+200, cit=q("crash_pile",{role:"C",ctx:crashCtx(cq,0.06,0),due:at,ttl:7,followP:0.7,key:"crash@pile",story:"crash",subj:e.seats.slice()});
    cq.forEach(function(x){ var ent={s:x.s,lap:r.lap,kind:x.kind,from:placeIn(r.cur,x.s),at:at}; (r.crashLog=r.crashLog||[]).push(ent); if(cit) (cit.crashRefs=cit.crashRefs||[]).push(ent); });
  }
  function onLapDone(){
    var r=A.race, R=A.R; if(!r||!R) return;
    var cur=rstand(); r.prev=r.cur||gateOrder(); r.cur=cur;
    var prev=r.prev, b=r.lap, L=lapLen(b), t0=r.lapAt, last=b===r.len||R.over;
    r.rideAt=A.now; r.rideLap=b;
    var lead=cur[0]; if(lead){ r.led[lead.s]=(r.led[lead.s]|0)+1; r.ledRun=r.lastLeader===lead.s?(r.ledRun|0)+1:1; r.lastLeader=lead.s; }
    if(b===1&&!r.sp1) cur.forEach(function(x,i){ r.startPlace[x.s]=i+1; });
    var passT=t0+Math.max(L*0.35,(r.warLap?2500:0)), main=null, used={}, fp=L>=40000?0.35:L>=15000?0.15:0;
    var w=r.winEv;
    /* crashes: called where the race view shows them (sector x lap, or the view's own moment) */
    if(r.crashQ.length){
      var cq=r.crashQ.slice(), sector=r.yellowSector!=null?r.yellowSector:0.5, at=t0+Math.max(Math.min(L*sector,L*0.92),Math.min(2000,L*0.25));
      if(TMm()){ try{ var hw=TMm().holdWindow(R,cq[0].s,b); if(hw&&isFinite(hw[0])) at=Math.max(A.now+300,screenAt(hw[0])+250); }catch(x){} }   /* mxtime: the moment he goes down on the race clock */
      var gain=r.crashGain|0;
      var cit;
      if(cq.every(function(x){ return x.pile; })) cit=q("crash_pile",{role:"C",ctx:crashCtx(cq,sector,gain),due:at,ttl:7,followP:0.7,key:"crash@"+b,story:"crash",subj:cq.map(function(x){ return x.s; })});
      else if(cq.length>=2) cit=q("multi_crash",{role:"C",ctx:crashCtx(cq,sector,gain),due:at,ttl:7,followP:0.8,key:"crash@"+b,story:"crash",subj:cq.map(function(x){ return x.s; })});
      else cit=q(cq[0].kind==="out"?"crash_out":"crash_remount",{role:"C",ctx:crashCtx(cq,sector,gain),due:at,ttl:7,followP:cq[0].kind==="out"?0.85:0.7,key:"crash@"+b,story:"crash",subj:[cq[0].s]});
      cq.some(function(x){ return x.kind==="out"&&!x.pile&&injDown(x.s,cit,at); });   /* number 9: a man hurt in it (one of a pair too): the medical team, and nobody shouts */
      cq.forEach(function(x){ used[x.s]=1; var ent={s:x.s,lap:b,kind:x.kind,from:placeIn(prev,x.s)||placeIn(cur,x.s),at:at}; (r.crashLog=r.crashLog||[]).push(ent); if(cit) (cit.crashRefs=cit.crashRefs||[]).push(ent); });   /* talk: what each crash cost, told later (by the lap its call was heard on) */
    }
    /* the main story of the lap */
    var le=r.leadEv;
    /* short laps: a lead change gets a call at most every other lap (never skipped on the last two laps or for the people) */
    if(le&&L<15000&&b-(r.lastLeadCall|0)<2&&b<r.len-1&&!isHumanSeat(le.s)){ r.changes++; r.changeLaps.push(b); le=null; }
    if(le){ r.lastLeadCall=b;
      r.changes++; r.changeLaps.push(b);
      var ev=last?"last_lap_battle":"lead_change";
      main=q(ev,{role:"C",ctx:leadCtx(le,last),due:passAt(b,le.s,1,A.now+100),ttl:5,followP:L>=15000?0.6:0.25,story:last?"last-lap":"lead-change",subj:[le.s]}); if(main) main.passPos=1;
      used[le.s]=1;
    }
    var tcDone=false;
    if(r.cut>0&&prev&&prev.length&&b>=2){
      var tp=transferPair(prev,cur,r.cut);
      if(tp){
        r.tcLaps=(r.tcLaps|0)+1;   /* laps on which somebody crossed the line: "that's N times it has changed" counts these, called or not */
        var lateL=b>r.len*2/3;
        if(last&&!le) { main=q("last_lap_battle",{role:"C",ctx:transferCtx(tp,true),due:A.now+300,ttl:5,followP:0.5,story:"last-lap"}); tcDone=true; }
        else if(b-r.lastTC>=(lateL?2:3)){ r.lastTC=b; r.tcCount=(r.tcCount|0)+1; q("transfer_change",{role:lateL?"C":"any",pri:lateL?3:1,rank:7,ctx:transferCtx(tp,false),due:A.now+500,ttl:6,followP:0.3,story:"bubble"}); tcDone=true; }
        used[tp.sIn]=1;
      }
    }
    var moves=cur.map(function(x){ var p0=placeIn(prev,x.s); return {s:x.s,p:x.place,p0:p0,d:p0-x.place}; });
    /* the lap winner's charge: in War the lap's winner takes the whole pot, so he always surges; the booth calls it when it matters
       (into the top five, a war won, a wild card) and only now and then from deep in the pack, never on the opening lap (the holeshot
       is that story) and never a war that put somebody on the ground (the crash call is that story) */
    if(!main&&w&&b>1){
      var wm=moves.filter(function(m){ return m.s===w.s; })[0], big=(r.n>=30?5:3), front=wm&&wm.p<=5, deep=wm&&wm.p>8;
      var wild=w.war===0&&RC()&&A.R&&RC().isWild(A.R,w.c), crashWar=w.war>=2&&r.crashQ.length>0;
      if(last&&!front&&!isHumanSeat(w.s)) { /* the last lap belongs to the front */ }
      else if(wild){ main=q("wild_card",{ctx:winCtx("wild_card",w,wm),due:passT,ttl:6,followP:fp,subj:[w.s]}); }
      else if(w.war>0&&!crashWar&&(front||w.war>=2||isHumanSeat(w.s)||chance(0.55))){ main=q("war_won",{ctx:winCtx("war_won",w,wm),due:passT,ttl:6,story:"pass",subj:[w.s],followP:fp}); }
      else if(crashWar){ }
      else if(wm&&wm.d>0&&wm.p>=2&&wm.p<=5&&(wm.d<big||chance(0.5))){ main=q("pass_top",{ctx:passCtx(wm,prev),due:passAt(b,w.s,wm.p,A.now+200),ttl:6,subj:[w.s],followP:fp}); if(main) main.passPos=wm.p; }
      else if(wm&&wm.d>=big&&(!deep||chance(0.45)||isHumanSeat(w.s))){ main=q("big_move",{ctx:moveCtx("big_move",wm),due:passAt(b,w.s,-1,A.now+200),ttl:6,subj:[w.s],followP:fp}); if(main) main.passPos=wm.p; }
      else if(r.lapWinN/(b-1)<0.6&&lapLen(b)>=8000&&!deep){ main=q("lap_win",{ctx:winCtx("lap_win",w,wm),due:passT,ttl:6,subj:[w.s],followP:fp*0.7}); r.lapWinN=(r.lapWinN|0)+1; }
      used[w.s]=1;
    }
    /* the last lap with no change at the front: the leader bringing it home */
    if(last&&!le&&!tcDone&&b>1&&cur[0]&&prev[0]&&cur[0].s===prev[0].s) q("last_lap_lead",{role:"C",ctx:lastLeadCtx(),due:t0+L*0.45,ttl:8,pri:2,followP:L>=40000?0.3:0,story:"leader",subj:[cur[0].s]});
    /* a second move: a big gainer near the front who is not the winner, or a new podium rider (not every lap) */
    if(L>=15000&&b>1&&!last&&b-(r.lastMove2|0)>=2){
      var big2=moves.filter(function(m){ return !used[m.s]&&m.d>=(r.n>=30?7:5)&&m.p<=8; }).sort(function(a,c2){ return c2.d-a.d; })[0];
      if(big2){ r.lastMove2=b; q("big_move",{ctx:moveCtx("big_move",big2),due:A.now+300,ttl:6,pri:1,subj:[big2.s]}); used[big2.s]=1; }
      else { var pod=moves.filter(function(m){ return !used[m.s]&&m.p>=2&&m.p<=3&&m.p0>=4; })[0]; if(pod){ r.lastMove2=b; q("pass_top",{ctx:passCtx(pod,prev),due:A.now+300,ttl:6,pri:1,subj:[pod.s]}); used[pod.s]=1; } }
    }
    /* the people's own riders: up and down (at most every other lap or 20 s, unless the transfer line, the podium or the top ten is
       crossed, or it is a big change) */
    var youCap=L>=90000?2:1, youN=0, swing=Math.max(6,Math.round(r.n/4));   /* in War a place jumps about every lap: only a crossing or a big swing is news */
    moves.slice().sort(function(a,c2){ return Math.abs(c2.d)-Math.abs(a.d); }).forEach(function(m){
      if(!isHumanSeat(m.s)||used[m.s]||m.d===0||b===1||youN>=youCap||(REC&&TMm())) return;   /* (recorded mode on the time model: youWatch() calls it as the picture shows it) */
      var cross=(r.cut>0&&((m.p0>r.cut&&m.p<=r.cut)||(m.p0<=r.cut&&m.p>r.cut)))||((m.p0>3)!==(m.p>3))||((m.p0>10)!==(m.p>10))||Math.abs(m.d)>=swing;
      var lastAt=r.humanCd[m.s]||-1e9; if(A.now-lastAt<(cross?Math.max(20000,L*0.9):Math.max(30000,L*2.4))) return;
      r.humanCd[m.s]=A.now; youN++; used[m.s]=1;
      q(m.d>0?"you_up":"you_down",{ctx:youCtx(m),due:A.now+400,ttl:6,pri:cross?2:1,story:"you",subj:[m.s],followP:L>=15000?0.5:0});   /* mxann4: Hutch answers Wes's call now and then */
    });
    /* way more action (the CEO): the passes the picture shows, called as they happen. The time model knows every pass of this lap and where on
       the lap it comes (at); the call is due at that moment and the page's shown("pass") pulls it to the very frame. Never the lead (the lead
       change is that call), never a rider already called this lap, never a pass on a crashed rider (the crash call is that story); the front
       and the people first; one a lap on a short lap, two on a stadium lap, three on an outdoor lap. */
    var Tm=TMm();
    if(Tm&&b>=2&&L>=15000){
      var lev=null; for(var li=R.tm.laps.length-1;li>=0;li--) if(R.tm.laps[li].k===b){ lev=R.tm.laps[li].ev; break; }
      var capP=L>=90000?3:L>=40000?2:1, nP=0, seen={};
      (lev||[]).filter(function(e){ return e.e==="pass"&&!e.crash&&e.pos>=2&&(e.pos<=8||isHumanSeat(e.a)||isHumanSeat(e.d)); })
        .sort(function(x,y){ return ((isHumanSeat(y.a)||isHumanSeat(y.d))?1:0)-((isHumanSeat(x.a)||isHumanSeat(x.d))?1:0)||x.pos-y.pos||x.at-y.at; })
        .forEach(function(e){
          if(nP>=capP||used[e.a]||seen[e.a]||seen[e.d]) return;
          var tp2=null; try{ tp2=Tm.timeAt(R,e.a,b-1+e.at); }catch(x){ tp2=null; } if(tp2==null||screenAt(tp2)<A.now-3500) return;   /* (made a while ago: no call) */
          nP++; seen[e.a]=1; seen[e.d]=1;
          var tpi=q("track_pass",{ctx:trackPassCtx(e,b,tp2),due:Math.max(A.now,screenAt(tp2)+400),ttl:5,pri:2,subj:[e.a],story:"pass",followP:L>=40000?0.2:0}); if(tpi){ tpi.passPos=e.pos; tpi.passD=e.d; }
        });
    }

    /* outs (no crash: an empty hand), a dead heat, the spare cards */
    (r.outQ||[]).forEach(function(oq){ q("out_of_cards",{ctx:outCtx(oq),due:t0+L*0.45,ttl:8,pri:1}); }); r.outQ=[];
    if(r.dead){ q("deadlock",{ctx:deadCtx(r.dead),due:t0+Math.min(L*0.3,4000),ttl:8,pri:1}); }
    if(r.kitty&&!r.kittyQ){ r.kittyQ=true; q("kitty",{ctx:kittyCtx(r.kitty),due:t0+L*0.6,ttl:10,pri:0}); }
    /* the reads: running order, the fight at the front, the bubble */
    var Ls=L/1000;
    if(!last&&b>1){
      var ro=Ls>=90?1:Ls>=40?2:Ls>=15?3:99; if(Ls>=15&&r.len-b<=3) ro=1;   /* the last laps: the order every lap */
      if(b-r.lastRO>=ro&&!(A.tk.at.top5!=null&&A.now-A.tk.at.top5<45000)){ r.lastRO=b; q("running_order",{ctx:orderCtx("running_order"),due:t0+L*(main?0.62:0.45),ttl:8,pri:1}); }
      var close=cur[1]&&!cur[1].out&&isClose(cur[1],alive(cur));
      r.closeRun=close?(r.closeRun|0)+1:0;
      if(close&&r.closeRun>=2&&b-r.lastLB>=3&&Ls>=12){ r.lastLB=b; q("lead_battle",{ctx:leadBattleCtx(),due:t0+L*0.72,ttl:8,pri:1,story:"battle-lead",subj:[cur[0].s,cur[1].s]}); }
      if(r.cut>0&&!tcDone&&b-r.lastBubble>=(b>r.len*2/3?2:3)&&Ls>=12){ var cr=cur[r.cut-1], bu=cur[r.cut]; if(cr&&bu&&!bu.out&&bubbleNear(cr,bu)){ r.lastBubble=b; q("bubble",{ctx:bubbleCtx(),due:t0+L*0.8,ttl:8,pri:1,story:"bubble",subj:[bu.s,cr.s]}); } }
    }
    if(cur[1]) (r.gapHist=r.gapHist||[]).push({s:cur[1].s,g:gapN(cur[1])});
    r.crashQ=[]; r.leadEv=null;
  }
  /* ---------------- line contexts (the facts are captured now, checked again when spoken) ---------------- */
  /* brief 98: which reason each older line by the kind of fall fits; the other rider of a touch: his name (never a person's: a person is only ever {you}), whether both are down */
  var CKWHY={lowside:["hot"],highside:["hot","swap"],bars:["nose","rut"],"case":["short"],whoops:["whoops","swap"],tangle:["contact"],tip:["rut"]};
  function whoWith(c,o,both){ if(!(o>=0)||!seatId(o)||!nameRec(seatId(o))) return; var id=seatId(o); c.tags[both?"w-both":"w-one"]=1; c.facts.oid=id; if(!isHumanSeat(o)){ riderSlots(c.slots,id,"other"); c.tags["w-with"]=1; c.facts.named.push(id); } }
  var CKINDS=["lowside","highside","bars","case","whoops","tangle","tip"];   /* the kinds of fall r3d-crash.js draws (the view's) */
  function crashCtx(cq,sector,gain){
    var r=A.race, cur=r.cur.slice(), b=r.lap;
    return function(){
      var c=baseCtx(), sl=c.slots, t=c.tags, s0=cq[0].s, id=seatId(s0);
      c.facts.ev="crash"; c.facts.crash=cq.map(function(x){ return {s:x.s,id:seatId(x.s),kind:x.kind,lap:x.lap}; }); c.facts.named=cq.map(function(x){ return seatId(x.s); });
      c.facts.lap=b;
      riderSlots(sl,id); var n=nameRec(id); if(n.human){ t.you=1; c.human=true; }
      sl.place=ordV(placeIn(cur,s0)); c.facts.place=placeIn(cur,s0); c.facts.rid=id;
      var by=cq[0].by; if(by!=null&&by>=0){ sl.by=nameRec(seatId(by)).last; c.facts.by=seatId(by); }
      if(cq.length>=2){ sl.riders=listV(cq.map(function(x){ return seatId(x.s); }),true); sl.k=numV(cq.length); if(cq.some(function(x){ return x.kind==="out"; })) t.out=1; c.human=cq.some(function(x){ return isHumanSeat(x.s); }); if(cq.length>=3) t.many=1; else t.pair=1; }
      if(cq.every(function(x){ return x.pile; })) t[cq.length>1?"many":"one"]=1;
      if(cq[0].kind==="out"&&gain>0) t.gain=1;
      /* the kind of fall the view drew for this rider (r.viewCrash: shown("crash",{s,kind,ck})): lines that name it (a call about a lowside is only said over a lowside) */
      { var vc=cq.length===1&&!cq[0].pile&&r.viewCrash?r.viewCrash[s0]:null; if(vc&&(vc.lap===b||A.now-vc.at<6000)&&(CKINDS.indexOf(vc.ck)>=0||vc.ck==="slam")){ c.facts.ck=vc.ck;
          /* brief 98: the reason the picture drew (causes.js): the lines that tell it (w-<reason>) first; the older lines by the kind of fall only where they say the same (a "contact" when nobody was touched, a "rut" that was not there: never) */
          if(vc.why){ t["w-"+vc.why]=1; c.facts.why=vc.why; whoWith(c,vc.o,vc.both); }
          if(vc.why?(CKWHY[vc.ck]||[]).indexOf(vc.why)>=0:vc.ck!=="tangle"&&vc.ck!=="tip"){ t[vc.ck]=1; if(!vc.why&&chance(0.75)) c.only=vc.ck; }
          if(vc.why&&chance(0.9)) c.only="w-"+vc.why; } }
      /* the war the crash came out of: "double" is a remount, "triple", "quadruple" ... a crash out (the lines name the depth from the engine's own number) */
      var dp=cq[0].depth|0; if(dp>=2){ sl.depthw=V(depthWord(dp)); c.facts.depth=dp; }
      /* a yellow flag flies on the NEXT lap: none when this was the last lap (the race is over) */
      if(b<r.len&&!(A.R&&A.R.over)) t.yel=1;
      if(r.isFinal&&r.rc&&r.rc.cal&&r.rc.cal.title&&r.F&&r.F.pointsOn==="race"&&r.F.table&&(r.F.table[placeIn(cur,s0)-1]||0)>0) t.points=1;
      var sec=sectionFor(sector); if(sec){ sl.section=sec.n; sl.atSection=sec.at; t.section=1; c.facts.section=sec.type; }
      c.story={kind:"crash",riders:cq.map(function(x){ return x.s; }),section:sec?sec.type:null};
      return c;
    };
  }
  function sectionFor(sector){
    var sec=null;
    if(typeof A.track.sectionAt==="function"){ try{ sec=A.track.sectionAt(sector); }catch(e){ sec=null; } }
    else if(A.track.layout) sec=sectionFromLayout(A.track.layout,sector);
    return secWords(sec);
  }
  function yellowCtx(y){
    return function(){
      var c=baseCtx(), sl=c.slots, t=c.tags; c.facts.ev="yellow"; c.facts.sector=y.sector; c.facts.yellowLap=y.lap;
      var down=(y.seats||(y.s!=null?[y.s]:[])).slice();
      c.facts.named=down.map(seatId).filter(Boolean);   /* who went down: "where he went down" is never said about a home rider */
      if(down.some(isHumanSeat)) c.human=true;
      var sec=sectionFor(y.sector); if(sec){ sl.section=sec.n; sl.atSection=sec.at; t.section=1; c.facts.section=sec.type; }
      c.story={kind:"yellow",section:sec?sec.type:null,riders:down};
      return c;
    };
  }
  function leadCtx(le,last,fix){   /* fix (number 28): the missing call of a change for the lead, said a little later (recLeadFix) */
    var r=A.race, cur=r.cur.slice(), b=r.lap, ch=r.changes, again=r.changeLaps.filter(function(x){ return x>b-3; }).length>=2;
    return function(){
      var c=baseCtx(), sl=c.slots, t=c.tags, id=seatId(le.s);
      if(placeIn(rstand(),le.s)!==1&&!last) return null;     /* still the leader when spoken, or never said */
      if(TMm()&&!last){ var cl=rclock(), lr=cl!=null?liveRows(cl+1500):null; if(lr&&lr[0]&&lr[0].s!==le.s) return null; }   /* mxtime: and the picture shows him in front (a moment of slack for the voice) */
      c.facts.ev=last?"last_lap_battle":"lead_change"; c.nameAlways=true; c.facts.rid=id; c.facts.place=1; c.facts.lap=b; c.facts.named=[id];
      riderSlots(sl,id); var n=nameRec(id); if(n.human){ t.you=1; c.human=true; } if(n.make) t.make=1;
      if(le.from>=0){ riderSlots(sl,seatId(le.from),"other"); c.facts.oid=seatId(le.from); c.facts.named.push(c.facts.oid); if(isHumanSeat(le.from)) c.human=true; }
      sl.place=ordV(1);
      if(REC&&!last){ if(r.tl===le.s||fix) c.noRep=true; if(r.tl===le.s){ t.right=1; c.must="right"; } else if((r.tlAll||{})[le.s]){ t.back=1; if(fix) c.must="back"; } else { t.newl=1; if(fix) c.must="newl"; } }   /* number 28: the listener thinks he leads already ("takes it right back"), he has led before ("is back in front"), he is new there ("new leader") */
      if(again&&ch>=2){ t.again=1; sl.changesN=cntV(ch,"lead change","lead changes"); c.facts.changes=ch; }
      if(last) t.lead=1;
      if(le.from>=0&&b>=4&&(r.led[le.from]|0)>=Math.ceil((b-1)*0.6)){ t.ledlong=1; c.facts.ledOld=r.led[le.from]|0; }   /* "led all that way" only when it is true */
      c.story={kind:last?"last-lap":"lead-change",riders:[le.s].concat(le.from>=0?[le.from]:[])};
      return c;
    };
  }
  /* the transfer line moved: a rider who was outside the places that move on is now inside (sIn: the one nearest the line) and a rider who
     was inside is now outside (sOut: the one just beyond it). null = nobody crossed. lastspot = sIn took exactly the last place that moves
     on, the only case for "the last transfer spot". */
  function transferPair(prev,cur,cut){
    var pp={}, pn={};
    prev.forEach(function(x){ pp[x.s]=x.place; }); cur.forEach(function(x){ pn[x.s]=x.place; });
    var ins=cur.filter(function(x){ return !x.out&&x.place<=cut&&(pp[x.s]||0)>cut; });
    var outs=prev.filter(function(x){ return !x.out&&x.place<=cut&&(pn[x.s]||0)>cut; });
    if(!ins.length||!outs.length) return null;
    ins.sort(function(a,b2){ return b2.place-a.place; }); outs.sort(function(a,b2){ return (pn[a.s]||0)-(pn[b2.s]||0); });
    var i=ins[0], o2=outs[0];
    return {sIn:i.s,sOut:o2.s,inFrom:pp[i.s],inPlace:i.place,outFrom:o2.place,outNow:pn[o2.s],lastspot:i.place===cut,cut:cut};
  }
  function transferCtx(tp,last){
    var r=A.race, cur=r.cur.slice(), b=r.lap, k=r.tcLaps|0, sIn=tp.sIn, sOut=tp.sOut;
    return function(){ if(!stillAt(sIn,placeIn(cur,sIn))) return null;   /* (one truth: still in that place when it is said) */
      var c=baseCtx(), sl=c.slots, t=c.tags, id=seatId(sIn); c.facts.ev=last?"last_lap_battle":"transfer_change"; c.facts.rid=id; c.facts.place=placeIn(cur,sIn); c.facts.lap=b; c.facts.named=[id,seatId(sOut)];
      c.facts.tc={cut:tp.cut,inFrom:tp.inFrom,outFrom:tp.outFrom,outNow:tp.outNow,lastspot:tp.lastspot};
      riderSlots(sl,id); riderSlots(sl,seatId(sOut),"other"); c.facts.oid=seatId(sOut);
      sl.place=ordV(placeIn(cur,sIn)); t.transfer=1; if(tp.lastspot) t.lastspot=1;
      if(isHumanSeat(sIn)){ t.you=1; c.human=true; } else if(isHumanSeat(sOut)){ t.youOut=1; sl.you=nameRec(seatId(sOut)).full; c.human=true; }
      if(k>=2) sl.k=numV(k);
      c.story={kind:"bubble",riders:[sIn,sOut]};
      return c;
    };
  }
  function winCtx(ev,w,wm){
    var r=A.race, cur=r.cur.slice(), b=r.lap, prev=r.prev.slice(), fighters=null;
    return function(){
      var c=baseCtx(), sl=c.slots, t=c.tags, id=seatId(w.s); c.facts.ev=ev; c.facts.rid=id; c.facts.lap=b; c.facts.named=[id];
      riderSlots(sl,id); var n=nameRec(id); if(n.human){ t.you=1; c.human=true; }
      var p=placeIn(cur,w.s), p0=placeIn(prev,w.s); sl.place=ordV(p); c.facts.place=p;
      if(p<p0) t.up=1; else if(p===1) t.lead=1; else t.hold=1;
      if(w.c!=null){ sl.card=cardV(w.c); sl.cardName=V(cardBare(w.c)); c.facts.card=rankOf(w.c); }
      sl.pot=numV(w.n); c.facts.pot=w.n; sl.by=n.last;
      if(ev==="war_won"){
        var los=(r.lastWarSeats||[]).filter(function(s){ return s!==w.s; });
        if(los.length===1){ t.two=1; riderSlots(sl,seatId(los[0]),"other"); c.facts.oid=seatId(los[0]); }
        var hl=los.filter(isHumanSeat); if(!n.human&&hl.length){ t.youOut=1; sl.you=nameRec(seatId(hl[0])).full; c.human=true; }
      }
      c.story={kind:"pass",riders:[w.s]};
      return c;
    };
  }
  function moveCtx(ev,m){
    var r=A.race, b=r.lap;
    return function(){ if(!stillAt(m.s,m.p)) return null; var c=baseCtx(), sl=c.slots, t=c.tags, id=seatId(m.s); c.facts.ev=ev; c.facts.rid=id; c.facts.place=m.p; c.facts.from=m.p0; c.facts.lap=b; c.facts.named=[id];
      riderSlots(sl,id); if(nameRec(id).human){ t.you=1; c.human=true; } sl.place=ordV(m.p); sl.from=ordV(m.p0); sl.gained=numV(m.d); c.facts.gained=m.d; t[m.d>=8?"huge":"small"]=1; c.story={kind:"pass",riders:[m.s]}; return c; };
  }
  /* the rider he passed for that place: the time model's own pass at that place (the one the picture shows), else a rider who was ahead
     of him and is now behind him (never a rider who moved up past the place himself) */
  function passedRider(b,m,prev,cur){
    var R=A.R, ev=null, i, hit=null, best=null, bp=1e9;
    if(R&&R.tm&&R.tm.laps) for(i=R.tm.laps.length-1;i>=0;i--) if(R.tm.laps[i].k===b){ ev=R.tm.laps[i].ev; break; }
    if(ev) ev.forEach(function(e){ if(e.e==="pass"&&e.a===m.s&&!e.crash&&e.pos===m.p&&(!hit||e.at<hit.at)) hit=e; });
    if(hit&&placeIn(cur,hit.d)>m.p) return hit.d;
    cur.forEach(function(x,k){ var p0=placeIn(prev,x.s); if(x.s!==m.s&&p0>0&&p0<m.p0&&k+1>m.p&&k+1<bp){ bp=k+1; best=x.s; } });
    return best;
  }
  function passCtx(m,prev){
    var r=A.race, b=r.lap, other=passedRider(b,m,prev,r.cur||[]);
    return function(){ if(!stillAt(m.s,m.p)) return null; var c=baseCtx(), sl=c.slots, t=c.tags, id=seatId(m.s); c.facts.ev="pass_top"; c.facts.rid=id; c.facts.place=m.p; c.facts.from=m.p0; c.facts.lap=b; c.facts.named=[id];
      riderSlots(sl,id); if(nameRec(id).human){ t.you=1; c.human=true; } sl.place=ordV(m.p); if(m.p<=3) t.podium=1;
      if(other!=null&&other!==m.s){ riderSlots(sl,seatId(other),"other"); c.facts.oid=seatId(other); c.facts.named.push(c.facts.oid); if(isHumanSeat(other)){ c.human=true; t.youOut=1; sl.you=nameRec(c.facts.oid).full; c.only="youOut"; } }
      c.story={kind:"pass",riders:[m.s].concat(other!=null?[other]:[])}; return c; };
  }
  /* a pass on the track (the time model's pass event e of lap b, at clock tp): said once the picture has shown it, while the passer is still
     ahead (a pass undone before it is called is never called) */
  function trackPassCtx(e,b,tp){
    var r=A.race;
    return function(){
      var cl=rclock(); if(cl==null) return null; cl=Math.max(cl,Math.round(tp)+250);
      var lim=TMm().clockLimit(A.R); if(isFinite(lim)&&cl>lim) return null;
      var rows=liveRows(cl); if(!rows) return null;
      var a=rowOf(rows,e.a), d=rowOf(rows,e.d); if(!onTrack(a)||!d||a.place>=d.place) return null;
      var c=talkBase("pass",cl,rows), sl=c.slots, t=c.tags, ia=seatId(e.a), idd=seatId(e.d);
      c.facts.ev="track_pass"; c.facts.seats=[e.a,e.d]; c.facts.lp=a.place; c.facts.lap=b; c.facts.named=[ia,idd]; c.facts.livePlace=a.place;
      riderSlots(sl,ia); riderSlots(sl,idd,"other"); sl.place=ordV(a.place);
      if(a.place<=3) t.podium=1; else if(a.place===5) t.top5=1;
      if(isHumanSeat(e.a)){ t.you=1; sl.you=nameRec(ia).full; c.human=true; } else if(isHumanSeat(e.d)){ t.youOut=1; sl.you=nameRec(idd).full; c.human=true; }
      var tr=trendOf(e.d,e.a,cl,null); if(tr&&tr.kind==="closing") t.closing=1;   /* he had been closing on the rider he passed, lap after lap: the pass was coming */
      c.story={kind:"pass",riders:[e.a,e.d]};
      return c;
    };
  }
  /* ---------------- n16: the inside and outside lines (the CEO: "take the inside or the outside ... a smart rider will be patient, and wait for his move, and then boom") ----------------
     The model's tries (racecraft.js: ev {e:"try", a, d, kind, res: 0 near miss | 1 made | 2 fall, t, t0, x, wait} and {e:"wide", s, t, kind, press}) are called as they happen, by their kind: the look 1.5 s before
     the move, the move itself (line_go), how it ended (line_end: made, a near miss, the door shut, a fall) and a man's mistake (line_wide). Only for riders who matter (a person at home, the podium, a transfer spot,
     a move that took a long wait), at most 1 / 2 / 3 a lap by the lap's length, never two inside 6 s, never over a bigger call (they are the second tier). A made move takes the place of the pass call
     (the pass call is its fallback) and says the place. The kinds are the event's own kinds (a try that raced.js reports as "outside" is called as the outside). */
  var LINEK={inside:"inside",outside:"outside",under:"under",wide:"under",triple:"triple",whoops:"whoops",gas:"gas"};
  function lineMatter(e,s,d,clk,lapR){
    var r=A.race, T=TMm(), sc=0, rows=null;
    if(isHumanSeat(s)||(d!=null&&isHumanSeat(d))) sc=4;
    try{ var lim=T.clockLimit(A.R); if(!(isFinite(lim)&&clk>lim)) rows=liveRows(clk); }catch(x){ rows=null; }
    if(rows){ var ra=rowOf(rows,s), rd=d!=null?rowOf(rows,d):ra; if(!onTrack(ra)||!onTrack(rd)) return 0;
      var pl=Math.min(ra.place,rd.place);
      if(pl<=3) sc=Math.max(sc,3); else if(r.cut>0&&pl>=r.cut-1&&pl<=r.cut+1) sc=Math.max(sc,2); else if(pl<=5||(pl<=8&&e.wait!=null&&e.wait>=lapR)) sc=Math.max(sc,1); }
    if(e.wait!=null&&e.wait>=1.8*lapR) sc=Math.max(sc,2);
    return sc;
  }
  function lineCtx(ev,e,b,mode,lapR){
    return function(){
      var r=A.race, T=TMm(); if(!r||!T) return null;
      var cl=rclock(); if(cl==null) return null;
      var wide=mode==="wide", t0=wide?e.t:e.t0;
      if(mode==="end") cl=Math.max(cl,Math.round(e.t)+500);
      else if(mode==="look"?cl>t0+400:mode==="go"?cl>(e.res===1?e.t:t0+4000):cl>e.t+9000) return null;   /* (the moment has gone by) */
      var lim=T.clockLimit(A.R); if(isFinite(lim)&&cl>lim) return null;
      var rows=liveRows(cl); if(!rows) return null;
      var sa=wide?e.s:e.a, ra=rowOf(rows,sa), rd=wide?null:rowOf(rows,e.d); if(!onTrack(ra)||(!wide&&!onTrack(rd))) return null;
      var c=talkBase("pass",cl,rows), sl=c.slots, t=c.tags, ia=seatId(sa), idd=wide?null:seatId(e.d);
      c.facts.ev=ev; c.facts.seats=wide?[sa]:[e.a,e.d]; c.facts.lap=b; c.facts.named=wide?[ia]:[ia,idd]; c.facts.livePlace=ra.place;
      riderSlots(sl,ia); if(idd!=null) riderSlots(sl,idd,"other");
      var kt=LINEK[e.kind]; if(kt) t[kt]=1; if(wide&&e.press) t.press=1;
      if(!wide){ if(mode==="end"){ if(e.res===1) t.made=1; else if(e.res===2) t.fall=1; else { t.near=1; if(e.kind==="inside") t.door=1; } }
        if(e.back&&(mode==="go"||e.res===1)) t.back=1;
        if(e.wait!=null&&e.wait>=0.8*lapR) t.w1=1; if(e.wait!=null&&e.wait>=1.8*lapR) t.w2=1; }
      if(mode==="end"&&e.res===1&&ra.place<=10){ sl.place=ordV(ra.place); t.pl=1; c.only="pl"; }
      if(isHumanSeat(sa)){ t.you=1; sl.you=nameRec(ia).full; c.human=true; c.onlyYou=(mode!=="end"||!e.goSaid); c.nameAlways=true; } else if(!wide&&isHumanSeat(e.d)) c.human=true;
      if(mode==="end"){ if(e.goSaid) t.go=1; else t.nm=1; } if(mode==="go") c.done=function(){ e.goSaid=1; };
      c.story={kind:"pass",riders:wide?[sa]:[e.a,e.d]};
      return c;
    };
  }
  function lineScan(){   /* every tick: the beats the model has written since the last look (the model is ahead of the picture by a few seconds) */
    var r=A.race, R=A.R; if(!r||!R||!R.tm||!R.tm.rc||!R.tm.ev||!r.gated||r.done||r.flagged||!TMm()) return;
    var k=R.tm.k; if(r.lineK===k) return; r.lineK=k; var b=Math.max(1,r.lap|0), L=lapLen(b); if(!(L>=15000)) return;
    try{ lineCalls(b,L); }catch(lx){ if(o.debug) throw lx; } }
  function lineCalls(b,L){
    var r=A.race, R=A.R, tm=R.tm, lapR=(tm.p>0?tm.p:60)*1000, cap=L>=90000?3:L>=40000?2:1, tk=r.tryK|0, mx=tk, evs=[], list=[], st=r.lineSt; if(!st||st.b!==b) st=r.lineSt={b:b,n:0,taken:{}}; var taken=st.taken;
    tm.ev.forEach(function(bk){ if(bk.k<=tk) return; if(bk.k>mx) mx=bk.k; (bk.ev||[]).forEach(function(e){ if(e.e==="try"||e.e==="wide") evs.push(Object.assign({},e)); }); });
    r.tryK=mx; if(!evs.length) return;
    evs.forEach(function(e){ if(e.e==="try"&&e.res===1){ var m=r.lineMade; if(m&&m.a===e.d&&m.d===e.a&&e.t-m.t<lapR*1.5) e.back=1; r.lineMade={a:e.a,d:e.d,t:e.t}; } });
    evs.forEach(function(e){ var w=e.e==="wide", s=w?e.s:e.a, d=w?null:e.d, sc=lineMatter(e,s,d,w?e.t:e.t0,lapR); if(w){ if(!e.press) return; sc=Math.min(sc,2); } if(sc>=(e.res===0?3:1)) list.push({e:e,s:s,d:d,sc:sc}); });
    list.sort(function(x,y){ return y.sc-x.sc||x.e.t-y.e.t; });
    r.lineDue=r.lineDue||[];
    var far=function(due){ return r.lineDue.every(function(z){ return Math.abs(z-due)>=6000; }); };
    list.forEach(function(x){
      if(st.n>=cap||taken[x.s]||(x.d!=null&&taken[x.d])) return;
      var e=x.e, wide=e.e==="wide", tS=wide?e.t:e.t0, due=screenAt(wide?e.t:tS)+300, endDue=wide?due:screenAt(e.t)+500, it=null, hasGo=false;
      if(!(due>=A.now-200)&&(wide||e.res!==1)) return;   /* it is over already */
      if(!wide&&e.res===1&&due<A.now-200) due=A.now;
      if(!far(wide||e.res!==1?due:Math.max(due,endDue))) return;
      var tp=null; if(!wide&&e.res===1) A.q.forEach(function(z){ if(z.ev==="track_pass"&&z.subj&&z.subj[0]===e.a&&z.passD===e.d) tp=z; });
      var hash=(e.a|0)*7+(e.d|0)*13+b, fp=L>=40000?0.4:0.2;
      if(wide){ it=q("line_wide",{role:"C",ctx:lineCtx("line_wide",e,b,"wide",lapR),due:due,ttl:5,pri:1,subj:[x.s],story:"pass",followP:e.press?fp:0}); if(it) r.lineDue.push(due); }
      else {
        if(x.sc>=3&&hash%2===0&&due-1500>A.now+300){ var lk=q("line_look",{role:"C",ctx:lineCtx("line_look",e,b,"look",lapR),due:due-1500,ttl:3,pri:1,subj:[x.s],story:"pass"}); if(lk) r.lineDue.push(due-1500); }
        var gi=null; if(x.sc>=2&&due>=A.now-200&&(e.res!==1||endDue-due>=1800||hash%3===0)){ gi=q("line_go",{role:"C",ctx:lineCtx("line_go",e,b,"go",lapR),due:due,ttl:4,pri:2,subj:[x.s],story:"pass"}); if(gi){ r.lineDue.push(due); hasGo=true; } }
        var ed=hasGo?Math.max(endDue,due+2600):Math.max(endDue,A.now);
        var opt={role:"C",ctx:lineCtx("line_end",e,b,"end",lapR),due:ed,ttl:6,pri:2,subj:[x.s],story:"pass",followP:e.res===1?fp:0.15};
        if(gi){ opt.after=gi.id; opt.delay=250; }
        if(tp) opt.alt={ev:"track_pass",role:"C",ctx:tp.ctx};
        it=q("line_end",opt); if(it){ r.lineDue.push(ed); if(tp){ it.passPos=tp.passPos; it.passD=tp.passD; dropQ(function(z){ return z===tp; }); } } }
      if(it||hasGo){ st.n++; taken[x.s]=1; if(x.d!=null) taken[x.d]=1; }
    });
    if(r.lineDue.length>12) r.lineDue.splice(0,r.lineDue.length-12);
  }
  function youCtx(m){
    var r=A.race, b=r.lap;
    return function(){ if(!stillAt(m.s,m.p)) return null; var c=baseCtx(), sl=c.slots, t=c.tags, id=seatId(m.s); c.facts.ev=m.d>0?"you_up":"you_down"; c.facts.rid=id; c.facts.place=m.p; c.facts.from=m.p0; c.facts.lap=b; c.facts.named=[id];
      sl.you=nameRec(id).full; t.you=1; c.human=true; sl.place=ordV(m.p); sl.from=ordV(m.p0); sl.lostN=cntV(Math.abs(m.d),"spot","spots");
      if(r.cut>0&&((m.d>0&&m.p<=r.cut&&m.p0>r.cut)||(m.d<0&&m.p>r.cut&&m.p0<=r.cut))) t.transfer=1;
      /* podium: on it now. top10: has just come INTO the top ten. near10: still outside it, 11th to 15th ("the top ten is coming") */
      if(m.d>0&&m.p<=3) t.podium=1; if(m.d>0&&m.p<=10&&m.p0>10) t.top10=1; if(m.d>0&&m.p>10&&m.p<=15) t.near10=1;
      c.story={kind:"you",riders:[m.s],label:nameRec(id).whole.c}; return c; };
  }
  function orderCtx(ev){
    var r=A.race, b=r.lap, cur=r.cur.slice(), prev=(r.prev||[]).slice(), ledRun=r.ledRun|0, gh=(r.gapHist||[]).slice(0,ev==="first_lap_order"?0:undefined),
        ledAll=!!(cur[0]&&b>=4&&(r.led[cur[0].s]|0)===b)&&!recPassed();   /* the leader has led every lap so far (the only case for "has controlled this from the front") */
    return function(){
      var c=baseCtx(), sl=c.slots, t=c.tags; c.facts.ev=ev; c.facts.lap=b;
      var al=cur.filter(function(x){ return !x.out; }); if(al.length<3) return null;
      if(ev!=="first_lap_order"){ var now=rstand(); if(now.length&&now[0].s!==cur[0].s) return null; }
      var lv=rstand(); if(lv.length&&lv[0].live){ cur=lv; al=cur.filter(function(x){ return !x.out; }); if(al.length<3) return null; }   /* (one truth: the order as it is on the track when the line is said, not as it was when it was planned) */
      orderSlots(sl,cur);
      c.facts.order=al.slice(0,5).map(function(x){ return seatId(x.s); }); c.facts.named=c.facts.order.slice(0,3);
      if(prev.length&&prev[0]&&prev[0].s===cur[0].s&&ledRun>=2){ t.same1=1; sl.k=numV(ledRun); if(ledAll&&ev==="running_order"){ t.long1=1; c.facts.ledAll=true; }
        if(REC&&ledRun>=3&&b<=r.len/2&&!r.changeLaps.some(function(x){ return x>b-4; })&&[0,1,2].every(function(i){ return prev[i]&&cur[i]&&prev[i].s===cur[i].s; })) t.settling=1; }   /* number 28: "the order is settling" when it is */
      if(gh.length>=2&&cur[1]&&gh[gh.length-1].s===cur[1].s&&gh[gh.length-2].s===cur[1].s&&gh[gh.length-2].g>gh[gh.length-1].g&&gh[gh.length-1].g>gapN(cur[1])) t.closing=1;
      if(ev==="first_lap_order"){
        sl.lap=numV(1);
        var star=null, L=sstand(); for(var i=0;i<Math.min(5,L.length);i++){ var s=A.rmap?A.rmap.indexOf(L[i].id):-1; if(s>=0&&L[i].pts>0&&L[i].kind!=="human"){ var p=placeIn(cur,s); if(p>10){ star={id:L[i].id,p:p}; break; } } }
        if(star){ t.star=1; riderSlots(sl,star.id); sl.star=nameRec(star.id).full; sl.place=ordV(star.p); c.facts.star=star.id; c.facts.place=star.p; c.facts.rid=star.id; }
        var hs=al.filter(function(x){ return isHumanSeat(x.s); })[0]; if(hs&&!star){ t.you=1; sl.you=nameRec(seatId(hs.s)).full; sl.place=ordV(placeIn(cur,hs.s)); c.facts.you=seatId(hs.s); c.facts.place=placeIn(cur,hs.s); c.human=true; }
        /* mxann4: Wes on Hutch's pick, buried after the opening lap (once a race) */
        if(memOn()&&!r.teased){ var mpk=memL().picks[r.ri]; if(mpk&&mpk.said&&mpk.id&&!isHumanId(mpk.id)&&riderRoom(mpk.id,r.ri,true)&&memRoom(r.ri,10)){ var mps=(A.rmap||[]).indexOf(mpk.id), mpp=mps>=0?placeIn(cur,mps):0;
          if(mpp>10){ t.pickback=1; sl.pickLast=nameRec(mpk.id).last; sl.pickPlace=ordV(mpp); c.memBy={pickback:[{k:"pick|"+r.ri,v:mpk.id},{k:"lapplace|"+r.ri+"|"+r.key+"|1|"+mpk.id,v:mpp}]}; c.memDone=function(){ r.teased=1; }; if(!star) c.only="pickback"; } } }
      }
      c.story={kind:"leader",riders:[cur[0].s]};
      return c;
    };
  }
  function milestoneCtx(ev,lapShown){
    var r=A.race, cur=(r.cur||[]).slice();
    return function(){
      var c=baseCtx(), sl=c.slots, t=c.tags; c.facts.ev=ev; c.facts.lap=r.lap; c.facts.named=[];
      var lv=rstand(); if(lv.length&&lv[0].live) cur=lv;   /* (one truth: the live order when it is said) */
      orderSlots(sl,cur);
      if(ev==="halfway"){ sl.lap=numV(lapShown); }
      var al=cur.filter(function(x){ return !x.out; });
      if(al.length>=2){ c.facts.order=al.slice(0,3).map(function(x){ return seatId(x.s); }); }
      var left=r.len-r.lap+1; c.facts.left=left; if(left>=2&&lapsKnown()) sl.left=numV(left);
      if(ev==="laps_to_go"&&left===2){ t.two=1; if(al[1]&&isClose(al[1],al.length)) t.close=1; }   /* brief 71: two to go and the first two are close: the lines written for it ("shout two close") */
      if(r.cut>0){ var cr=cur[r.cut-1], bu=cur[r.cut]; if(cr&&bu&&!bu.out&&bubbleNear(cr,bu)){ t.bubble=1; sl.bubble=nameRec(seatId(bu.s)).full; c.facts.bubble=seatId(bu.s); } }
      var hs=al.filter(function(x){ return isHumanSeat(x.s); })[0]; if(hs){ t.you=1; sl.you=nameRec(seatId(hs.s)).full; sl.place=ordV(placeIn(cur,hs.s)); c.facts.you=seatId(hs.s); c.facts.place=placeIn(cur,hs.s); c.human=true; }
      c.story={kind:"leader",riders:al[0]?[al[0].s]:[]};
      return c;
    };
  }
  function whiteCtx(){
    var r=A.race, cur=(r.cur||[]).slice();   /* the order AT THE LINE as the last lap starts */
    return function(){
      var c=baseCtx(), sl=c.slots, t=c.tags; c.facts.ev="white_flag"; c.facts.lap=r.lap; c.facts.named=[];
      var lv=rstand(); if(lv.length&&lv[0].live) cur=lv;   /* (one truth: the live order when it is said) */
      orderSlots(sl,cur);
      var al=cur.filter(function(x){ return !x.out; });
      if(al[1]&&isClose(al[1],al.length)) t.close=1;
      if(r.cut>0){ var cr=cur[r.cut-1], bu=cur[r.cut]; if(cr&&bu&&!bu.out&&bubbleNear(cr,bu)){ t.bubble=1; sl.bubble=nameRec(seatId(bu.s)).full; c.facts.bubble=seatId(bu.s); } }
      var hs=al.filter(function(x){ var p=placeIn(cur,x.s); return isHumanSeat(x.s)&&(p<=5||(r.cut>0&&Math.abs(p-r.cut)<=1)); })[0]; if(hs){ t.you=1; sl.you=nameRec(seatId(hs.s)).full; sl.place=ordV(placeIn(cur,hs.s)); c.facts.you=seatId(hs.s); c.facts.place=placeIn(cur,hs.s); c.facts.atLine=true; c.human=true; }
      if(al.length>=2) c.facts.order=al.slice(0,2).map(function(x){ return seatId(x.s); });
      c.story={kind:"white-flag",riders:al[0]?[al[0].s]:[]};
      return c;
    };
  }
  function lastLeadCtx(){
    var r=A.race, cur=r.cur.slice();
    return function(){ var c=baseCtx(), sl=c.slots, t=c.tags; c.facts.ev="last_lap_lead"; c.nameAlways=true; c.facts.lap=r.lap;
      var lv=rstand(); if(lv.length&&lv[0].live){ cur=lv; }   /* (one truth: the leader when it is said, and the rider behind him now) */
      orderSlots(sl,cur);
      var al=cur.filter(function(x){ return !x.out; }); if(al.length<2) return null;
      c.facts.order=[seatId(al[0].s),seatId(al[1].s)]; c.facts.named=c.facts.order.slice();
      if(isClose(al[1],al.length)) t.close=1; else t.clear=1; if(REC&&gapS(al[1])!=null&&gapS(al[1])<=0.7) t.tight=1;
      if(isHumanSeat(al[0].s)){ t.you=1; sl.you=nameRec(seatId(al[0].s)).full; c.facts.you=seatId(al[0].s); c.human=true; } else if(isHumanSeat(al[1].s)) c.human=true;
      c.story={kind:"leader",riders:[al[0].s,al[1].s]}; return c; };
  }
  function leadBattleCtx(){
    var r=A.race, cur=r.cur.slice();
    return function(){ var lv=rstand(); if(lv.length&&lv[0].live){ if(lv[0].s!==cur[0].s||!lv[1]||lv[1].s!==cur[1].s||lv[1].out) return null; cur=lv; }   /* (one truth: the same two riders first and second when it is said, the gap of now) */
      var c=baseCtx(), sl=c.slots; c.facts.ev="lead_battle"; c.facts.lap=r.lap; c.facts.order=[seatId(cur[0].s),seatId(cur[1].s)]; c.facts.gap=cur[1].gap; if(gapS(cur[1])!=null) c.facts.secs=gapS(cur[1]); c.facts.named=c.facts.order.slice();
      if(rstand()[0].s!==cur[0].s) return null; if(REC&&gapS(cur[1])!=null){ if(gapS(cur[1])>1.6) return null; if(gapS(cur[1])<=0.7) c.tags.tight=1; } if(isHumanSeat(cur[0].s)||isHumanSeat(cur[1].s)) c.human=true; c.story={kind:"battle-lead",riders:[cur[0].s,cur[1].s]}; return c; };
  }
  function bubbleCtx(){
    var r=A.race, cur=r.cur.slice(), cr=cur[r.cut-1], bu=cur[r.cut];
    return function(){ var c=baseCtx(), sl=c.slots, t=c.tags; c.facts.ev="bubble"; c.facts.lap=r.lap; c.facts.cutRider=seatId(cr.s); c.facts.bubble=seatId(bu.s); c.facts.named=[seatId(cr.s),seatId(bu.s)];
      sl.cutRider=nameRec(seatId(cr.s)).full; sl.bubble=nameRec(seatId(bu.s)).full; var bd=between(cr,bu); sl.cards=bd!=null?(bd>=0.05?secV(bd):null):cntV(Math.max(0,cr.count-bu.count),"card","cards"); c.facts.cards=cr.count-bu.count; if(bd!=null) c.facts.secs=bd;
      if(bd==null&&cr.count===bu.count) sl.cards=null;
      if(isHumanSeat(bu.s)){ t.you=1; sl.you=nameRec(seatId(bu.s)).full; c.human=true; } else if(isHumanSeat(cr.s)) c.human=true;
      c.story={kind:"bubble",riders:[bu.s,cr.s]}; return c; };
  }
  function outCtx(oq){
    var r=A.race, b=r.lap;
    return function(){ var c=baseCtx(), sl=c.slots, t=c.tags, s=oq.seats; c.facts.ev="out_of_cards"; c.facts.seats=s.slice(); c.facts.lap=b; c.facts.named=s.map(seatId);
      if(s.length>1){ t.many=1; sl.riders=listV(s.map(seatId),true); } riderSlots(sl,seatId(s[0])); c.facts.rid=seatId(s[0]); if(oq.short) t.short=1; if(s.some(isHumanSeat)){ t.you=1; c.human=true; } return c; };
  }
  function deadCtx(d){ return function(){ var c=baseCtx(); c.facts.ev="deadlock"; c.facts.seats=d.seats.slice(); c.facts.named=d.seats.map(seatId); c.slots.riders=listV(d.seats.map(seatId),true); c.slots.k=numV(d.n); if(d.seats.some(isHumanSeat)) c.human=true; return c; }; }
  function kittyCtx(k){ return function(){ var c=baseCtx(); c.facts.ev="kitty"; c.facts.rid=seatId(k.s); c.facts.named=[seatId(k.s)]; c.slots.by=nameRec(seatId(k.s)).last; c.slots.k=numV(k.n); if(isHumanSeat(k.s)) c.human=true; return c; }; }

  /* the clock of a timed race: 10, 5, 2 and 1 minutes, then time up */
  function clockCheck(){
    var r=A.race; if(!r||!r.timed||r.lap<1) return;
    var left=clockLeft(); if(left==null) return;
    [600,300,120,60].forEach(function(m){
      if(left<=m&&left>m-45&&!r.clockSaid[m]&&r.timed.sec>m+30){ r.clockSaid[m]=true;
        q("clock",{role:"C",followP:0.25,ctx:function(){ if(r.timeUp) return null; var c=baseCtx(); c.facts.ev="clock"; c.facts.clock=m; c.facts.named=[]; c.slots.clock=clockWords(m+1); var cur=r.cur||[], lvk=rstand(); if(lvk.length&&lvk[0].live) cur=lvk; if(cur[1]&&!cur[1].out){ c.facts.order=[seatId(cur[0].s),seatId(cur[1].s)]; } return c; },ttl:8,pri:1}); }
      else if(left<=m-45) r.clockSaid[m]=true;
    });
    var onClock=!!(A.R&&A.R.tm&&A.R.tm.fmt&&A.R.tm.fmt.min>0);   /* the race clock of the time model: the lap it runs out on is the clock's own, not the researched lap k0 */
    if(left<=0&&!r.timeUp&&(onClock||r.lap===r.timed.k0)){ r.timeUp=true;
      q("time_up",{role:"C",followP:lapLen(r.lap)>=40000?0.4:0,ctx:function(){ if(!onClock&&r.lap!==r.timed.k0) return null; var c=baseCtx(); c.facts.ev="time_up"; c.facts.plus=r.timed.plus; c.facts.lap=r.lap; c.facts.named=[]; c.slots.plus=cntV(r.timed.plus,"lap","laps"); return c; },ttl:8,pri:2}); }
    else if(left<=0) r.timeUp=true;
  }

  /* ---------------- the flag and after ---------------- */
  /* A FINISH IS CALLED WHEN IT HAS HAPPENED (the CEO, 2026-12-26: "Announcers are saying that someone who was 38 seconds behind the leader finishes 7th when they didn't even cross the finish line yet, and they ended up
     finishing 8th"): the flag event comes as the WINNER crosses the line and brings the running order of that second; everybody else is still riding. homeRows() = the order now, on the clock the picture is at (the final
     classification once the race is done); a place is a finish when the man is over the line and nobody ahead of him in the order is still riding: from then on it cannot change. An old race (not a beat race) is decided at the flag. */
  function homeRows(){
    var r=A.race, R=A.R, T=TMm(); if(!r||!T||!R.tm||R.tm.v!==4) return null;
    var m=r._home; if(m&&m.now===A.now&&m.done===r.done) return m.rows;
    var rows=null, pc, c;
    try{ if(r.done) rows=T.standings(R).map(function(x){ return {s:x.s,dnf:x.dnf||null,ft:x.dnf?null:1}; });
      else { pc=pageClock(); c=pc?pc.t:(R.tm.flag!=null&&r.flagAt!=null?R.tm.flag+Math.max(0,A.now-r.flagAt):null); rows=c==null?null:T.walker(R).rows(c); } }catch(e){ if(o.debug) throw e; rows=null; }
    r._home={now:A.now,done:r.done,rows:rows}; return rows;
  }
  function homePlace(s){ var L=homeRows(), i; if(!L) return 0; for(i=0;i<L.length;i++){ if(L[i].dnf) return -1; if(L[i].ft==null) return 0; if(L[i].s===s) return i+1; } return 0; }   /* 0 = not yet; -1 = he does not finish */
  function isBeat(){ var T=TMm(); return !!(T&&A.R.tm&&A.R.tm.v===4); }
  /* number 41: after the winner the camera stays at the line and the men behind him are called as they cross it: second, third, and a finish decided by a bike length (two of them a race at most). A line that comes too late is not said */
  function homeScan(){
    var r=A.race; if(!r||!r.flagged||r.homeEnd||!isBeat()) return; if(r.done||r.skipped||r.left){ r.homeEnd=true; return; }
    var L=homeRows(), i, x, pl, gap, cl; if(!L||!L.length||L[0].ft==null) return; var H=r.home||(r.home={n:1,close:0,said:{}});
    for(i=H.n;i<L.length;i++){ x=L[i]; if(x.dnf){ r.homeEnd=true; return; } if(x.ft==null) return;
      H.n=i+1; pl=i+1; gap=x.ft-L[i-1].ft; cl=gap>=0&&gap<350;
      var gd=!cl&&pl>3&&pl<=9&&!isHumanSeat(x.s)&&(H.good|0)<2&&A.now-(H.goodAt!=null?H.goodAt:-1e9)>2600;   /* (2026-12-27) the top ten come home in words too ("Stewart, in fourth."): one every 2.6 s at most, two a race (a place is never a repeat; "crosses the line" is); the rest of the field crosses in the sound of the bikes */
      if(!(pl<=3||(cl&&pl<=10&&H.close<2)||gd)) continue; if(cl&&pl>3) H.close++; if(gd){ H.good=(H.good|0)+1; H.goodAt=A.now; }
      homeQ(r,x.s,pl,cl,H,x.ft,gap); }
    r.homeEnd=true; }
  function homeTold(r,pl){ return A.hist.some(function(x){ return x.ev==="home_call"&&x.race===r.key&&x.facts&&x.facts.place===pl; }); }
  function homeQ(r,s,pl,cl,H,ft,gap){
    q("home_call",{role:"C",due:A.now,ttl:pl<=3?6:3,post:true,story:"checkered",ctx:function(){ var c=baseCtx(), sl=c.slots, t=c.tags, id=seatId(s), n=nameRec(id); if(!n) return null;
      c.facts.ev="home_call"; c.facts.race=r.key; c.facts.rid=id; c.facts.place=pl; c.facts.named=[id]; riderSlots(sl,id); if(n.human){ t.you=1; c.human=true; } t[pl===2?"p2":pl===3?"p3":pl<=10?"good":"rest"]=1; if(cl){ t.close=1; if(pl>3) c.only="close"; } if(pl>3&&pl<10) sl.place=ordV(pl); if(gap>8000) t.far=1; var pc=pageClock(); if(!pc||pc.t-ft<2500) t.now=1;   /* "crosses the line" only while he does */
      c.nameAlways=true; H.said[s]=pl; c.story={kind:"checkered",riders:[s]}; return c; }}); }
  function onFlag(e){
    var r=A.race; if(!r) return;
    r.flagged=true;
    var b=r.lap, L=lapLen(b), at=Math.max(A.now,r.lapAt+L);
    if(TMm()&&A.R.tm.v===4) at=A.now;   /* brief 106: in a beat race this event comes as the winner crosses the line (beat.js bridge.flag): it is the flag. The lap's estimate said up to 18 s later, and the race was still called for that long after it was won */
    else if(TMm()&&A.R.tm.done&&A.R.tm.flag!=null) at=Math.max(A.now,screenAt(A.R.tm.flag));   /* mxtime: the leader's own line on the race clock */
    r.flagAt=at;
    if(r.leadEv||r.crashQ.length) { /* handled by onLapDone below (same batch) */ }
    var order=e.order.slice(), R=A.R, photo=false;
    if(R&&e.why==="flag"&&order.length>=2){ var a=R.r[order[0]], c2=R.r[order[1]];
      if(R.tm&&MX.Time){ try{ var mg=MX.Time.result(R).margin; photo=mg!=null&&mg<0.3; }catch(x){ photo=false; } }   /* mxtime: a photo finish is under 0.3 s */
      else photo=!a.out&&!c2.out&&a.pk.length===c2.pk.length; }
    r.final={order:order,why:e.why,photo:photo};
    var ck=q(photo?"photo_finish":"checkered",{role:"C",ctx:flagCtx(order,e.why),due:at,ttl:7,followP:photo?0.8:0,story:"checkered"});
    r.flagItem=ck?ck.id:null;
    var wl=q("winner_line",{ctx:winnerCtx(order),due:at,after:ck?ck.id:null,delay:2500,ttl:20,post:true});
    var rr=q("result_rundown",{role:"C",ctx:rundownCtx(order,false),due:at,after:wl?wl.id:(ck?ck.id:null),delay:700,ttl:20,post:true});
    if(isBeat()){   /* the first three are read out when the third is home; every person's own finish as he crosses the line, with the place he really has then */
      if(rr) rr.wait=function(){ var L=homeRows(); if(!L) return A.race.done?1:0; for(var i=0;i<3&&i<L.length;i++) if(!L[i].dnf&&L[i].ft==null) return 0; return 1; };
      order.filter(isHumanSeat).forEach(function(s){ if(s===order[0]) return;   /* (the winner has just been called by his name) */
        var iy=q("result_rundown",{role:"A",ctx:rundownCtx(order,true,s),due:at,ttl:12,post:true}); if(iy) iy.wait=function(){ var pl=homePlace(s), H=A.race&&A.race.home; return pl>0&&H&&H.said[s]?-1:pl; }; });   /* (he has just been called home by Adam: not twice) */
      if(r.isFinal&&rr){ var w2=q("winner_line",{ctx:winner2Ctx(order),due:at,after:rr.id,delay:5000,ttl:30,post:true}); if(w2) w2.second=1; }   /* (2026-12-27) a Main or a moto: while the field is still coming home, a second word on the winner */
      r.postTail=rr?rr.id:(wl?wl.id:(ck?ck.id:null)); return; }
    var hasHuman=order.some(isHumanSeat), ry=hasHuman?q("result_rundown",{role:"A",ctx:rundownCtx(order,true),due:at,after:rr?rr.id:null,delay:500,ttl:20,post:true}):null;
    r.postTail=ry?ry.id:rr?rr.id:(wl?wl.id:(ck?ck.id:null));
  }
  function flagCtx(order,why){
    var r=A.race;
    return function(){ var c=baseCtx(), sl=c.slots, t=c.tags, id=seatId(order[0]); c.facts.ev="checkered"; c.nameAlways=true; c.facts.race=r.key; c.facts.rid=id; c.facts.place=1; c.facts.lap=r.len; c.facts.named=[id];
      riderSlots(sl,id); var n=nameRec(id); if(n.human){ t.you=1; c.human=true; } if(why==="all") t.all=1; c.story={kind:"checkered",riders:[order[0]]}; return c; };
  }
  function winnerCtx(order){
    var r=A.race, s=order[0], R=A.R;
    return function(){ var c=baseCtx(), sl=c.slots, t=c.tags, id=seatId(s), n=nameRec(id); c.facts.ev="winner_line"; c.facts.race=r.key; c.facts.rid=id; c.facts.named=[id];
      riderSlots(sl,id); if(n.human){ t.you=1; c.human=true; } if(n.make) t.make=1;
      var wire=R&&R.st&&R.st.led&&R.st.led[s]>=(R.battle|0); if(r.hs===s&&wire) t.hs=1; else if(r.hs===s) t.hsback=1;   /* led every lap that was run (a race can end before its last lap when one rider holds every card) */
      var ww=r.warsWon[s]|0; if(ww>=2){ t.wars=1; sl.warsWonN=cntV(ww,"war","wars"); c.facts.warsWon=ww; }
      var wcr=R&&R.r&&R.r[s]?(R.r[s].crashes|0):0; if(wcr>0){ t.crashed=1; c.facts.crashes=wcr; } else { t.clean=1; c.facts.crashes=0; }
      var sp=r.startPlace[s]; if(sp>=5){ t.came=1; sl.startPlace=ordV(sp); c.facts.startPlace=sp; }
      if(R&&R.st&&R.st.led&&R.st.led[s]>=r.len/2) t.lead=1;
      if(r.isFinal&&seasonWinsBefore(id,r.key)===0) t.firstwin=1;
      winnerMem(c,id,r);
      c.story={kind:"checkered",riders:[s]}; return c; };
  }
  function winner2Ctx(order){ var f=winnerCtx(order); return function(){ var L=homeRows(), n=0; if(!L||A.race.done) return null; L.forEach(function(x){ if(!x.dnf&&x.ft==null) n++; }); return n>=4?f():null; }; }   /* (four riders or more still out: the results are a while away) */
  /* mxann4: the winner in the season (a night with one final: the round is his): two or three in a row, from a crash out last round to the top step,
     a win here earlier this season, Hutch's pick ("Told you"); each a memory line only when its tagged template is said (memBy) */
  function winnerMem(c,id,r){
    if(!memOn()||!r.isFinal||!r.rc||!r.rc.cal||!r.rc.cal.title||!r.F||!r.F.finals||r.F.finals.races!==1) return;
    var Gs=A.G, R=r.ri, M=MEM(), m=memL(), t=c.tags, sl=c.slots, mb={};
    if(!(Gs.results||[]).some(function(x){ return x.ri===R&&x.winner===id; })) return;   /* the round is scored, and it is his */
    if(t.firstwin) c.memMarkBy={firstwin:[{k:"wins|"+id+"|"+R,v:0}]};   /* v3's own first-win call (a big moment, said BIG): the ledger knows it was said, it is not a memory line */
    if(!riderRoom(id,R,false,true)||!memRoom(R,12)) return;   /* his memory lines this round are used up */
    if(r.wrapW!=null){   /* the wrap's memory budget (onRoundDone) covers the winner's season tag too, and so does its 45%: the post lines still to come counted */
      if((r.wrapN|0)>=r.wrapW) return;
      var qa=0, qp=0; A.q.forEach(function(x){ if(x.race!==r.key||!x.post||x.ev==="winner_line"||MEMEV[x.ev]||SIMSUM[x.ev]) return; qa++; if(WRAPPTS[x.ev]) qp++; });
      if(((r.wrapS|0)+qp+1)/((r.wrapL|0)+qa+1)>0.45) return; }
    var n=1+M.streak(Gs,id,R-1,"win");
    if(n===2){ t.streak2=1; mb.streak2=[{k:"streak|win|"+id+"|"+R,v:2}]; } else if(n>=3){ t.streak3=1; sl.rowN=V(words(n)); mb.streak3=[{k:"streak|win|"+id+"|"+R,v:n}]; }
    var pv=R>=1?M.resAt(Gs,R-1):null; if(pv&&M.crashedOut(Gs,R-1,id)){ t.bounce=1; sl.lastCity=placeV(pv.city); mb.bounce=[{k:"dnf|"+(R-1)+"|"+id,v:1},{k:"city|"+(R-1),v:pv.city}]; }
    var ck=String(r.rc.cal.city||"").replace(/\s*,.*$/,"").trim().toLowerCase(), here=null;
    (Gs.results||[]).forEach(function(x){ if(x.ri<R&&x.winner===id&&String(x.city||"").replace(/\s*,.*$/,"").trim().toLowerCase()===ck) here=x; });
    if(here){ t.venue2=1; mb.venue2=[{k:"win|"+here.ri,v:id},{k:"city|"+here.ri,v:here.city}]; }
    var pk=m.picks[R]; if(pk&&pk.said&&pk.id===id){ t.pickhit=1; mb.pickhit=[{k:"pick|"+R,v:id}]; }
    var said=m.claims[R]||{};
    Object.keys(mb).forEach(function(k){ if(M.anySaid({claims:mb[k]},said)){ delete mb[k]; delete t[k]; } });
    c.memBy=mb;
    var mt=Object.keys(mb); if(mt.length&&chance(0.6)) c.only=mt[0];
    if(Object.keys(mb).length) c.memDone=function(){ r.wrapN=(r.wrapN|0)+1; };
  }
  function seasonWinsBefore(id,key){
    var Gs=A.G, n=0, rri=A.race&&A.race.rc?A.race.rc.ri:Gs.ri; (Gs.results||[]).forEach(function(res){ (res.races||[]).forEach(function(x){ if((x.kind==="main"||x.kind==="moto")&&x.res&&x.res[0]===id&&!(res.ri===rri&&x.key===key)) n++; }); });
    var RG=Gs.round; if(RG&&RG.ri===rri) RG.races.forEach(function(x){ if(x.st<0&&x.res&&x.res[0]===id&&x.key!==key) n++; });
    return n;
  }
  function rundownCtx(order,youOnly,me){
    var r=A.race, R=A.R;
    return function(){ var c=baseCtx(), sl=c.slots, t=c.tags, hl=isBeat()?homeRows():null; if(hl&&hl.length) order=hl.map(function(x){ return x.s; });   /* (the order as it is now, not as it was when the winner came in) */
      if(me!=null&&homePlace(me)<1) return null;
      if(youOnly&&!order.some(isHumanSeat)) return null;
      if(!youOnly&&me==null&&!r.isFinal&&homeTold(r,2)&&homeTold(r,3)) return null;   /* (2026-12-27) a heat or a last chance: second and third were called home by name a moment ago; the read of the three said them again, in the same three ways every heat */
      if(youOnly) c.onlyYou=true; else if(REC) c.nameAlways=true;   /* (number 28: the first three are read out, also when the winner's name has just been said) */ c.facts.ev="result_rundown"; c.facts.race=r.key; c.facts.order=order.slice(0,3).map(seatId); c.facts.named=c.facts.order.slice();
      ["p1","p2","p3"].forEach(function(k,i){ if(order[i]!=null) sl[k]=nameRec(seatId(order[i])).full; });
      if(r.isFinal&&(r.motos||1)===1) t.podiumrace=1;
      if(order[2]!=null){ sl.last3=nameRec(seatId(order[2])).last; t.podium3=1; if(isHumanSeat(order[2])) c.human=true; }
      var dn=R?order.filter(function(s){ return R.r[s].dnf&&R.r[s].dnf.why==="crash"; }):[]; if(dn.length){ t.dnf=1; sl.riders=listV(dn.map(seatId),true); c.facts.dnf=dn.map(seatId); }
      var hs=me!=null?[me]:order.filter(function(s){ return isHumanSeat(s)&&!(R&&R.r[s]&&R.r[s].dnf); }); if(!hs.length&&youOnly) return null; if(hs.length){ t.you=1; sl.you=nameRec(seatId(hs[0])).full; sl.place=ordV(order.indexOf(hs[0])+1); c.facts.you=seatId(hs[0]); c.facts.place=order.indexOf(hs[0])+1; if(REC){ if(c.facts.place===1) t.youwin=1; else if(c.facts.place>22) t.youdeep=1; if(youOnly&&c.facts.place<=3&&A.hist.slice(-3).some(function(x){ return x.ev==="result_rundown"&&x.race===r.key; })) return null; } }   /* (Wes has just read him out among the first three) */
      c.story={kind:"podium",riders:order.slice(0,3)}; return c; };
  }
  /* ---- rough10 (number 10: rough.js, words-10.js): what the booth says about rough riding, the gestures and the officials' rulings. Truth only: what the model did (tm.ro). The officials' word is the only word that calls a take-out deliberate: nothing is said
     about a take-out until the ruling. A line is spoken only when every unit of it is recorded (recHas, in the rec booth) ---- */
  function r10Reg(){ return !!(EV&&EV.rough10_rule_warn); }   /* (the lines come in through words.js; until the bank has them nothing is said) */
  function r10Ctx(k,tags,id){ return function(){ var c=baseCtx(); for(var t in tags) c.tags[t]=1; if(id) riderSlots(c.slots,id); c.facts.ev="rough10_"+k; c.facts.rid=id||null; c.story={kind:"rough",riders:[]}; return c; }; }
  function r10Say(k,tags,id,due,ttl,key){ var a=q("rough10_"+k,{role:"C",ctx:r10Ctx(k,tags,id),due:due,ttl:ttl||7,key:key,story:"rough",subj:[]}); if(a&&chance(0.7)) q("rough10_"+k,{role:"A",ctx:r10Ctx(k,tags,id),due:due+2600,ttl:(ttl||7)+2,key:key+"A",story:"rough",subj:[]}); return a; }
  var R10W={warn:"rule_warn",time:"rule_time",places:"rule_places",dsq:"rule_dsq",eject:"rule_eject",susp:"rule_susp"}, R10G=["arm","fist","helm","head","pnt","fing"];
  function r10Rulings(e){ try{ if(!e.rough||!r10Reg()) return; e.rough.slice(0,2).forEach(function(rq){ var k=R10W[rq.t]; if(!k) return; var tg={}; if(rq.t==="time") tg["sec"+rq.sec]=1; if(rq.t==="susp") tg["s"+(rq.rounds>1?2:1)]=1; r10Say(k,tg,rq.id,A.now+1800,8,"r10@"+rq.key+rq.id); }); }catch(x){} }
  /* during the race: new incidents and gestures of tm.ro, said as the picture shows them (called once a lap) */
  function r10Live(){ try{ var r=A.race, R=A.R, ro=R&&R.tm&&R.tm.ro; if(!r||!ro||!r10Reg()) return; var T=TMm(); r.r10i=r.r10i|0; r.r10g=r.r10g|0;
      for(;r.r10i<ro.L.length;r.r10i++){ var I=ro.L[r.r10i]; if(I[1]==="take"||I[1]==="kick"||I[1]==="fist"){ r10Say("rough_review",{},null,screenAt(I[6])+4200,7,"r10v"+r.r10i); continue; }   /* (under review: no word about what it was) */
        if(chance(0.5)) r10Say("rough_mild",{},null,screenAt(I[6])+900,6,"r10m"+r.r10i); }
      for(;r.r10g<ro.g.length;r.r10g++){ var g=ro.g[r.r10g], tg={}; tg[R10G[g[2]]]=1; if(chance(g[2]===5?0.9:0.5)) r10Say(g[2]===5?"gesture_fing":"gesture",tg,null,screenAt(g[0])+500,6,"r10g"+r.r10g); } }catch(x){} }
  function onRaceDone(e,watched){
    r10Rulings(e);   /* (rough10) */
    var r=A.race&&A.race.key===e.key?A.race:null;
    if(!r){ r=setupRace(e.key,e.label,e.kind,e.order.length,e.order,true,e.ri); r.sim=true; }
    var Gs=A.G;
    if(!watched){
      /* Sim to results / Skip to the finish: a short summary from the result (the engine's run() gives no lap events) */
      var live=r.gated&&r.lap>0; r.skipped=true;   /* brief 106: no live talk after this, only the short result below */
      if(!live){ if((A.rmap||[]).some(isHumanId)) dropQ(function(x){ return x.race===r.key&&x.opening&&x.build&&((x.ev==="season_story"&&x.role==="C")||x.ev==="career_note"); });   /* the person skipped a race of theirs: the round is being simmed, the lead story only */
        A.q.forEach(function(x){ if(x.race===r.key&&x.opening&&x.build){ x.build=false; x.post=true; } }); }   /* mxann4: the round's opening outlives a first race simmed after its call (the sim summary follows it) */
      A.q=A.q.filter(function(x){ return x.race!==r.key||x.post; });
      var tl=A.q.filter(function(x){ return x.post||x.build; }).sort(function(a,b){ return b.id-a.id; })[0], prev=tl||null;
      function ch(ev,opt){ opt=opt||{}; opt.post=true; opt.after=prev?prev.id:null; opt.delay=opt.delay!=null?opt.delay:450; var it=q(ev,opt); if(it) prev=it; return it; }
      var sc=simCtx(e,r);
      if(live){ A.q=A.q.filter(function(x){ return x.race!==r.key; }); prev=null; ch("skip_open",{role:"C",ctx:sc}); ch("skip_result",{role:"C",ctx:sc}); if(chance(0.5)) ch("skip_close",{role:"A",ctx:sc}); }
      else { ch("sim_open",{role:"C",ctx:sc}); ch("sim_wars",{role:"C",ctx:sc}); ch("sim_result",{role:"C",ctx:sc}); if(chance(0.35)) ch("sim_close",{role:"A",ctx:sc}); }
      r.postTail=prev?prev.id:null;
    }
    else if(A.R&&A.R.tm&&A.R.tm.v===4) dropQ(function(x){ return x.race===r.key&&!x.post&&!x.build&&x.id!==r.flagItem; });   /* brief 106: the last rider is in (or the rest was skipped after the winner): nothing live is still true */
    r.done=true; r.doneEv=e;
    var after=r.postTail||null, delay=1200;
    function ch2(ev,opt){ opt=opt||{}; opt.post=true; opt.after=after; opt.delay=opt.delay!=null?opt.delay:delay; opt.due=opt.due!=null?opt.due:A.now; var it=q(ev,opt); if(it) after=it.id; return it; }
    if(r.stage){
      var ctx=transferDoneCtx(e,r);
      var hum2=(e.order||[]).some(function(id){ var R=rider(id); return !!(R&&R.kind==="human"); });   /* (2026-12-27, a review: "Ann finishes tenth", then the winner's ticket, and nobody said she missed the Main): the person's way on is always told */
      if(r.kind==="lcq"||(r.stage&&!r.next)){ ch2("lcq_result",{role:"C",ctx:ctx}); if(hum2||chance(0.6)) ch2("lcq_result",{role:"A",ctx:ctx,delay:600}); }
      else { ch2("heat_transfers",{role:"C",ctx:ctx}); if(hum2||chance(0.6)) ch2("heat_transfers",{role:"A",ctx:ctx,delay:600}); }
    } else if(r.kind==="moto"&&Gs.round&&!Gs.round.done&&r.motos>1){
      ch2("moto_done",{role:"C",ctx:motoDoneCtx(e,r)}); if(chance(0.5)) ch2("moto_done",{role:"A",ctx:motoDoneCtx(e,r),delay:600});
    }
    if(e.walkover&&e.walkover.length){ e.walkover.forEach(function(k){ var RG=Gs.round, x=RG&&RG.races.filter(function(z){ return z.key===k; })[0]; ch2("walkover",{role:"C",ctx:simpleCtx("walkover",function(c){ c.slots.race=raceName(x?x.label:k); })}); }); }
    A.postAfter=after;
  }
  function simCtx(e,r){
    var Gs=A.G, order=e.order.slice(), hs=e.hs, crashed=Object.keys(e.crashes||{}).length, wars=Gs.last&&Gs.last.key===e.key?Gs.last.wars:null;
    return function(){ var c=baseCtx(), sl=c.slots, t=c.tags; c.facts.ev=r.lap>0?"skip_finish":"sim_summary"; c.facts.race=r.key; c.facts.order=order.slice(0,3); c.facts.named=order.slice(0,3); c.facts.simmed=true;
      sl.race=raceName(e.label);
      ["p1","p2","p3"].forEach(function(k,i){ if(order[i]) sl[k]=nameRec(order[i]).full; });
      if(hs){ t.hs=1; riderSlots(sl,hs); c.facts.hs=hs; }
      if(wars>0){ t.wars=1; sl.warsN=cntV(wars,"war","wars"); c.facts.wars=wars; } else if(wars===0) t.nowars=1;
      if(crashed>0){ t.crashed=1; sl.crashedN=cntV(crashed,"rider","riders"); } else t.calm=1; c.facts.crashed=crashed;
      if(r.stage&&r.tm>0){ t.direct=1; sl.tm=numV(r.tm); if(order[r.tm]) sl.next=nameRec(order[r.tm]).full; c.facts.next=order[r.tm]; }
      if(A.R&&A.R.st&&A.R.st.changes>=2&&r.lap>0){ sl.changesN=cntV(A.R.st.changes,"lead change","lead changes"); t.changes=1; }
      return c; };
  }
  function transferDoneCtx(e,r){
    var order=e.order.slice(), toMain=(e.toMain||[]).slice(), toNext=(e.toNext||[]).slice(), out=(e.out||[]).slice();
    return function(){ var c=baseCtx(), sl=c.slots, t=c.tags; c.facts.ev=r.kind==="lcq"?"lcq_result":"heat_transfers"; c.facts.race=r.key; c.facts.toMain=toMain; c.facts.named=[];
      ["p1","p2","p3"].forEach(function(k,i){ if(order[i]) sl[k]=nameRec(order[i]).full; });
      var cutN=r.tm>0?r.tm:r.tn, nx=order[cutN]; if(nx){ sl.next=nameRec(nx).full; c.facts.next=nx; c.facts.named.push(nx); }
      if(toMain.length) sl.riders=listV(toMain,true);
      sl.tm=numV(r.tm>0?r.tm:r.tn); sl.tn=numV(r.tn);
      t[(r.tm>0?r.tm:r.tn)===1?"tm1":"tmn"]=1;   /* number 28: the recorded lines say "only the winner" for one spot (no live line carries these tags here) */
      var L=sstand(); for(var i=0;i<Math.min(5,L.length);i++){ var id=L[i].id; if(L[i].pts>0&&order.indexOf(id)>=0&&toMain.indexOf(id)<0&&L[i].kind!=="human"){ t.star=1; sl.star=nameRec(id).full; c.facts.star=id; break; } }
      var hum=order.filter(function(id){ return rider(id)&&rider(id).kind==="human"; });
      if(hum.length){ var h=hum[0]; t.you=1; sl.you=nameRec(h).full; c.facts.you=h; c.human=true; if(toMain.indexOf(h)>=0) t.youMain=1; else if(toNext.indexOf(h)>=0) t.youNext=1; else t.youOut=1; }
      return c; };
  }
  function motoDoneCtx(e,r){
    var order=e.order.slice();
    return function(){ var c=baseCtx(), sl=c.slots, t=c.tags; c.facts.ev="moto_done"; c.facts.race=r.key; c.facts.order=order.slice(0,3); c.facts.named=order.slice(0,3);
      sl.race=raceName(e.label); ["p1","p2","p3"].forEach(function(k,i){ if(order[i]) sl[k]=nameRec(order[i]).full; });
      if(r.i===r.motos-2) t.nextlast=1;
      var hum=order.filter(function(id){ return rider(id)&&rider(id).kind==="human"; }); if(hum.length){ t.you=1; sl.you=nameRec(hum[0]).full; var yp=order.indexOf(hum[0])+1; sl.place=ordV(yp); c.facts.you=hum[0]; c.facts.place=yp; c.human=true;
        if(yp===1) t.youWon=1; else if(yp<=3) t.youPod=1; else t.youRest=1; }   /* his result decides the line ("now go get a better one" never follows a win: the review) */
      return c; };
  }
  function onRoundDone(e){
    var Gs=A.G, rc=roundCtxFor(e.ri), res=(Gs.results||[]).filter(function(x){ return x.ri===e.ri; })[0]||Gs.results[Gs.results.length-1], after=A.postAfter||null;
    function ch(ev,opt){ opt=opt||{}; opt.post=true; opt.stg=1; opt.after=after; opt.delay=opt.delay!=null?opt.delay:1300; opt.due=A.now; var it=q(ev,opt); if(it) after=it.id; return it; }
    var cls=e.cls.slice(), F=rc&&rc.F||(res&&Gs.formats[res.fmt]);
    var finals=res?res.races.filter(function(x){ return x.kind==="main"||x.kind==="moto"; }):[];
    A.rdone={e:e,cls:cls,finals:finals,res:res};   /* N5: what the post-game show talks over */
    /* [fix61] whose fantasy sheet was the best of the round: right after the first line about the round (the overall; the podium line when there is one final), before Hutch's extra line and the
       points: at Game speed Fast, or when a person presses on, only the first lines are heard before the next screen */
    function chFan(){ var fb=!A.race||!A.race.sim?best61(e.ri):null; if(fb) ch("fan_best",{role:"any",ctx:fb,delay:600}); }
    if(finals.length>1){ ch("overall",{role:"C",ctx:overallCtx(cls,finals,res)}); chFan(); if(chance(0.5)) ch("overall",{role:"A",ctx:overallCtx(cls,finals,res),delay:600}); }
    if(finals.length>1){ ch("round_podium",{role:"C",ctx:podiumCtx(cls)}); if(chance(0.45)) ch("round_podium",{role:"A",ctx:podiumCtx(cls),delay:600}); }
    else { if(chance(0.5)) ch("round_podium",{role:"A",ctx:podiumCtx(cls),delay:600}); chFan(); }
    /* number 9: what is known after the race: the one who was hurt worst in this round (not the one whose fall was told while it happened), told once and short */
    (function(){ var I=MX.Injury, bk=I&&I.on(Gs)&&Gs.inj?Gs.inj.log:null; if(!bk||!EV.inj_after) return; var pick=null; bk.forEach(function(x){ if(x[0]!==e.ri||x[2]<2||x[5]||(A.injSaid&&A.injSaid[e.ri+":"+x[1]])||!nameRec(x[1])) return; var s9=A.rmap?A.rmap.indexOf(x[1]):-1; if(A.R&&A.R.r&&s9>=0&&A.R.r[s9]&&(A.R.r[s9].crashes|0)===0) return; if(!pick||x[2]>pick[2]||(x[2]===pick[2]&&x[1]<pick[1])) pick=x; }); if(!pick) return; var you=isHumanId(pick[1]); ch("inj_after",{role:"C",ctx:injCtx("inj_after",pick[1],you),delay:900,followP:you?0:0.4}); (A.injSaid=A.injSaid||{})[e.ri+":"+pick[1]]=1; })();
    var redA=redNow(), redB=rc?rc.redBefore:null;
    if(res&&res.title){
      var firstRed=A.sit.redHist.length===(Gs.results.length-1)&&A.sit.redHist.indexOf(redA)<0;
      if(redA&&redB!==undefined&&redA!==redB&&!Gs.over){ ch("red_plate_change",{role:"C",ctx:redCtx(redA,redB,firstRed),pri:3,rank:8,ttl:30}); if(chance(0.6)) ch("red_plate_change",{role:"A",ctx:redCtx(redA,redB,firstRed),delay:600,pri:1}); }
      ch("points_update",{role:"C",ctx:pointsCtx(false)}); if(Gs.humans&&Gs.humans.length) ch("points_update",{role:"any",ctx:pointsCtx(true),delay:600}); else if(chance(0.4)) ch("points_update",{role:"A",ctx:pointsCtx(false),delay:600});
      var cm=champCtx("after"); if(cm) ch("championship_math",{role:"C",ctx:cm});
    }
    /* mxann4: the round in the season story, the person's round in the person's season (Medium / Slow: both; Fast or Chatter Less: one, the person's
       first), how the pick did. The season's last round: the champion first (onSeasonOver), then the person's season and the scorecard */
    if(memOn()&&!Gs.over){
      /* the wrap: Medium / Slow 3 lines at most, Fast or Chatter Less 2, and each only while the post-race talk stays within 45% the season
         (wrapBudget, counted as the lines are said: a single-Main night with the person in it has room for one). In order of interest: a pick
         that won or made the podium, the person's night in the season (or the round in the season story), a pick that missed (a plain miss
         at most every other round), the round in the season story */
      var two=o.speed!=="fast"&&o.chatter!=="less", hum=(Gs.humans||[]).length>0;
      if(A.race){ A.race.wrapW=two?3:2; A.race.wrapN=0; }
      ch("pick_result",{role:"A",ctx:wrapBudget(pickResCtx(false,true)),delay:900});
      ch("round_wrap",{role:"any",ctx:wrapBudget(wrapCtx(hum?"youfirst":"story")),delay:900});
      ch("pick_result",{role:"A",ctx:wrapBudget(pickResCtx(false)),delay:700});
      if(two) ch("round_wrap",{role:"any",ctx:wrapBudget(wrapCtx("story")),delay:700});
      if(hum) ch("round_wrap",{role:"any",ctx:wrapBudget(wrapCtx("you")),delay:700});   /* the person's night when it waited for his name (the ledger: never twice) */
    }
    { var ek=eveKeyOf(Gs), pg=ek?dayProg():null; if(pg&&A.eveSmall&&A.eveSmall.key===ek&&!MX.Day.small(Gs)){ ch("day_end",{role:"C",ctx:introCtx("day_end"),delay:900}); ch("day_end",{role:"A",ctx:introCtx("day_end"),delay:600}); } }   /* (two classes, one day: the big class's round is the end of it) */
    A.sit.redHist.push(redA); A.postAfter=after;
  }
  function overallCtx(cls,finals,res){
    return function(){ var c=baseCtx(), sl=c.slots, t=c.tags; c.facts.ev="overall"; c.facts.order=cls.slice(0,3); c.facts.named=cls.slice(0,3);
      ["p1","p2","p3"].forEach(function(k,i){ if(cls[i]) sl[k]=nameRec(cls[i]).full; });
      var F=A.G.formats[res.fmt]||null; if(F&&F.overall==="olympic") t.olympic=1;
      if(finals.every(function(x){ return x.res&&x.res[0]===cls[0]; })) t.sweep=1;
      if(F&&F.overall!=="olympic"&&F.table&&cls[1]){ var sc=function(id){ return finals.reduce(function(s,x){ var p=x.res.indexOf(id); return s+(p>=0?(F.table[p]||0):0); },0); }; if(sc(cls[0])===sc(cls[1])){ t.tie=1; c.facts.tie=true; } }
      var hum=cls.filter(function(id){ return rider(id)&&rider(id).kind==="human"; }); if(hum.length){ t.you=1; sl.you=nameRec(hum[0]).full; sl.place=ordV(cls.indexOf(hum[0])+1); c.facts.you=hum[0]; c.facts.place=cls.indexOf(hum[0])+1; c.human=true; if(REC&&c.facts.place===1) t.youwin=1; }
      c.story={kind:"podium"}; return c; };
  }
  function podiumCtx(cls){
    return function(){ var c=baseCtx(), sl=c.slots, t=c.tags; c.facts.ev="round_podium"; c.facts.order=cls.slice(0,3); c.facts.named=cls.slice(0,3);
      ["p1","p2","p3"].forEach(function(k,i){ if(cls[i]) sl[k]=nameRec(cls[i]).full; });
      var mk={}; cls.slice(0,3).forEach(function(id){ var n=nameRec(id); if(n&&n.make) mk[n.make.c]=1; }); if(Object.keys(mk).length===3) t.makes3=1;
      var nw=(A.G.results||[]).filter(function(x){ return x.winner===cls[0]; }).length; if(nw>=2){ t.wins=1; sl.winsN=cntV(nw,"win","wins"); c.facts.wins=nw;
        if(memOn()){ var wcl=[{k:"wins|"+cls[0]+"|"+(memRi()+1),v:nw}]; if(MEM().anySaid({claims:wcl},memL().claims[memRi()]||{})||!riderRoom(cls[0],memRi(),false,true)||!memRoom(memRi(),12)) delete t.wins; else c.memBy={wins:wcl}; } }   /* mxann4: under the ledger */
      var hum=cls.slice(0,3).filter(function(id){ return rider(id)&&rider(id).kind==="human"; }); if(hum.length){ t.you=1; sl.you=nameRec(hum[0]).full; c.facts.you=hum[0]; c.human=true; }
      c.story={kind:"podium"}; return c; };
  }
  function redCtx(redA,redB,firstRed){
    return function(){ var c=baseCtx(), sl=c.slots, t=c.tags; c.facts.ev="red_plate_change"; c.facts.red=redA; c.facts.old=redB; c.facts.named=[redA];
      sl.red=nameRec(redA).full; if(redB){ t.old=1; sl.old=nameRec(redB).full; } else { t.opening=1; c.only="opening"; }   /* the first round: somebody has to lead (no "new points leader") */
      var Gs=A.G; if(Gs.ri<Gs.cal.length){ t.more=1; sl.nextCity=placeV(Gs.cal[Gs.ri].city); }
      if(firstRed) t.firstred=1;
      if(rider(redA).kind==="human"){ t.you=1; sl.you=nameRec(redA).full; c.human=true; }
      c.story={kind:"podium"}; return c; };
  }
  function pointsCtx(youLine){
    return function(){ var c=baseCtx(), sl=c.slots, t=c.tags, L=sstand(); if(L.length<3||!(L[0].pts>0)) return null; c.facts.ev="points_update"; c.facts.order=[L[0].id,L[1].id,L[2].id]; c.facts.pts=L[0].pts; c.facts.named=[L[0].id,L[1].id];
      sl.red=nameRec(L[0].id).full; sl.second=nameRec(L[1].id).full; sl.third=nameRec(L[2].id).full; sl.ptsN=cntV(L[0].pts,"point","points");
      var d=L[0].pts-L[1].pts; if(d>0){ t.lead=1; sl.leadN=cntV(d,"point","points"); if(d<=Math.max(10,maxRound(A.G.results.length?A.G.results[A.G.results.length-1].ri:A.G.ri))) t.slim=1; } else t.tie=1; c.facts.lead=d;
      var Gs=A.G; sl.rn=numV(Gs.results.length?Gs.results[Gs.results.length-1].ri+1:Gs.ri); if(Gs.ri<Gs.cal.length) t.more=1;
      if(Gs.cal.length-Gs.ri>=1&&Gs.cal.length-Gs.ri<=4) t.fewleft=1;   /* "the rounds are running out": only when four or fewer are left */
      var hum=L.filter(function(x){ return x.human; })[0];
      if(youLine){ if(!hum||hum.place<=1||!(hum.pts>0)) return null; t={}; c.tags=Object.assign({},c.tags,{you:1}); delete c.tags.lead; delete c.tags.tie; delete c.tags.more; sl.you=nameRec(hum.id).full; sl.place=ordV(hum.place); sl.ptsN=cntV(hum.pts,"point","points"); c.facts.you=hum.id; c.facts.place=hum.place; c.facts.youPts=hum.pts; c.facts.pts=null; c.human=true; c.onlyYou=true; }
      return c; };
  }
  /* the championship maths: the most points one rider can still score (each round's table x the races that pay x its multiplier) */
  function maxRound(ri){
    var Gs=A.G, cal=Gs.cal[ri]; if(!cal||!cal.title) return 0;
    var F; try{ F=SN().calFormat(Gs,cal); }catch(e){ F=Gs.formats[Gs.fmt]; } if(!F||!F.table) return 0;
    var races=F.pointsOn==="race"?(F.finals?F.finals.races:1):1; return (F.table[0]||0)*races*(cal.mult||1);
  }
  function champCtx(when){
    var Gs=A.G; if(!Gs||Gs.over&&when==="intro") return null;
    var L=sstand(); if(L.length<2||!(L[0].pts>0)) return null;
    var lead=L[0].pts-L[1].pts, startR=when==="intro"?Gs.ri+1:Gs.ri, left=0, k;
    for(k=startR;k<Gs.cal.length;k++) left+=maxRound(k);
    var roundsLeft=Gs.cal.length-startR;
    if(when==="intro"){ var tonight=maxRound(Gs.ri); if(roundsLeft<1||roundsLeft>4||!(lead+tonight>left)||lead>left+tonight) return null;
      return function(){ var c=baseCtx(), sl=c.slots; c.tags.can=1; c.facts.ev="championship_math"; c.facts.need=left; c.facts.named=[L[0].id]; sl.red=nameRec(L[0].id).full; sl.needN=cntV(left,"point","points"); return c; }; }
    if(roundsLeft<1||Gs.over) return null;
    if(roundsLeft>4) return null;
    var clinched=lead>left&&!A.sit.clinched;
    if(lead>left&&!clinched) return null;
    if(clinched) A.sit.clinched=true;
    return function(){ var c=baseCtx(), sl=c.slots, t=c.tags; c.facts.ev="championship_math"; c.facts.lead=lead; c.facts.maxLeft=left; c.facts.roundsLeft=roundsLeft; c.facts.named=[L[0].id];
      sl.red=nameRec(L[0].id).full; sl.second=nameRec(L[1].id).full; if(lead>0) sl.leadN=cntV(lead,"point","points");
      if(clinched){ t.clinched=1; } else { t.open=1; sl.roundsLeftN=cntV(roundsLeft,"round","rounds"); sl.maxLeftN=cntV(left,"point","points"); }
      var hum=L.filter(function(x){ return x.human; })[0]; if(hum&&hum.place>1){ var up=L[hum.place-2].pts-hum.pts; if(up>0){ t.you=1; sl.you=nameRec(hum.id).full; sl.upN=cntV(up,"point","points"); c.facts.you=hum.id; c.facts.up=up; c.human=true; } }
      return c; };
  }
  function onSeasonOver(e){
    var after=A.postAfter||null, ch=e.champion;
    var it=q("season_champion",{role:"C",post:true,stg:2,after:after,delay:1500,ttl:40,ctx:function(){ var c=baseCtx(), sl=c.slots, t=c.tags; c.facts.ev="season_champion"; c.facts.rid=ch; c.facts.named=[ch];
      sl.champion=nameRec(ch).full; var sp=splace(ch); if(sp&&sp.wins>=3){ t.wins=1; sl.winsN=cntV(sp.wins,"win","wins"); c.facts.wins=sp.wins; } else if(sp) t.fewwins=1; sl.rounds=numV(A.G.cal.length);
      var pi=personOf(ch), hh=pi!=null?riderHist(pi):null, tn=(hh?hh.titlesSer:0)+1; if(tn>=2){ t.titles=1; sl.titlesN=cntV(tn,"title","titles"); c.facts.titles=tn; } if(rider(ch).kind==="human"){ t.you=1; sl.you=nameRec(ch).full; c.human=true; } c.story={kind:"podium"}; return c; },followP:1});
    if(it) A.postAfter=it.id;
    /* mxann4: the person's season, and the analyst's season scorecard */
    if(memOn()){ var aft=A.postAfter||null;
      [["round_wrap",{role:"any",ctx:wrapCtx("you")}],["pick_result",{role:"A",ctx:pickResCtx(true)}]].forEach(function(z){ var op=z[1]; op.post=true; op.stg=2; op.after=aft; op.delay=1200; op.due=A.now; op.ttl=40; var x=q(z[0],op); if(x) aft=x.id; });
      A.postAfter=aft; }
  }

  /* =================================================================================================================================
     the page's and the view's hooks
     ================================================================================================================================= */
  function phase(kind,info,now){
    if(now!=null) A.now=now;
    var r=A.race;
    switch(kind){
      case "lineup": if(r&&!r.gated) q("lineup_gate",{ctx:introCtx("lineup_gate"),build:true,ttl:25}); break;
      case "engines": if(r&&!r.gated&&!r.enginesSaid){ A.q=A.q.filter(function(x){ return x.ev!=="engines"; }); q("engines",{ctx:introCtx("engines"),build:true,ttl:20}); } break;
      case "board30": if(r&&!r.gated){ A.q=A.q.filter(function(x){ return x.ev!=="lineup_gate"&&x.ev!=="engines"; });
        dropQ(function(x){ return x.race===r.key&&(MEMEV[x.ev]||EV61[x.ev])&&!x.post; });   /* mxann4: a storyline or the pick not said by the 30-second board is not said at the gate */
        q("board_30",{role:"C",ctx:simpleCtx("board_30"),build:true,ttl:10,pri:2}); } break;
      case "sideways": if(r&&!r.gated){ A.q=A.q.filter(function(x){ return !x.build; }); q("board_sideways",{role:"C",ctx:simpleCtx("board_sideways"),build:true,ttl:5}); } break;
      case "podium": break;
      /* [number 11] a fight after the flag: info {ev:"start"|"swing"|"security"|"apart"|"after"|"memory"|"eric", a:"Last", b:"Last"}: the lines are in words-11.js; nothing is said once the race is over unless it is the fight's own line (the stop-after-race rule keeps race talk out) */
      case "fight": { var fev="fight_"+((info&&info.ev)||""); if(info&&info.ev==="start"){ A.fightUntil=A.now+45000; A.q=A.q.filter(function(x){ return /^fight_/.test(x.ev); }); } else if(info&&(info.ev==="eric"||info.ev==="end")) A.fightUntil=info.ev==="end"?0:A.now+9000;   /* number 11: while two men fight after the flag the booth talks of nothing else */
        if(EV[fev]&&A.race&&!(A.G&&A.G.one&&info.ev==="memory")) q(fev,{role:(info.ev==="memory"||info.ev==="eric")&&fev==="fight_eric"?"A":"C",ctx:simpleCtx(fev,function(c){ c.facts.fightA=info.a; c.facts.fightB=info.b; var ia=info.a!=null?seatId(info.a):null, ib=info.b!=null?seatId(info.b):null; if(ia!=null&&ib!=null){ c.slots.aLast=nameRec(ia).last; c.slots.bLast=nameRec(ib).last; c.facts.named.push(ia,ib); } }),ttl:EV[fev].ttl,post:true}); break; }
      case "quali": case "picks": case "showend": show61(kind,info); break;   /* [fix61] the qualifying screen, the picks screen (both pages), and their end */
      case "pause": pause(); break;
      case "resume": resume(now); break;
    }
    tick(A.now);
  }
  function shown(kind,info,now){
    if(now!=null) A.now=now; info=info||{};
    var r=A.race; if(!r||r.left) return;   /* (left: the picture of a race nobody is watching any more) */
    function pull(f){ A.q.forEach(function(x){ if(f(x)&&x.due>A.now){ var d=x.due-A.now; x.due=A.now; x.exp=Math.max(x.exp-d,A.now+(x.pri>=3?6500:3000)); } }); }   /* a big call pulled to the picture keeps time to wait for a BIG line that is never cut */
    /* a pass the picture shows pulls the call of THAT pass (the view says who passed whom for which place): a pass for second never pulls the
       lead change the same rider makes later in the lap */
    if(kind==="pass") pull(function(x){ if(!(x.race===r.key&&x.lap===r.lap&&x.pri>=2&&x.subj&&x.subj.indexOf(info.s)>=0)) return false;
      if(info.pos!=null&&x.passPos!=null&&x.passPos!==info.pos) return false; if(info.d!=null&&x.passD!=null&&x.passD!==info.d) return false; return true; });
    else if(kind==="crash"){ if(info.s!=null&&info.ck){ (r.viewCrash=r.viewCrash||{})[info.s]={ck:String(info.ck),lap:r.lap,at:A.now,why:info.why?String(info.why):"",o:info.o!=null?info.o:-1,both:!!info.both}; }   /* fix46d: the kind of fall the picture shows (a lowside, a highside, over the bars, a case, the whoops, a collision, a tip-over): the call can say it */
      pull(function(x){ return x.race===r.key&&/crash/.test(x.ev)&&x.lap===r.lap; }); }
    else if(kind==="holeshot"){ pull(function(x){ return x.ev==="holeshot"; }); recGateFirst(); }
    else if(kind==="checkered") pull(function(x){ return x.ev==="checkered"||x.ev==="photo_finish"; });
    else if(kind==="replay"&&info.s!=null&&info.s>=0&&seatId(info.s)){ replayTalk(info); }
    else if(kind==="replayEnd"){ A.q=A.q.filter(function(x){ return !/^replay_/.test(x.ev); }); }   /* (back to live: what was not said about the replay is dropped) */
    else if(kind==="lapped"&&info.s!=null&&!r.ckSaid){   /* after the winner's call, traffic is no news */
      /* info.s = the rider being lapped, info.by = the rider lapping him (the view tells us): only a lap by the LEADER is called as the leader's */
      if(Object.keys(r.usedT||{}).some(function(k){ return k.indexOf("lapped#")===0; })&&!isHumanSeat(info.s)&&!(info.by!=null&&isHumanSeat(info.by))){ tick(A.now); return; }   /* (2026-12-27: the first traffic of a race is news, the next is not unless it is the person's: five recorded lines, heard six times a season each) */
      if(r.lapQ!=null&&A.now-r.lapQ<60000){ tick(A.now); return; } r.lapQ=A.now;   /* (a review: four traffic calls in 28 s while the person led) */
      q("lapped",{ctx:function(){
        var c=baseCtx(), sid=seatId(info.s); c.facts.ev="lapped"; c.facts.rid=sid; c.facts.named=[sid]; riderSlots(c.slots,sid,"other");
        var human=!!(nameRec(sid)&&nameRec(sid).human);
        if(info.by!=null&&seatId(info.by)){ var bid=seatId(info.by), bn=nameRec(bid), rr=A.race, Lc=(rr&&rr.cur)||[]; c.facts.by=bid; c.facts.named.push(bid); c.slots.lapper=bn.full; if(Lc[0]&&Lc[0].s===info.by) c.tags.lapperlead=1; if(bn.human) human=true; }
        if(human) c.human=true;
        return c; },ttl:8,pri:1});
    }
    tick(A.now);
  }
  /* brief 72: an instant replay starts (the 3D view: info = {s, kind: crash | lead | podium | jump | finish | manual, by, place, out, sector}). Wes calls it up, Hutch says
     what it shows; every claim about NOW ("still", "lost", "now") is checked on the live tower as it is said, the moment's own facts are the view's */
  function replayTalk(info){
    var rk=EV["replay_"+info.kind]?info.kind:"manual", ev="replay_"+rk, s=info.s;
    A.q=A.q.filter(function(x){ return !/^replay_/.test(x.ev); });
    /* (pri 3, rank 40: the replay is on screen now, so its words come now: they may cut a calm line of talk, never a BIG call (cutOK), and a live call of the race goes first (rank);
       not held for the next cards, not counted against the talk budget) */
    var op=q("replay_open",{role:"C",ttl:4,pri:3,rank:40,ctx:simpleCtx("replay_open",function(c){ if(rk==="finish") c.tags.fin=1; })});
    q(ev,{role:"A",ttl:9,pri:3,rank:40,after:op?op.id:null,delay:250,subj:[s],ctx:function(){
      var c=baseCtx(), sl=c.slots, t=c.tags, id=seatId(s); if(!id||!nameRec(id)) return null;
      c.facts.ev=ev; c.facts.rid=id; c.facts.named=[id];
      riderSlots(sl,id); if(nameRec(id).human){ t.you=1; c.human=true; if(REC&&!recPlain(id)) c.nameAlways=true; }   /* (number 28: the picture shows him: "Here's the replay." and then nothing about it, because his name was said half a minute ago, was worse than his name once more) */
      /* (the rider passed is named only when he is not the person: a person is only ever "{you}", and the replay lines name the one passed by his last name) */
      if(info.by!=null&&info.by>=0&&info.by!==s&&!isHumanSeat(info.by)&&seatId(info.by)&&nameRec(seatId(info.by))){ var oid=seatId(info.by); riderSlots(sl,oid,"other"); c.facts.oid=oid; c.facts.named.push(oid); t.by=1; }
      var sec=info.sector!=null?sectionFor(info.sector):null; if(sec){ sl.section=sec.n; sl.atSection=sec.at; t.section=1; c.facts.section=sec.type; }
      if(info.place>0){ sl.place=ordV(info.place); t.place=1; c.facts.place=info.place; }
      var L=rstand(), p=placeIn(L,s), row=p?L[p-1]:null;
      if((rk==="lead"||rk==="podium")&&info.place>0&&p>0){ if(p===info.place&&stillAt(s,info.place)) t.still=1; else if(p>info.place) t.lost=1; }
      if(rk==="crash"&&info.why){ t["w-"+info.why]=1; c.facts.why=info.why; if(info.by!=null&&info.by>=0) whoWith(c,info.by,false); if(chance(0.85)) c.only="w-"+info.why; }   /* (brief 98: the replay shows why) */
      if(rk==="crash"){ if(info.out||(row&&row.out)) t.out=1; else if(row&&row.live&&p>0&&!row.down&&p!==info.place){ sl.now=ordV(p); t.now=1; } }
      if(rk==="finish"&&info.place>0&&info.place!==1){ delete t.place; delete sl.place; }
      if(rk==="manual") c.ban=/take a good look|keep your eyes on this/i;   /* (2026-12-29: "Let's take a look at that." "Take a good look at this one.": he says who and where, or nothing) */
      c.story={kind:"replay",riders:[s].concat(t.by?[info.by]:[]),section:sec?sec.type:null};
      return c; }});
  }
  /* ---------------- number 14: the pre-race and post-race shows ----------------
     ann.show(seg) (the page's show, mxwar/show-ui.js, calls it as each segment starts): Adam says it, Eric answers, in the segment's own facts only (a line is chosen by the tags below, so a claim
     the segment does not carry is never said). ann.showStop() ends the whole show's talk at once (the press that skips it); it returns true when a line is being said and the voice has to stop.
     seg = {ph:"pre"|"post", k, ms, m} (m = the moment; its fields may also stand on seg itself):
       pre kinds  open title lead pole rival you stakes go bridge;  post kinds  open finish lead pass fall holeshot you win points next close bridge
       a, d = seats (a: the rider of the moment, the winner of a close finish, the one who passes, the one who falls; d: the other) or aId, dId = rider ids; place (n); gap (seconds);
       seen:false (the live picture did not show it); why (a fall's reason: over short nose crook whoops rut hot contact); up / out (a fall: he rode on / his race was over); held:true|false (a pass
       for the lead / the holeshot: he kept it / lost it); win (the pass that won the race); ll (on the last lap); sector (the track sector); rival; spot (the last transfer place);
       firstwin; streak (wins in a row, 2 or more); lead:"red"|"form" (pre lead); qplace (the person's qualifying place); next ("heat" "semi" "lcq" "main" "moto" "none");
       unseen / close (post open: there is a finish the picture missed / a close one); redId, secondId, newred, same, youPlace (post points). */
  var SHOWWHY={overjump:"over",over:"over",short:"short",landingshort:"short",nose:"nose",landingnose:"nose",crooked:"crook",crook:"crook",landingcrooked:"crook",whoops:"whoops",contact:"contact",rut:"rut",hot:"hot",swap:"swap",pile:"pile"};
  var SHOWKIND={near:"finish",crash:"fall"};
  /* N5: a battle, the winner's form and the like are told with the pass's lines, but nothing in them may say that somebody passed, moved up or went by (there is no pass in the clip) */
  var SHOWPLAINBAN=/goes by|gets by|moves up|up to|makes the move|makes it stick|gets it done|there's the pass|what a move|look at this move|paid off|a little deeper|here he comes|line he takes|quick move|nice move|smart pass|clean and quick|out of the turn|better of it|\bpass\b|\bmove\b|\bback\b/i;
  /* N5: the show's memory: what the shows said this night (the round) is not said again; the facts of this very show are marked as the show goes */
  function showNew(now){
    if(now!=null) A.now=now; var N=A.night, Gs=A.G, key=(Gs&&Gs.year||"")+"|"+(Gs&&Gs.ri|0), k;
    if(N.key!==key){ N.key=key; N.set={}; N.cur={}; } else { for(k in N.cur) N.set[k]=1; N.cur={}; }
    A.showNo++; for(k in A.showRing) if(A.showNo-A.showRing[k]>14) delete A.showRing[k];
    var lk=null; try{ var sn=MX.ShowUI&&MX.ShowUI.now&&MX.ShowUI.now(); lk=sn&&sn.fmt?sn.kind:null; }catch(e){ lk=null; } A.longCur=lk;   /* (a long show: its kind's own memory moves on one show) */
    if(lk){ A.longNo[lk]=(A.longNo[lk]|0)+1; var lr=A.longRing[lk]=A.longRing[lk]||{}; for(k in lr) if(A.longNo[lk]-lr[k]>5) delete lr[k]; }
    return A.showNo;
  }
  var NIGHTSUB=/^(rival_|venue_|series_|place\d*$|quali_story|story_|career)/;
  function nightKeyOf(sub,c){ var b=String(sub).replace(/#\d+$/,""); if(!NIGHTSUB.test(b)) return null; var nm=((c.facts&&c.facts.named)||[]).slice().sort().join(","); return b.replace(/\d+$/,"").replace(/_[ca]$/,"")+"|"+((c.facts&&c.facts.v)||"")+"|"+nm; }
  function showCtx(ev,ph,k,m,seg){
    return function(){
      var c=baseCtx(), sl=c.slots, t=c.tags, Gs=A.G, r=A.race; c.facts.ev=ev; c.facts.named=[]; c.showT=1;
      if(Gs&&Gs.one) t.one=1;
      function idOf(seat,idKey){ var x=m[idKey]!=null?m[idKey]:seg[idKey]; if(x!=null&&rider(x)&&nameRec(x)) return x; return (seat!=null&&seat>=0&&seatId(seat)&&nameRec(seatId(seat)))?seatId(seat):null; }
      function human(id){ var R=rider(id); return !!(R&&R.kind==="human"); }
      function fld(n){ return m[n]!=null?m[n]:seg[n]; }
      function named(id,pre){ riderSlots(sl,id,pre); c.facts.named.push(id); if(human(id)){ t.you=1; c.human=true; } }
      var ia=idOf(fld("a"),"aId"), ib=idOf(fld("d"),"dId"), place=+fld("place")||0, gap=fld("gap"), sec=fld("sector")!=null?sectionFor(fld("sector")):null, g, kd=r?r.kind:null;
      if(place>0) sl.place=ordV(place);
      if(sec){ sl.atSection=sec.at; sl.section=sec.n; t.sec=1; }
      if(fld("rival")) t.rival=1;
      if(r&&r.kind==="moto"&&r.motos>0&&r.i+1>=r.motos) t.lastmoto=1;
      if(ph==="pre"){
        if(k==="open"){ var rd=redPre(); if(rd&&A.rmap&&A.rmap.indexOf(rd)>=0&&Gs&&!Gs.one) t.red=1; }
        else if(k==="lead"){
          var rd2=redPre(), lk=fld("lead");
          if(ia&&lk!=="red"){ named(ia); t.form=1; }
          else if(rd2&&A.rmap&&A.rmap.indexOf(rd2)>=0&&Gs&&!Gs.one){ t.red=1; sl.red=nameRec(rd2).full; c.facts.named.push(rd2); if(human(rd2)){ t.you=1; c.human=true; } }
          else return null;
        }
        else if(k==="pole"){ if(!ia) return null; named(ia); t.pole=1; if(gap!=null){ g=+gap; if(g<0.2) t.poletight=1; else if(g>=1) t.polebig=1; } if(ia===redPre()&&Gs&&!Gs.one) t.polered=1; }
        else if(k==="rival"){ if(!ia||!ib) return null; sl.aLast=nameRec(ia).last; sl.bLast=nameRec(ib).last; c.facts.named.push(ia,ib); t.rival=1; if(human(ia)||human(ib)){ t.you=1; c.human=true; } }
        else if(k==="you"){ if(!ia||!human(ia)){ var hm=(A.rmap||[]).filter(function(id){ return human(id)&&nameRec(id); }); if(!hm.length) return null; ia=hm[0]; } named(ia); t.you=1; var qp=+fld("qplace")||0; if(qp>0&&!A.night.cur.qyou){ sl.qplace=ordV(qp); t.qyou=1; A.night.cur.qyou=1; } else if(qp>0) c.ban=/qualified/i; if(qp>0&&qp<=4) c.ban=c.ban?/qualified|chase|catch|work your way|come through|hunt/i:/chase|catch|work your way|come through|hunt/i; }   /* (N5: the place in qualifying is told once in a show, and nobody on the front row is told to chase the field) */
        else if(k==="stakes"||k==="title"){ if(!r) return null; }
      }
      else {
        if(k==="open"){ if(fld("unseen")) t.unseen=1; if(fld("close")) t.close=1; }
        else if(k==="finish"){
          if(!ia) return null; named(ia); if(ib) named(ib,"other");
          if(fld("seen")===false||fld("unseen")) t.unseen=1;
          if(place===1) t.win=1; else if(fld("spot")) t.spot=1; else t.place=1;
          var mg=null; if(gap!=null){ g=+gap; mg=g<0.05?"wheel":g<0.2?"tenth":g<0.5?"few":g<1?"close":null; if(mg) t[mg]=1; }
          c.only=(t.unseen&&chance(0.5))?"unseen":mg;
        }
        else if(k==="lead"){
          if(!ia) return null; named(ia); if(ib) named(ib,"other");
          var hd=fld("held"); if(hd===true) t.held=1; else if(hd===false) t.lost=1;
          if(fld("win")) t.win=1; if(fld("ll")) t.ll=1;
          if(t.win&&chance(0.7)) c.only="win"; else if(t.ll&&chance(0.7)) c.only="ll"; else if(t.sec&&chance(0.5)) c.only="sec";
        }
        else if(k==="pass"){ if(!ia) return null; named(ia); if(ib) named(ib,"other"); var pmk=String(fld("mk")||"pass"); if(place>0) t.place=1; if(pmk==="pass") t.run=1; else c.ban=SHOWPLAINBAN; }
        else if(k==="fall"){
          if(!ia) return null; named(ia); t.fall=1; if(fld("up")) t.up=1; if(fld("out")) t.out=1;
          var why=SHOWWHY[String(fld("why")||"").toLowerCase().replace(/[^a-z]/g,"")];
          if(why){ t["w-"+why]=1; c.facts.why=why; if(ib&&why==="contact") named(ib,"other"); if(chance(0.85)) c.only="w-"+why; }
        }
        else if(k==="holeshot"){ if(!ia) return null; named(ia); t.hs=1; var hh=fld("held"); if(hh===true) t.held=1; else if(hh===false) t.lost=1; }
        else if(k==="you"){ if(!ia||!human(ia)) return null; named(ia); t.you=1; }
        else if(k==="win"){ if(!ia) return null; named(ia); t.win=1; if(fld("firstwin")) t.firstwin=1; if((+fld("streak")||0)>=2) t.streak=1; if(t.you) t.win=1; }
        else if(k==="points"){
          if(Gs&&Gs.one) return null;
          var L=sstand(), rid=fld("redId")!=null?fld("redId"):(L[0]?L[0].id:null), sid=fld("secondId")!=null?fld("secondId"):(L[1]?L[1].id:null);
          if(!rid||!nameRec(rid)) return null;
          sl.red=nameRec(rid).full; c.facts.named.push(rid); if(sid&&nameRec(sid)) sl.second=nameRec(sid).full;
          if(fld("newred")) t.newred=1; else if(fld("same")) t.same=1; else t.red=1;
          var hy=ia&&human(ia)?ia:null, yp=+fld("youPlace")||0; if(hy&&yp>0){ named(hy); sl.place=ordV(yp); t.you=1; }
        }
        else if(k==="next"){
          var nx=String(fld("next")||"none");
          if(/^(heat|semi|lcq|main|moto)$/.test(nx)) t["next"+nx]=1; else t.wrap=1;
          if(t.wrap&&t.last) c.only="last"; else if(t.wrap&&t.lastmoto) c.only="lastmoto";
          if(t.wrap) c.ban=/see the overall/i;   /* (N5: the overall has just been shown) */
        }
      }
      return c;
    };
  }
  /* N5: THE TALK OF THE LONG SHOWS. A segment carries seg.talk = [{sub, role?}], the turns of a conversation (mxwar/show-talk.js plans them); each turn is made from the season's own
     builders (the story, the picks, the rivals, the qualifying, the place, the venue and the series, the result, the standings, the wrap) AT ITS TURN, in the state of the race that has just been
     (or is about to be) run, and a builder with nothing true to say drops its turn: the next one follows. Only recorded lines are said; nothing is made up here. */
  function showSubs(){
    var r=A.race, ik=r?"race_intro_"+(r.kind==="qual"?"qual":r.kind):null, Gs=A.G, fin=r&&r.final, rd=A.rdone||null, de=r&&r.doneEv, S={};
    function put(n,ev,role,ctx){ if(ctx&&EV[ev]) S[n]={ev:ev,role:role,ctx:ctx}; }
    if(memOn()){ put("story_lead","season_story","A",storyCtx("lead")); put("story_second","season_story","C",storyCtx("second")); put("career","career_note","any",careerCtx());
      if(fav61("cal")) put("wes_pick","wes_pick","C",wesCtx61()); put("analyst_pick","analyst_pick","A",pickCtx(false)); }
    var rvg=rivalGate(); if(rvg){ put("rival_c","rival_gate","C",rivalCtx(rvg,null)); put("rival_a","rival_gate","A",rivalCtx(rvg,null)); }
    if(ik&&EV[ik]){ put("intro_c",ik,"C",introCtx(ik)); put("intro_a",ik,"A",introCtx(ik)); }
    if(q61(memRi())){ put("quali_open","quali_open","C",qOpenCtx61()); put("quali_story","quali_story","any",qStoryCtx61("story")); put("quali_story2","quali_story","any",qStoryCtx61("story")); put("quali_you","quali_story","any",qStoryCtx61("you")); }
    var pf=facts61(); pf.slice(0,5).forEach(function(f,i){ put(i?"place"+(i+1):"place","talk_place","any",placeCtx61(f.id)); });
    ["lastHere","countHere","firstHere","mostHere","earlierHere","newHere"].forEach(function(v){ put("venue_"+v,"talk_venue","any",venueTalkCtx(v)); });
    ["nth","firstChamp","defending","defendingIn","mostTitles"].forEach(function(v){ put("series_"+v,"talk_series","any",seriesTalkCtx(v)); });
    if(fin&&fin.order&&fin.order.length){ put("winner","winner_line","C",winnerCtx(fin.order)); put("rundown_c","result_rundown","C",rundownCtx(fin.order,false)); put("rundown_a","result_rundown","A",rundownCtx(fin.order,true)); }
    if(r&&de){ if(r.stage){ var kind=(r.kind==="lcq"||(r.stage&&!r.next))?"lcq_result":"heat_transfers"; put("transfers_c",kind,"C",transferDoneCtx(de,r)); put("transfers_a",kind,"A",transferDoneCtx(de,r)); }
      else if(r.kind==="moto"&&Gs.round&&!Gs.round.done&&r.motos>1){ put("moto_c","moto_done","C",motoDoneCtx(de,r)); put("moto_a","moto_done","A",motoDoneCtx(de,r)); } }
    if(rd){ var cls=rd.cls, finals=rd.finals, res=rd.res;
      if(finals.length>1){ put("overall_c","overall","C",overallCtx(cls,finals,res)); put("overall_a","overall","A",overallCtx(cls,finals,res)); put("podium_c","round_podium","C",podiumCtx(cls)); put("podium_a","round_podium","A",podiumCtx(cls)); }
      else put("podium_a","round_podium","A",podiumCtx(cls));
      var fb=!r||!r.sim?best61(rd.e.ri):null; if(fb) put("fan_best","fan_best","any",fb);
      if(res&&res.title){ put("points_c","points_update","C",pointsCtx(false)); put("points_a","points_update","A",pointsCtx(false)); if(Gs.humans&&Gs.humans.length) put("points_you","points_update","any",pointsCtx(true)); var cm=champCtx("after"); if(cm) put("champ","championship_math","C",cm); }
      if(memOn()&&!Gs.over){ var hum=(Gs.humans||[]).length>0; put("pick_good","pick_result","A",pickResCtx(false,true)); put("pick_res","pick_result","A",pickResCtx(false)); put("wrap_story","round_wrap","any",wrapCtx("story")); if(hum) put("wrap_you","round_wrap","any",wrapCtx("you")); } }
    /* 2026-12-28, the long shows (race-show.js): turns of recorded events of their own; tu carries the turn's facts (aId, id, sec, g, i) and mk(tu) makes its builder */
    put("open_c","show_pre_open","C",showCtx("show_pre_open","pre","open",{},{})); put("open_a","show_pre_open","A",showCtx("show_pre_open","pre","open",{},{}));
    put("bridge","show_bridge","C",plainShowCtx("show_bridge")); put("bike","color_bike","A",bikeShowCtx());
    put("stakes","show_pre_stakes","C",showCtx("show_pre_stakes","pre","stakes",{},{})); put("title","show_pre_title","C",showCtx("show_pre_title","pre","title",{},{}));
    function mk(n,ev,role,f){ if(EV[ev]) S[n]={ev:ev,role:role,mk:f}; }
    var pfc={}; mk("pfact","talk_place","C",function(tu){ var id=tu&&tu.id; if(!id) return function(){ return null; }; return pfc[id]||(pfc[id]=showPlaceCtx(id)); });   /* a fact of this real place by its id (the lap from the air over its hill): Adam tells it, the same fact's second turn is Eric's answer */
    put("go","show_pre_go","C",showCtx("show_pre_go","pre","go",{},{})); put("gstory","show_game_story","C",plainShowCtx("show_game_story")); put("gpicks","show_game_picks","C",plainShowCtx("show_game_picks"));
    mk("tech","color_technique","A",techShowCtx); mk("crowd","idle_filler","C",function(){ return crowdShowCtx(); }); mk("hist","talk_history","A",function(tu){ return histShowCtx(tu.id); }); mk("conv","show_conv","C",function(tu){ return convShowCtx(tu.g,tu.i); });
    ["lead","pole","you","rival"].forEach(function(k){ mk("pre_"+k,"show_pre_"+k,"C",function(tu){ var f0=showCtx("show_pre_"+k,"pre",k,{},tu), f=k==="lead"&&tu&&tu.ask?function(){ var c=f0(), hh=null; if(c){ try{ hh=histShowCtx(tu.aId)(); }catch(e){ hh=null; } if(hh) c.tags.ask=1; } return c; }:f0; return k!=="lead"||(Gs&&Gs.results&&Gs.results.length)?f:function(){ var c=f(); if(c) c.ban=/lately|has the form|comes in hot|of the moment|talking about|confidence|every time|momentum|looks sharp|riding like/i; return c; }; }); });   /* (no race of this season yet: nobody "has the form") */
    return S;
  }
  /* the long pre-game: a fact of this real place (places.js) told once a season like every place fact; asked again after it was told, Eric's answer (its "then" fact, or his own line of the same fact) */
  function showPlaceCtx(id){ var told=0; return function(){
    var P=PLC(), Gs=A.G; if(!P||!Gs||!id) return null; var f=P.get(id), x=x61(), R=memRi(), ans=told>0, g=f, k; if(!f||!(f.y<+Gs.year)||(f.u&&+Gs.year>f.u)||told>1) return null;
    if(ans){ if(f.then){ g=P.get(f.then); if(!g||x.pl[g.id]!=null) return null; } } else if(x.pl[f.id]!=null) return null;
    var c=ctx61("place","pl_"+g.id), sl=c.slots; if(!ans) c.tags.nf=1; else if(f.then){ c.tags.fol=1; c.must="fol"; }
    sl.c125=V("125","one twenty-five"); sl.c250=V("250","two-fifty"); sl.c500=V("500","five hundred"); for(k in (g.n||{})) sl[k]=nameV(g.n[k]); for(k in (g.s||{})) sl[k]=V(g.s[k][0],g.s[k][1]);
    c.facts.topic="place"; delete c.facts.place; c.facts.fact={id:g.id,at:g.at||null,ans:ans}; c.said=function(){ x.pl[g.id]=R; told++; }; return c; }; }
  function plainShowCtx(ev){ return function(){ var c=baseCtx(); c.facts.ev=ev; c.facts.named=[]; c.showT=1; return c; }; }
  function showPlain(c,ev){ var t=c.tags; c.facts.ev=ev; c.facts.named=[]; c.showT=1; delete t.mid; delete t.late; delete t.lead; return c; }
  /* the lap from the air: Eric on the hard spot under the lens (tu.sec: whoops rhythm triple tabletop big-jump sand berm start; "any": a line of no section) */
  function techShowCtx(tu){ var sec=tu&&tu.sec; return function(){ if(!sec) return null; var c=showPlain(baseCtx(),"color_technique"); if(sec!=="any"){ c.tags["section:"+sec]=1; c.must="section:"+sec; var sw=secWords({type:sec}); if(sw) c.slots.section=sw.n; c.story={kind:"section",section:sec}; } return c; }; }
  var SHOWCROWDBAN=/better race|working hard|good racing|smooth is fast|forearms|bike lands|real racing|helmet|in your head|counting the laps|off season|without a mistake|middle laps|heavy|water matters/i;
  function crowdShowCtx(){ return function(){ var c=showPlain(baseCtx(),"idle_filler"); c.ban=SHOWCROWDBAN; return c; }; }
  function bikeShowCtx(){ return function(){ var c=showPlain(baseCtx(),"color_bike"), Gs=A.G; if(Gs&&/^500/.test(String(Gs.cls))) c.tags.fivehundred=1; c.ban=/running well|up front|several bikes|two brands|different bikes/i; return c; }; }
  /* a man to watch: what he has done before (the history book; the person at home is never told his past) */
  function histShowCtx(id){ return function(){
    if(id==null||!rider(id)||!nameRec(id)||rider(id).kind==="human") return null; var pi=personOf(id), h=pi!=null?riderHist(pi):null; if(!h) return null;
    var lt=h.titles.length?h.titles[h.titles.length-1]:null, vs=[]; if(h.defending) vs.push("defending"); if(h.titlesSer>=2) vs.push("titles"); if(lt) vs.push("champ"); if(h.wonHere) vs.push("wonhere"); if(h.lastYear) vs.push("lastyear"); if(h.lastWins) vs.push("hwins"); if(h.careerWins>=3) vs.push("cwins"); if(h.bestPos) vs.push("pos");
    if(!vs.length) return null; var v=vs[0], c=showPlain(baseCtx(),"talk_history"); riderSlots(c.slots,id); c.facts.named=[id]; c.facts.v=v; c.facts.person=pi; c.tags[v]=1; if(v==="champ"&&!h.defending) c.tags.former=1; c.must=v; return c; }; }
  /* tonight's conversations of the two men (race-show.js says when; the line is the recording's own: one template per turn) */
  function convShowCtx(gn,i){ return function(){ if(!gn) return null; var c=showPlain(baseCtx(),"show_conv"), k="cv-"+gn+"-"+(i|0); c.tags[k]=1; c.must=k; return c; }; }
  function showable(c){ try{ var RS=MX.RaceShow; return !(RS&&RS.canShow)||RS.canShow((c&&c.facts&&c.facts.named)||[]); }catch(e){ return true; } }   /* (2026-12-28, race-show.js: a long show names only a man its picture can show) */
  function showTurns(seg,ph){
    var S=showSubs(), prev=null, n=0, ttl=Math.max(20,Math.round((+seg.ms||8000)/1000)+40);
    if(A.race) A.race.wrapN=0, A.race.wrapW=9;
    function probe(f,tu,d){ var c=null; try{ c=f(); }catch(e){ c=null; } if(!c) return null; if(seg.rs&&!showable(c)) return null; var nk=nightKeyOf(tu.sub,c); if(nk&&A.night.set[nk]) return null; if(tu.np) return c; if(tu.fol&&c.tags) c.tags.fol=1;
      var rl=tu.role||d.role, rs=rl==="any"?["C","A"]:[rl], ok=false, i, rx=A.tk.relax; A.tk.relax=false; for(i=0;i<rs.length&&!ok;i++){ try{ ok=!!render(d.ev,rs[i],c,false); }catch(e){ ok=true; } } A.tk.relax=rx; return ok?c:null; }   /* (asked as it will be when it is said: the quiet booth's last resort does not count) */   /* (a line must be free to say now: a card whose lines were all heard tonight is not shown) */
    var plan=[], miss=false, anyT=false, anyOk=false;
    seg.talk.forEach(function(tu){
      var key=!!tu.key, tu0=tu, d=S[String(tu.sub).replace(/#\d+$/,"")]; if(tu.any) anyT=true; if(!d){ if(key) miss=true; return; }
      var dctx=d.mk?d.mk(tu):d.ctx;
      if(seg.rs&&!probe(dctx,tu,d)){ var al=tu.alt, d2=al&&S[String(al.sub).replace(/#\d+$/,"")]; if(!d2){ if(key) miss=true; return; } tu=al; d=d2; dctx=d.mk?d.mk(tu):d.ctx; if(!probe(dctx,tu,d)){ if(key) miss=true; return; } }   /* (2026-12-28, the long shows: a turn with nothing true to say now is not queued, so a card with nothing to say is never shown; tu.alt stands in for it; a card whose key turn has nothing is not shown at all) */
      if(tu0.any&&tu===tu0) anyOk=true; plan.push({ tu:tu, d:d, dctx:dctx });
    });
    if(miss||(anyT&&!anyOk)) return false;   /* (tu.any: one of these turns at least, in its own words, or the card is not shown) */
    if(seg.rs&&plan.length===1&&seg.min>5000) seg.min=5000;   /* (one sentence left for this picture: it carries the card, never a long quiet after it) */
    plan.forEach(function(pl){ var tu=pl.tu, d=pl.d, dctx=pl.dctx;
      var role=tu.role||d.role, fol=!!tu.fol, sub=tu.sub, ctxf=function(){ var c=dctx(); if(!c) return c; if(seg.rs&&!showable(c)) return null; var nk=nightKeyOf(sub,c); if(nk){ if(A.night.set[nk]) return null; A.night.cur[nk]=1; } c.showT=1; if(fol&&c.tags) c.tags.fol=1; return c; };   /* (N5: a fact told earlier this night is not told again) */
      var it=q(d.ev,{role:role,ttl:ttl,pri:2,rank:40,stg:2,budget:false,followP:0,delay:prev?(tu.gap!=null?tu.gap:350):150,ctx:ctxf,after:prev?prev.id:null,showT:1});
      if(it){ it.showT=1; prev=it; n++; }
    });
    tick(A.now); return n>0;
  }
  /* N5: what was said live at this moment of the race (the call log of emit2) is said again over the clip, at the offsets it had in the race (at most two calls; talk and colour are not calls).
     Only a call that names the rider of the clip (the passer, the man who fell, the winner) and was made within a second and a half of the moment: the log of the same stretch of the race
     says other men's names over another man's clip. hard = the clip's own end: a line that cannot begin inside the clip is dropped, never carried onto the next one */
  function replayCalls(og,ms,hard){
    var r=A.race, L=r&&r.callLog||[]; if(og.key&&(!r||r.key!==og.key)){ L=[]; (A.dayLog||[]).forEach(function(x){ if(x.key===og.key) L=x.L; }); }
    var lo=(+og.tm||0)-1800, hi=(+og.tm||0)+2200, sel=[], last=null;
    L.forEach(function(x){ if(x.t<lo||x.t>hi||x.pri<2||/^(talk_|color_|idle_|records|engines|midpack|teammates|privateer|runaway|lap_|halfway|show_|quali_|race_intro|lineup|season_|career_|wes_|analyst_|rival_|round_|fan_|pick_|time_up|white_flag|laps_to_go)/.test(x.ev)) return;
      var nm=(x.facts&&x.facts.named)||[]; if(og.aId==null||nm.indexOf(og.aId)<0||nm.some(function(id){ return id!==og.aId&&id!==og.dId; })) return; sel.push(x); });   /* (the tester: over Sexton's clip, "There's the move for the lead. The Honda rider goes by." named Sexton second: only calls about the clip's own riders) */
    sel.sort(function(a,b){ return Math.abs(a.t-og.tm)-Math.abs(b.t-og.tm); }); sel=sel.slice(0,2).sort(function(a,b){ return a.t-b.t; });
    sel.forEach(function(x){ var it=q(x.ev,{role:x.role,ttl:12,pri:2,rank:40,stg:2,budget:false,followP:0,delay:100,due:A.now+Math.max(0,Math.min(5000,(x.t-(+og.t0||x.t))*1.15)),after:last?last.id:null,showT:1}); if(it){ it.replay=x; it.showT=1; if(hard!=null){ it.hard=hard; it.exp=Math.min(it.exp,hard); } last=it; } });
    return last;
  }
  /* N5: the start of the last lap, told as what it is: the leader, the man behind him and the gap (the lines of the last lap's lead; nothing in them says a pass) */
  function lastLapCtx(seg){
    return function(){
      var c=baseCtx(), sl=c.slots, t=c.tags; c.facts.ev="last_lap_lead"; c.facts.named=[]; c.showT=1;
      var l1=seg.ldId, l2=seg.sdId; if(!l1||!rider(l1)||!nameRec(l1)) return null;
      sl.last1=nameRec(l1).last; c.facts.named.push(l1); if(l2&&rider(l2)&&nameRec(l2)){ sl.last2=nameRec(l2).last; c.facts.named.push(l2); }
      var g=seg.lgap; if(g!=null&&l2){ if(g<0.5) { t.close=1; t.tight=1; } else if(g<1.6) t.close=1; else t.clear=1; } else t.clear=1;
      var R1=rider(l1); if(R1&&R1.kind==="human"){ t.you=1; sl.you=nameRec(l1).full; c.human=true; if(!t.clear&&!t.close) t.clear=1; }
      return c;
    };
  }
  function showTalk(seg){
    seg=seg||{}; if(!A.G) return false; if(seg.now!=null) A.now=seg.now;
    if(seg.talk&&seg.talk.length) return showTurns(seg,seg.ph==="pre"?"pre":"post");
    if(seg.dayEv&&EV[seg.dayEv]){   /* a day of two classes: the hand-over and the look back at the other class have lines of their own (words-class.js); with none recorded the usual line is said */
      var dph=seg.ph==="pre"?"pre":"post", ci=null, ai=null, dmk=function(){ var f=introCtx(seg.dayEv); return seg.sg?function(){ return withG(seg.sg,f); }:f; };
      ci=q(seg.dayEv,{role:"C",ttl:Math.max(12,Math.min(40,Math.round((+seg.ms||6000)/1000)+8)),pri:2,rank:40,stg:2,post:dph==="post",build:dph==="pre",followP:1,delay:150,budget:false,ctx:dmk(),showT:1});
      if(ci){ ci.showT=1; ai=q(seg.dayEv,{role:"A",ttl:10,pri:2,rank:40,stg:2,post:dph==="post",followP:0,delay:400,budget:false,after:ci.id,ctx:dmk(),showT:1}); if(ai) ai.showT=1; tick(A.now); return true; }
    }
    if(seg.dayEv){ if(seg.ph==="pre"){ seg.k="back"; } else { seg.k="next"; seg.next="none"; } }
    var hard=seg.clip&&(+seg.ms||0)>0?A.now+(+seg.ms)-1900:null;
    var rpl=null; if(seg.orig) rpl=seg.sg?withG(seg.sg,function(){ return replayCalls(seg.orig,seg.ms,hard); }):replayCalls(seg.orig,seg.ms,hard);
    var m=seg.m||seg, ph=(seg.ph==="pre"||seg.show==="pre")?"pre":"post", k=String(seg.k||m.k||""); k=SHOWKIND[k]||k;
    var ev=k==="bridge"?"show_bridge":(k==="back"||k==="forward"||/^game_/.test(k))?"show_"+k:"show_"+ph+"_"+k;   /* (the look back, the way from it to the gate, the pre-game: events of their own) */
    var lastlap=seg.mk==="lastlap"&&ph==="post"&&EV.last_lap_lead; if(lastlap) ev="last_lap_lead";
    if(!EV[ev]) return false;
    var ttl=ph=="post"?Math.max(3,Math.min(40,Math.round((+seg.ms||8000)/1000-1))):Math.max(6,Math.min(40,Math.round(((+seg.ms||8000)/1000)+2)));   /* (the post-race show: a line that cannot begin inside its own clip is dropped, never said over the next one) */
    function mkc(){ var f=lastlap?lastLapCtx(seg):showCtx(ev,ph,k,m,seg); return seg.sg?function(){ return withG(seg.sg,f); }:f; }
    var cx=mkc();
    var it=q(ev,rpl?{role:"A",ttl:ttl+8,pri:2,rank:40,stg:2,post:ph==="post",build:ph==="pre",followP:0,delay:350,budget:false,after:rpl.id,ctx:cx,showT:1}:{role:"C",ttl:ttl,pri:2,rank:40,stg:2,post:ph==="post",build:ph==="pre",followP:1,delay:150,budget:false,ctx:cx,showT:1});
    if(it){ it.showT=1; if(hard!=null){ it.hard=hard; it.exp=Math.min(it.exp,hard); } }
    var long3=ph==="post"&&it&&(seg.orig||lastlap)&&(+seg.ms||0)>=7000;
    if(long3){   /* N5: a long clip is not quiet in its second half: more turns of the conversation, each only if it can still begin inside the clip */
      var noC=!!rpl&&/^show_post_(win|finish)$/.test(ev);   /* (2026-12-29: his call of the flag was just heard again: "Webb takes the win! Webb gets the win, and deserves it.") */
      var it3=q(ev,{role:rpl&&!noC?"C":"A",ttl:3,pri:2,rank:40,stg:2,post:true,followP:0,delay:300,budget:false,due:A.now+Math.round((+seg.ms||8000)*0.5),ctx:mkc(),showT:1}); if(it3){ it3.showT=1; it3.extra=1; if(hard!=null){ it3.hard=hard; it3.exp=Math.min(it3.exp,hard); } }
      if((+seg.ms||0)>=11000){ var it4=q(ev,{role:rpl?"A":"C",ttl:3,pri:2,rank:40,stg:2,post:true,followP:0,delay:300,budget:false,due:A.now+Math.round((+seg.ms||8000)*0.74),ctx:mkc(),showT:1}); if(it4){ it4.showT=1; it4.extra=1; if(hard!=null){ it4.hard=hard; it4.exp=Math.min(it4.exp,hard); } } } }
    tick(A.now);
    return !!(it||rpl);
  }
  /* the press that skips the show (or the end of it): every waiting show line goes; true = a show line is being said and the voice has to stop */
  /* number 14: a show is on (until: its own segment plus a margin; every segment moves it on, so a show that never ended cannot silence the booth for long): what the old chain had waiting goes, and
     a line of it that is being said is cut (true = the voice has to stop); until showOff / showStop nothing but show_* lines is made */
  function showBegin(now,ms){
    if(now!=null) A.now=now;
    if(!EV.show_bridge) return false;   /* (a bank without show lines, the device voice: nothing would speak, so the old chain is not cut) */
    A.showUntil=Math.max(A.showUntil||0,A.now+(+ms||8000)+6000); A.segN=(A.segN|0)+1;
    var b=A.booth, c=b.cur, cut=!!(c&&!c.done&&!/^show_/.test(c.ev)&&!c.showT);
    dropQ(function(x){ return !/^show_/.test(x.ev)&&!x.showT||x.seg!=null&&x.seg!==A.segN; });   /* (a line made for the picture before is never said over this one) */
    if(cut){ c.done=true; c.end=A.now; b.until=A.now; b.lastEnd=A.now; resolveAfter(c.id); }
    return cut;
  }
  /* (2026-12-29) a show is about to start: the live talk begins nothing new, but the sentence on the air is said to its end (booth.js lineOut) */
  function showHold(now,ms){ if(now!=null) A.now=now; if(!EV.show_bridge) return false; A.showUntil=Math.max(A.showUntil||0,A.now+(+ms||6000)+2500); dropQ(function(x){ return !/^show_/.test(x.ev)&&!x.showT; }); return true; }
  function showOff(now){ if(now!=null) A.now=now; A.showUntil=0; A.segN=(A.segN|0)+1; dropQ(function(x){ return x.seg!=null; }); }   /* (the show's picture is gone: its lines not said yet go with it) */
  function showCut(now){ if(now!=null) A.now=now; dropQ(function(x){ return !!x.showT&&x.hard!=null; }); }   /* (2026-12-28: a play ended before its time: what was waiting to be said over it goes, never over the next play) */
  function showStop(now){
    if(now!=null) A.now=now;
    A.showUntil=0; A.segN=(A.segN|0)+1;
    var b=A.booth, c=b.cur, cut=!!(c&&!c.done&&(/^show_/.test(c.ev)||c.showT));
    dropQ(function(x){ return /^show_/.test(x.ev)||x.showT; });
    if(cut){ c.done=true; c.end=A.now; b.until=A.now; b.lastEnd=A.now; resolveAfter(c.id); }
    return cut;
  }
  function shot(s){ if(!s) { A.shotInfo=null; return; } A.shotInfo={kind:s.kind||null,riders:(s.riders||[]).slice(),section:s.section||null,at:A.now}; }
  function lineDone(id,now){ if(now!=null) A.now=now; var b=A.booth; b.fb=true; if(b.cur&&b.cur.id===id&&!b.cur.done){ b.cur.done=true; b.cur.end=A.now; b.until=A.now; b.lastEnd=A.now; } tick(A.now); }
  function lineStart(id,now){ if(now!=null) A.now=now; var b=A.booth; if(b.cur&&b.cur.id===id){ b.cur.at=A.now; b.until=A.now+b.cur.est; } }
  function pause(){ if(A.paused) return; A.paused=true; A.pausedAt=A.now; A.q=A.q.filter(function(x){ return x.pri===3&&false; }); var b=A.booth; b.until=0; if(b.cur) b.cur.done=true; }
  function resume(now){ if(!A.paused) return; if(now!=null) A.now=now; var d=A.now-A.pausedAt; A.paused=false; var r=A.race; if(r){ if(r.lapAt) r.lapAt+=d; if(r.gateAt) r.gateAt+=d; } }
  function story(){ var s=A.story; if(s&&s.until&&A.now>s.until+6000&&s.kind!=="leader"&&A.race&&A.race.cur){ var l=A.race.cur[0]; return {kind:"leader",label:"the leader",riders:l?[l.s]:[],ids:l?[seatId(l.s)]:[],section:null,lap:lapNo(),at:A.now,until:A.now}; } return s; }
  function upcoming(){ return A.q.filter(function(x){ return x.story&&x.race===(A.race&&A.race.key); }).map(function(x){ return {kind:x.story,at:x.due,riders:(x.subj||[]).slice(),ev:x.ev,pri:x.pri}; }).sort(function(a,b){ return a.at-b.at; }); }
  function setTrack(t){ t=t||{}; A.track.layout=t.layout||null; A.track.sectionAt=typeof t.sectionAt==="function"?t.sectionAt:null; }
  /* the variety memory (which lines were heard and how long ago) and the sitting's flags, for the page to keep with its save */
  function state(){ var age={}, sd={}; for(var k in A.used) age[k]=Math.max(0,Math.round(A.now-A.used[k])); for(var h in A.said){ var a=A.now-A.said[h]; if(a<SAIDMS) sd[h]=Math.max(0,Math.round(a)); }
    var out={v:1,recent:A.recent,age:age,sit:A.sit,said:sd,showRing:A.showRing,showNo:A.showNo,longRing:A.longRing,longNo:A.longNo,night:A.night}; if(XC) out.xm=XC.state();   /* N5: the shows' memory (the last shows' sentences, this night's told facts) */
     if(A.mem){ memPrune(); out.mem=A.mem; }   /* mxann4: mem = the ledger (what was said about the season: a reload grades the right pick and tells nothing twice) */
    return JSON.parse(JSON.stringify(out)); }   /* said: the texts of the last 10 minutes (hashes), so a reload never repeats them */
  function restore(st,now){ if(!st||st.v!==1) return; if(now!=null) A.now=now; if(st.xm&&XC) XC.restore(st.xm); if(Array.isArray(st.recent)) A.recent=st.recent.slice(-12); if(st.age) for(var k in st.age) A.used[k]=A.now-(+st.age[k]||0); if(st.sit) for(var k2 in st.sit) A.sit[k2]=st.sit[k2]; if(st.said&&typeof st.said==="object") for(var h in st.said) A.said[h]=A.now-(+st.said[h]||0);
    if(st.showRing&&typeof st.showRing==="object"){ A.showRing=JSON.parse(JSON.stringify(st.showRing)); A.showNo=+st.showNo||0; } if(st.longRing&&typeof st.longRing==="object"&&st.longNo){ A.longRing=JSON.parse(JSON.stringify(st.longRing)); A.longNo=JSON.parse(JSON.stringify(st.longNo)); } if(st.night&&typeof st.night==="object"&&st.night.set) A.night={key:String(st.night.key||""),set:JSON.parse(JSON.stringify(st.night.set)),cur:{}};
    if(st.mem&&typeof st.mem==="object"&&st.mem.v===1&&st.mem.jid) try{ A.mem=JSON.parse(JSON.stringify(st.mem)); }catch(e){} }   /* an older state without it restores as before; a ledger of another season is dropped on its first use (memL: the journal's id) */
  function set(k,v){ if(k==="rec"){ setRec(v); return; } if(k==="recHas"){ o.recHas=typeof v==="function"?v:null; return; } if(k==="recPair"){ o.recPair=typeof v==="function"?v:null; return; } if(k==="speed"||k==="chatter"||k==="era"||k==="lapMs") o[k]=v; if(k==="sayNames"){ sayNames=v||{}; A.names={}; } }
  /* brief 106 (the CEO: "After the race, the announcers keep talking about the race. It's already over."): the page has moved on from the race. Nothing live is said about it
     any more and its waiting lines are dropped; keep "round" = the podium shows (the round's and the season's lines stay), "season" = the champion shows (only those stay).
     Lines of another race stay. Returns true when the line being said now has to stop (the booth stops the voice, the caption goes) */
  function leave(keep,now){
    if(now!=null) A.now=now; var r=A.race, b=A.booth, lv=keep==="season"?2:keep==="round"?1:0;
    if(r) r.left=true;
    dropQ(function(x){ return !(r&&x.race&&x.race!==r.key)&&!(lv&&(x.stg|0)>=lv); });
    var c=b.cur, cut=!(c&&!c.done&&lv&&(c.stg|0)>=lv);
    if(cut){ if(c&&!c.done){ c.done=true; c.end=A.now; resolveAfter(c.id); } b.until=A.now; b.lastEnd=A.now; }
    return cut;
  }
  /* a call from inside the race is being said (not the flag, not a result): the booth cuts it when the race is over */
  function liveLine(){ var c=A.booth.cur; return !!(c&&!c.done&&!c.post&&A.race&&A.race.gated&&c.ev!=="checkered"&&c.ev!=="photo_finish"&&(A.booth.fb||A.now<A.booth.until)); }
  function reset(){ A.showUntil=0; A.q=[]; A.race=null; A.R=null; A.rmap=null; A.rounds={}; var b=A.booth; b.until=0; b.cur=null; }

  /* (2026-12-28) Adam and Eric together: the whole exchanges (exchanges.js), asked by emit2, prepare, cutOK, tick, talk and the call's follow-up */
  var CF=null; try{ CF=MX.CallFlow&&MX.CallFlow.attach({A:A,ev:function(ev){ return EV[ev]||null; },rank:function(ev){ var E=EV[ev]; return E&&E.rank!=null?E.rank:50; },prepare:prepare,tplText:tplText,tplTags:tplTags,rows:function(){ return liveRows(); },pass:function(e){ var r=A.race; if(!TMm()||!r||!r.gated||e.t==null||screenAt(e.t)<A.now-1500) return null; var it=q("track_pass",{ctx:trackPassCtx(e,e.lap,e.t),due:Math.max(A.now,screenAt(e.t)+400),ttl:5,pri:2,subj:[e.a],story:"pass",followP:0}); if(it){ it.passPos=e.pos; it.passD=e.d; } return it; }})||null; }catch(e){ CF=null; }   /* (2026-12-28) the flow of the call (callflow.js) */
  var XC=null; try{ XC=MX.Exchanges&&MX.Exchanges.attach({A:A,o:o,rec:function(){ return REC; },T:TMm,clock:rclock,rows:liveRows,lapsKnown:lapsKnown,nextBigAt:nextBigAt,seat:seatId,rider:rider,human:isHumanSeat,
    pic:PIC,mem:BMM,rnd:rnd,trend:trendOf,setStory:setStory,say:function(l){ say(l); },dropQ:dropQ,resolveAfter:resolveAfter,emit:emit,told:recTold,want:function(st){ if(onStory) onStory(st); }})||null; }catch(e){ XC=null; }
  /* the booth must never break the game: a bug in here is swallowed (and logged once), the race goes on. create({debug:true}) throws instead
     (the tests). */
  var warned=false;
  function safe(f,def){ return function(){ try{ return f.apply(null,arguments); }catch(e){ if(o.debug) throw e; if(!warned){ warned=true; try{ if(g.console&&g.console.warn) g.console.warn("announce.js:",e&&e.message); }catch(x){} } return def; } }; }
  return {feed:safe(feed),tick:safe(tick),phase:safe(phase),shown:safe(shown),shot:safe(shot),show:safe(showTalk,false),showCut:safe(showCut),showNew:safe(showNew,0),callsBetween:safe(function(t0,t1){ var r=A.race, L=r&&r.callLog||[]; return L.filter(function(x){ return x.t>=t0&&x.t<=t1; }).map(function(x){ return {t:x.t,ev:x.ev,role:x.role,text:x.out.text}; }); },[]),showProbe:safe(function(){ var S=showSubs(), out={}, k, ok; for(k in S){ ok=null; try{ ok=!!S[k].ctx(); }catch(e){ ok="ERR "+e.message; } out[k]=ok; } out._memOn=memOn(); out._ri=memRi(); out._rdone=!!A.rdone; return out; },{}),showBegin:safe(showBegin,false),showHold:safe(showHold,false),showOff:safe(showOff),segNo:safe(function(){ return A.segN|0; },0),segDue:safe(function(ms){ var n=A.segN|0, t=A.now+(ms|0); for(var k=0;k<A.q.length;k++){ var x=A.q[k]; if(x.seg===n&&x.due<=t&&x.exp>A.now) return true; } return false; },false),showStop:safe(showStop,false),lineDone:safe(lineDone),lineStart:safe(lineStart),story:safe(story,null),upcoming:safe(upcoming,[]),setTrack:safe(setTrack),
    state:safe(state,null),restore:safe(restore),set:safe(set),reset:safe(reset),leave:safe(leave,true),liveLine:safe(liveLine,false),pause:safe(pause),resume:safe(resume),
    history:function(){ return A.hist.slice(); },queue:function(){ return A.q.map(function(x){ return {ev:x.ev,pri:x.pri,due:x.due,exp:x.exp,after:x.after}; }); },
    clockLeft:safe(clockLeft,null),   /* the seconds left on the race clock as the announcer knows them (a test compares it with the clock on the screen) */
    _A:A};
}

MX.Announce={create:create,sayify:sayify,respell:respell,respellFull:respellFull,sayName:sayName,humanSay:humanSay,words:words,ordWord:ordWord,plateWords:plateWords,yearWords:yearWords,sectionFromLayout:sectionFromLayout,eraOf:eraOf,rec:{fill:recFill,slot:recSlot,gap:recGap,last:recLast,join:recJoin,cap:recCap},
  crew:function(){ var B=BANK(); return B?B.crew:null; }};
if(typeof module!=="undefined"&&module.exports) module.exports=MX.Announce;
})(typeof window!=="undefined"?window:globalThis);
