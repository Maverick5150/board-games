/* MOTOCROSS WAR - THE REGIONAL VOICES OF THE RIDERS (MXWar.RiderVoices; voices28, 2026-12-28). Pure, no DOM draw, no random, ES5 (the Fire TV WebView), the same file on the solo page and on the Party TV.
   The owner: "You need to research where each rider is from. You need to research their accent, and you need to find a voice fitting for each rider." 39 recorded voices (the cast below, made by BG_audit/games/mxwar/voices28/build-words.py) each stand for a region of the
   world; a real rider speaks with the accent of his home region (never an imitation of the real man: only the region), a star has his own voice, a person at home speaks American. A rider's answers are whole recorded stories ("R_<voice>|<text>").
     of(rider)               his voice id: a star's own, else the first of his region's voices (his own hash), or null (not known / no voice)
     candidates(rider)       all voices that may speak for him, best first;   pick(rider,o) the same, ready ones only, minus the ones taken in this show, the pinned one first
     cover(vid,has)          {keys:{key:[texts that are recorded]},n}   (has = fn(role,unit): the booth's index; with none recorded nothing is ready and nothing changes anywhere)
     opts(key,m,c) / fits(text,rk,m,c)   the old semantic key of a fact -> the answer keys + question keys that tell it, and whether a text may be said after THIS race (the one place that decides what an answer claims)
     load(cb)                the two big data files (homes.js, words-28.js) are fetched only when an interview is near. */
(function(g){
"use strict";
var MX=g.MXWar=g.MXWar||{};
if(MX.RiderVoices) return;
function req(p){ try{ return typeof require==="function"?require(p):null; }catch(e){ return null; } }
function HM(){ return MX.RiderHomes||req("./homes.js"); }
function WN(){ return MX.RegionalWords||req("./words-28.js"); }
var BASE=""; try{ var cs=g.document&&g.document.currentScript; if(cs&&cs.src) BASE=cs.src.replace(/[^\/]*$/,""); if(!BASE&&g.document) BASE=/\/firestick\//i.test(g.location&&g.location.pathname||"")?"../mxwar/":""; }catch(e){}
function hashS(s){ var h=2166136261; s=String(s); for(var i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,16777619); } return (h>>>0); }

/* the cast: [id, label, region groups (homes.js), stars (a rider with his own voice; a lookup only, never shown)] */
/*cast:begin*/var CAST=[["ca1","San Diego showman",["cal"],["Jeremy McGrath","Rick Johnson","Ryan Morais"]],["ca2","Inland dry one",["cal"],["Jeff Ward","Mike Kiedrowski","Blake Baggett","David Pingree"]],["ca3","Southern California kid",["cal"],["Haiden Deegan","Ron Lechien","Jeff Matiasevich","Mike Alessi"]],["ca4","Old school Californian",["cal"],["Bob Hannah","Steve Lamson","Damon Huffman","Mike Bell"]],["ca5","Quiet Californian",["cal"],["Broc Glover","Marty Smith","Johnny O'Mara","Cole Seely"]],["ca6","Northern Californian",["cal"],["Brad Lackey","George Holland","Dave Castillo"]],["so1","Florida panhandle",["deep"],["Ricky Carmichael","Joey Savatgy","Tim Ferry"]],["so2","Central Florida",["deep"],["James Stewart","Malcolm Stewart","R.J. Hampshire"]],["so3","Mississippi",["deep"],["Kevin Windham","Davi Millsaps"]],["so4","Georgia",["deep"],["Ezra Lusk","Adam Cianciarulo"]],["ap1","North Carolina",["app"],["Cooper Webb","Damon Bradshaw"]],["ap2","Virginia and Tennessee hills",["app"],["Zach Osborne","David Bailey","Mike Brown","Nathan Ramsey"]],["ap3","Missouri and Kansas",["app","mid2"],["Jeff Emig","Austin Forkner"]],["tx1","Texas",["tex"],["Kent Howerton","Steve Wise","John Short"]],["tx2","Oklahoma",["tex"],["Trey Canard","Guy Cooper","Justin Bogle","Colt Nichols"]],["um1","Minnesota",["mid"],["Ryan Dungey","Jeff Stanton"]],["um2","Wisconsin and Michigan",["mid"],["Jeremy Martin","Alex Martin","Brian Swink","Todd DeHoop","Broc Tickle"]],["mw1","Illinois and Indiana",["mw"],["Mark Barnett","Mike LaRocco","Chase Sexton"]],["mw2","Ohio",["mw"],["Aaron Plessinger"]],["ne1","New York",["ne"],["Justin Barcia","Jim Weinert","Justin Cooper"]],["ne2","New England",["nen","ne2"],["Doug Henry","John Dowd","Jimmy Ellis","Jo Jo Keller"]],["ne3","Pennsylvania and Maryland",["ne"],["Travis Pastrana","Broc Hepler","Tony DiStefano"]],["ro1","Colorado",["west"],["Eli Tomac"]],["ro2","New Mexico and Idaho",["west"],["Jason Anderson","Ivan Tedesco","Jake Weimer","Chance Hymas"]],["nw1","Washington State",["nw"],["Ryan Villopoto","Levi Kitchen"]],["au1","Queensland, the young one",["au"],["Jett Lawrence"]],["au2","New South Wales",["au"],["Chad Reed","Hunter Lawrence"]],["nz1","New Zealand",["nz"],["Cole Davies","Ben Townley"]],["uk1","Scotland",["uk"],["Dean Wilson"]],["uk2","England",["uk2","ie"],["Max Anstie","Tommy Searle","James Dobb"]],["fr1","French, the elegant one",["fr"],["Jean-Michel Bayle","Christophe Pourcel","Mickael Pichon"]],["fr2","French, the smiling one",["fr"],["Marvin Musquin","Dylan Ferrandis","David Vuillemin","Tom Vialle"]],["de1","German",["de"],["Ken Roczen"]],["za1","South African",["za"],["Grant Langston","Greg Albertyn","Tyla Rattray"]],["nl1","Dutch and Belgian",["nl"],["Pierre Karsmakers","Roger De Coster","Stefan Everts"]],["la1","Latin American",["mx","es"],["Ernesto Fonseca","Anthony Rodriguez","Jorge Prado"]],["jp1","Japanese",["jp"],["Jo Shimoda","Akira Narita"]],["se1","Scandinavian",["se","fi"],["Fredrik Noren"]],["it1","Italian",["it"],["Alessio Chiodi"]]];/*cast:end*/
var AMG={cal:1,deep:1,app:1,mid2:1,tex:1,mid:1,mw:1,ne:1,nen:1,ne2:1,west:1,nw:1};   /* the American regions: a man from "us" (no home town known) and a person at home take any American voice */
var ALIAS={ uk:["uk2"] };   /* (the "uk" men of homes.js are English: the Scottish voice uk1 speaks for his star only) */
var BY=null, STAR=null, AMER=null, ID=null;
function norm(s){ return String(s==null?"":s).toLowerCase().replace(/[^a-z0-9]/g,""); }
function init(){
  if(BY) return; BY={}; STAR={}; AMER=[]; ID={};
  CAST.forEach(function(c){ var id=c[0], gs=c[2], i, am=gs.length>0; ID[id]=c; for(i=0;i<gs.length;i++){ if(!AMG[gs[i]]) am=false; if(!ALIAS[gs[i]]) (BY[gs[i]]||(BY[gs[i]]=[])).push(id); } if(am) AMER.push(id); c[3].forEach(function(n){ var k=norm(n); if(k&&!STAR[k]) STAR[k]=id; }); });
  for(var a in ALIAS) BY[a]=ALIAS[a].slice();
}
/* a name's token (homes.js): the 32 bit FNV-1a hash of the normalised name, 6 characters of base 36 */
function token(name){ var n=hashS(norm(name))%2176782336, s=n.toString(36); while(s.length<6) s="0"+s; return s; }
var GMAP=null, GSRC=null;
function groupOf(name){
  var H=HM(); if(!H||!H.g) return null;
  if(GSRC!==H){ GSRC=H; GMAP={}; for(var gk in H.g){ var s=H.g[gk]; for(var i=0;i+6<=s.length;i+=6) GMAP[s.substr(i,6)]=gk; } }
  return GMAP[token(name)]||"us";
}
function order(list,key){ return list.slice().sort(function(a,b){ var x=hashS(key+"|"+a), y=hashS(key+"|"+b); return x-y||(a<b?-1:1); }); }
function isHuman(r){ return !!(r&&(r.kind==="human"||r.human||/^h\d+$/.test(String(r.id||"")))); }
/* every voice that may speak for him, the best first (a star's own, then his region's, in the order of his own hash); [] = none (a Canadian: no voice yet) */
function candidates(rider){
  init(); var r=rider&&typeof rider==="object"?rider:{name:rider}, nm=String(r.name||""); if(!nm) return [];
  var out=[], st=null, pool=[];
  if(isHuman(r)||r.kind==="privateer") pool=order(AMER,"p|"+nm);
  else { st=STAR[norm(nm)]||null; var gp=groupOf(nm); if(gp===null) return st?[st]:[]; pool=gp==="us"?order(AMER,"p|"+nm):gp==="ca"?[]:order(BY[gp]||[],"p|"+nm); }
  if(st) out.push(st); pool.forEach(function(v){ if(out.indexOf(v)<0) out.push(v); }); return out;
}
function star(name){ init(); return STAR[norm(name)]||null; }
function of(rider){ var c=candidates(rider); return c.length?c[0]:null; }
/* what of a voice is recorded: {keys:{key:[texts]}, n} */
function cover(vid,has){
  var W=WN(), A=W&&W.a&&W.a[vid], o={keys:{},n:0}; if(!A||typeof has!=="function") return o;
  for(var k in A){ var L=A[k], ok=[], i; for(i=0;i<L.length;i++){ var yes=false; try{ yes=!!has("R_"+vid,L[i]); }catch(e){ yes=false; } if(yes) ok.push(L[i]); } if(ok.length){ o.keys[k]=ok; o.n+=ok.length; } }
  return o;
}
var HEAD=["win","win_close","win_wire","win_back","p2","p3","bad"], MINR=5;
/* enough of the voice is in the booth's index: five answers at least, one of them for a result */
function ready(vid,has,cov){ var c=cov||cover(vid,has); if(c.n<MINR) return false; for(var i=0;i<HEAD.length;i++) if(c.keys[HEAD[i]]) return true; return false; }
/* the voices that can speak now, in order: his pinned voice (a season's choice) first, none that were taken in this show, none that are not ready; a person at home takes the voice with most recorded answers (he is in every race) */
function pick(rider,o){
  o=o||{}; var c=candidates(rider), out=[], has=o.has, cv={};
  if(isHuman(rider)&&typeof has==="function"){ var mx=0; c.forEach(function(v){ cv[v]=cover(v,has).n; if(cv[v]>mx) mx=cv[v]; }); c=c.filter(function(v){ return cv[v]>=0.8*mx; }).concat(c.filter(function(v){ return cv[v]<0.8*mx; })); }
  if(o.pinned&&c.indexOf(o.pinned)>=0) c=[o.pinned].concat(c.filter(function(v){ return v!==o.pinned; }));
  c.forEach(function(v){ if(o.taken&&o.taken[v]) return; if(typeof has==="function"&&!ready(v,has)) return; out.push(v); });
  return out;
}

/* ---------------- what an answer may claim ---------------- */
var RX={
  ins:/\binside\b/i, out:/\boutside\b/i,
  lead:/\b(lead|leader|leading|led|out front)\b|\bwire to wire\b/i,
  every:/\bevery (single )?lap\b|\bwire to wire\b|\bstart to finish\b|\b(whole|entire) race\b|\ball race\b|\ball day\b|\bgate to the (flag|line|finish)\b|\boff the gate and never\b|\bnever backed off\b/i,
  farback:/\b(way back|back of the (pack|field)|dead last|at the back)\b/i,
  won:/\b(won(?!['’])|win|wins|winner|victory)\b/i,
  close:/\bright on me\b|\bon my (rear|back|wheel|tail)\b|\bbreathing down\b|\bso close\b|\bclose behind\b|\bbehind me\b/i,
  crash:/\b(crash(ed|es|ing)?|fell|tucked|went down|slid|sliding|down i went|twisted)\b/i,
  up:/\b(got (back )?up|get (back )?up|got back on|back on the bike|picked (it|the bike|myself) up|stood up|remount\w*)\b/i,
  track:/\b(ruts?|whoops|rough|bumpy|holes?)\b/i,
  weather:/\b(mud|muddy|rain|raining|wet|sand|sandy|dusty|hard.?pack|slick)\b/i,
  shade:/\b(shade|patch of grass|in the sun|sunburn\w*)\b/i,
  last:/\b(last|final) (lap|corner|turn|straight|stretch|jump)\b|\bto the (flag|line)\b|\bat the end\b|\bnear the end\b/i,
  clean:/\b(clean|tidy|straight|steady|smooth)\b|threw nothing away|kept (it|my lines)|kept to my lines/i,
  pack:/\bbar-to-bar\b|\belbows\b|\bnobody (gives|waves|hands)\b|\bno gifts?\b|\bgift\b|\bfought for (every|each)\b|\bin my business\b|\bbumping\b|\bscraps?\b/i,
  stuck:/\bstuck\b|\bcouldn.?t (find|make)\b|\bnot acceptable\b|\bnot good enough\b|\bwasn.?t enough\b/i,
  blame:/\bmess(ed)? up\b|\bmad at myself\b|\bwhere I braked\b|\blines I want to look\b|\bfix it\b|\bmy fault\b|\bbeat myself\b/i,
  broke:/\b(didn.?t finish|dnf|pulled off|(bike|engine|motor) (broke|died|quit|blew)|flat tire)\b/i
};
var FL={};
function flagsOf(t){ var f=FL[t]; if(f) return f; f={}; for(var k in RX) f[k]=RX[k].test(t); FL[t]=f; return f; }
var LASTNO=/^(pass|fall|climb|passed|took_lead|s_hole|s_bad|bad|win_back|battle)$/;
/* may this text be said after THIS race? rk = the answer's key, m = the rider's memory of the race (interviews.js), c = the fact (its clip names the man he passed) */
function fits(t,rk,m,c){
  var X=flagsOf(t), win=m.place===1&&!m.dnf, d=c&&c.clip&&c.clip.d!=null?c.clip.d:-1, falls=!!(m.falls&&m.falls.length);
  if(X.ins||X.out){ if(rk==="pass"||rk==="took_lead"){ var ti=m.tries&&m.tries.inside||{}, tw=m.tries&&m.tries.wide||{}; if(X.ins&&!(d>=0&&ti[d])) return false; if(X.out&&!(d>=0&&tw[d])) return false; } else return false; }   /* (the side of a pass is told only when the record shows that side) */
  if(X.lead&&!(win||m.took||(m.led|0)>0)) return false;
  if(X.every&&!(win&&m.wire)) return false;   /* (a wire-to-wire winner may tell it with any winner's key; nobody else may) */
  if(X.farback&&!((m.lap1|0)>=Math.max(12,0.5*(m.n|0)))) return false;   /* ("way back" is told only by a man who really was in the back half after lap 1) */
  if(X.won&&!(win||rk==="p2"||rk==="p3")) return false;
  if(X.close&&rk!=="win_close"&&rk!=="l_held"&&rk!=="battle") return false;
  if((X.crash||X.up)&&rk!=="fall"&&!falls) return false;
  if(X.track&&!(m.rough||m.anyRut||m.anyWhoops)) return false;
  if(X.weather) return false;
  if(X.shade&&m.stadium) return false;   /* (nobody looks for shade or a patch of grass in a stadium at night) */
  if(X.broke&&!m.dnf) return false;
  if(X.clean&&falls&&rk!=="fall") return false;   /* (a man who went down does not say he kept it clean, steady or straight) */
  if(X.pack&&m.alone&&/^(mid|p45|p6)$/.test(rk)) return false;   /* (a man who rode alone does not tell a pack fight) */
  if(X.stuck&&(m.net|0)>=4&&/^(mid|p45|p6)$/.test(rk)) return false;   /* (a man who came through the field was not stuck) */
  if(X.blame&&rk==="c_race"&&m.place<=3&&!m.dnf) return false;   /* (a podium man does not end by blaming himself) */
  if(X.last&&LASTNO.test(rk)&&!(m.lp||m.ll)) return false;
  return true;
}
function hurt(m){ if(m.dnf) return true; var f=m.falls||[]; for(var i=0;i<f.length;i++) if(f[i].out||(f[i].t1-f[i].tm)>12000) return true; return false; }
/* the old semantic key of a fact -> [answer key, question key] in the order they are tried. Names that mean two things: the old t_in / t_out (the side of a pass) are not here; the new t_in / t_out (whoops, ruts) have no question yet. */
var MAP={
  win:[["win","q_win"]], win_close:[["win_close","q_win_close"],["win","q_win"]], win_wire:[["win_wire","q_win_wire"],["win","q_win"]], win_back:[["win_back","q_win_back"]],
  p2:[["p2","q_p2"]], p3:[["p3","q_p3"]], p45:[["p45","q_p45"]], p6:[["p6","q_p6"]], mid:[["mid","q_mid"],["bad","q_mid"]], back:[["bad","q_back"]], dnf:[["dnf","q_dnf"]],   /* (p45, p6, mid: the American voices; dnf: the 14 star voices; a voice that has none of them stays with its old voice for that result, mid also falls back to its "bad day" answer) */
  s_hole:[["s_hole","f_start"]], s_bad:[["s_bad","f_start"]],
  took_lead:[["took_lead","f_pass"],["pass","f_pass"]], pass:[["pass","f_pass"]], l_pass:[["pass","f_pass"]], climb:[["climb","q_climb"]],
  passed:[["passed","f_what"]], l_lost:[["l_lost","f_what"]], battle:[["battle","f_battle"]], fall:[["fall","f_fall"]],
  l_held:[["l_held","f_last"]], l_push:[["l_push","f_last"]], x_fast:[["x_fast","f_fast"]], x_points:[["x_points","f_points"]]
};
function opts(key,m,c){
  var k=/^fall_/.test(key)?"fall":key, L=MAP[k]; if(!L) return [];   /* (s_top3, s_mid, alone, l_out: no regional answer; p45, p6, dnf only for the voices that have one: the others stay with their old voice) */
  if(k==="took_lead"&&m.wire) return [];   /* (a man who led every lap did not "get by him" and take the lead) */
  if(k==="fall"&&!(m.rem&&!m.dnf&&!hurt(m))) return [];   /* (every fall answer says he got up and rode on) */
  if((k==="mid"||k==="back")&&(m.net|0)>=4) return L.filter(function(o){ return o[0]!=="bad"; });   /* (a "bad day" answer is not told by a man who came through the field; the plain mid-field answer is) */
  return L;
}
/* his closing words: a winner his own, else the one for every race */
function goodbye(m){ return m.place===1&&!m.dnf?["c_win","c_race"]:["c_race"]; }   /* (c_win has a winner's words: "the best feeling there is": only the winner tells it) */

/* ---------------- the clean text and the clip key ---------------- */
function clean(t){ return String(t).replace(/\[[^\]]*\]/g,"").replace(/\s+/g," ").replace(/^\s+|\s+$/g,""); }   /* (the same as rec/mk28.py: the audio tags are for the recording only) */
function keyOf(vid,t){ return "R_"+vid+"|"+clean(t); }
function nameOf(vid){ init(); var c=ID[vid]; return c?c[1]:""; }

/* ---------------- the two big files, fetched only when an interview is near ---------------- */
var LD={ n:0, cbs:[] };
function loaded(){ return !!(HM()&&WN()); }
function load(cb){
  if(loaded()){ if(cb) cb(true); return true; }
  if(cb) LD.cbs.push(cb);
  var doc=g.document; if(!doc||!doc.createElement||LD.n>=3) { if(!LD.n&&cb){ var c=LD.cbs.splice(0); c.forEach(function(f){ try{ f(false); }catch(e){} }); } return false; }
  if(LD.busy) return false; LD.busy=true; LD.n++; var left=2, fin=function(){ if(--left>0) return; LD.busy=false; var ok=loaded(), c=LD.cbs.splice(0); c.forEach(function(f){ try{ f(ok); }catch(e){} }); };
  ["homes.js","words-28.js"].forEach(function(f){ var s=doc.createElement("script"); s.async=true; s.src=(BASE||"")+f; s.onload=fin; s.onerror=function(){ try{ if(s.parentNode) s.parentNode.removeChild(s); }catch(e){} fin(); }; (doc.head||doc.body||doc.documentElement).appendChild(s); });
  return false;
}

MX.RiderVoices={ star:star, of:of, candidates:candidates, pick:pick, ready:ready, cover:cover, opts:opts, fits:fits, goodbye:goodbye, hurt:hurt, clean:clean, keyOf:keyOf, name:nameOf, groupOf:groupOf, token:token, norm:norm, load:load, loaded:loaded, cast:function(){ return CAST; }, HEAD:HEAD, MINR:MINR };
if(typeof module!=="undefined"&&module.exports) module.exports=MX.RiderVoices;
})(typeof window!=="undefined"?window:globalThis);
