/* MOTOCROSS WAR — the season: every round of the chosen year in calendar order, every race a game of War. Pure, no DOM.
   Node: module.exports = MXWar.Season (requires race.js and round.js); browser: window.MXWar.Season (load race.js, round.js first).
   newSeason(season, index, opts, humans, seed): season = one packed season (mxwar/data/<series>-<year>.js), index = mxwar/data/index.js
   (the formats). The formats this season needs are COPIED into G, and every round's entry list too, so a save is self-contained.
   Riders: the season's real premier-class riders (their real number when the research has it; otherwise a GENERATED plate, flagged
   plateGen, never shown as the real one), the human rider(s) (their own name, number and bike; hot seat on one device, later every Party
   phone), and, only when a race needs more riders than the season's documented roster, clearly labelled privateers (kind "privateer",
   generated names; never presented as real people).
   A round's night: the riders listed in that round's real results first, then the rest of the roster (most starts first), then privateers;
   the human riders always ride and take the place of the last real rider. The seed order (standings points, then the real final position)
   splits the heats, as qualifying does.
   Championship standings: points (the era's table), then wins, then the most 2nds, 3rds ... (the AMA's tie-break), then the better finish
   at the most recent round, then the real final position, then the id: every rider their own place 1..N (the CEO's rule).
   Flow: next(G) says what is next; startRace(G) builds the race (phase "gate"); apply(G, {t:"drop"} | {t:"flip", s}) for a human; step(G)
   for the next phase (computers / auto); simRace(G) runs a whole race (a race the page doesn't show). A finished race is recorded at once;
   a finished round is scored at once; the page saves G after every race (G is plain JSON: Save + Continue resume it exactly, mid-race too).
   snapshot(G, seat): seat = the human rider index (-1 = the TV).
   mxtime: every race is built with its time-model info (startRace: series, year, kind, laps, typical lap, first lap, best lap), so the cards decide
   REAL lap times (time.js, race.js standings); the House "Cards per rider" row is Auto by default (cardsFor); a race saved before the model gets
   one from the lap it is on when the save is upgraded (adoptTime). */
(function(g){
"use strict";
var MX=g.MXWar=g.MXWar||{};
if(MX.Season) return;
var Race=MX.Race||(typeof require==="function"?require("./race.js"):null);
var Round=MX.Round||(typeof require==="function"?require("./round.js"):null);
var VER=1, MAXH=8;
/* mxtime: the time model (mxwar/time.js) turns every battle into a lap with real seconds; read lazily (the files may load in either order) */
function TM(){ return MX.Time||(typeof require==="function"?require("./time.js"):null); }
/* mxann4: the season journal (mxwar/journal.js): what the booth remembers of every race and round; never part of the rules, never fatal */
function JN(){ if(MX.Journal) return MX.Journal; try{ return typeof require==="function"?require("./journal.js"):null; }catch(e){ return null; } }
/* fix49 (briefs 108 A, 109): qualifying (mxwar/quali.js) and the fantasy top five (mxwar/fantasy.js), both options of a NEW season (o.quali, o.fantasy); a season saved before has neither key and
   runs exactly as it did; a page without the two files runs without them. The hooks: startRound (the sheet, the heats in qualifying order), startRace (the riders' form; the first gate closes the
   fantasy sheets), endRound (the points), nextSeason (every person's best results by city go along) */
function QL(){ if(MX.Quali) return MX.Quali; try{ return typeof require==="function"?require("./quali.js"):null; }catch(e){ return null; } }
/* brief 95 B: the rivalries (mxwar/rivals.js), an option of a NEW season (o.rivals); a season saved before has no key and runs exactly as it did. The hooks: startRace (the pairs on the gate go to the race), endRace
   (what the race did between the riders), endRound (they cool, the title), nextSeason (the book goes along) */
function FT(){ if(MX.Fights) return MX.Fights; try{ return typeof require==="function"?require("./fights.js"):null; }catch(e){ return null; } }   /* number 11: fist fights after a race (fights.js; "Rough stuff" On) */
function RH(){ if(MX.Rough) return MX.Rough; try{ return typeof require==="function"?require("./rough.js"):null; }catch(e){ return null; } }   /* number 10: rough stuff and the officials (mxwar/rough.js) */
function RV(){ if(MX.Rivals) return MX.Rivals; try{ return typeof require==="function"?require("./rivals.js"):null; }catch(e){ return null; } }
/* number 9: injuries (mxwar/injury.js), an option of a NEW season (o.injuries; o.worst = the very worst, Off until the stopped-race picture exists); a season saved before has no key and runs exactly as it did. The hooks: startRound
   (who is missing, who is back), startRace (the rust of the ones who are back), endRace (who was hurt), nextSeason (who retired goes along) */
function IJ(){ if(MX.Injury) return MX.Injury; try{ return typeof require==="function"?require("./injury.js"):null; }catch(e){ return null; } }
function FN(){ if(MX.Fantasy) return MX.Fantasy; try{ return typeof require==="function"?require("./fantasy.js"):null; }catch(e){ return null; } }

function rnd(G){ var t=(G.rs=(G.rs+0x6D2B79F5)>>>0); t=Math.imul(t^(t>>>15),t|1); t^=t+Math.imul(t^(t>>>7),t|61); return ((t^(t>>>14))>>>0)/4294967296; }
function rint(G,n){ return Math.floor(rnd(G)*n); }
function clone(x){ return JSON.parse(JSON.stringify(x)); }

function defaultOpts(){
  return {
    length:"real",       // real | half (mxlaps: the year's real race lengths at real lap times, round.js REAL; old saves short -> half, standard / long -> real)
    len:{},              // per race kind overrides {heat, semi, lcq, main, moto}
    war:{},              // race.js options (Version, House rows, cards per rider, Real form)
    fill:"full",         // full: the era's full program (privateers fill a short roster) | roster: smaller races, real riders only
    nonTitle:true,       // play the rounds that paid no points (1974 Coliseum, 1976 Anaheim) as exhibition rounds
    skill:"normal",      // the brains' skill (War has no decisions: it shapes their pace and talk, not the cards; brain.js)
    quali:"on",          // on | off: qualifying before every round (quali.js); no key (a season saved before) = off
    fantasy:"on",        // on | off: everybody picks the top five (fantasy.js; needs quali on); no key = off
    one:null,            // number 36: the number of the one round that is raced alone (a single race); null = the whole season
    rivals:"on",         // on | off: rivalries between two riders, made up from what happens in the races (rivals.js); no key = off
    rstyle:"on",          // on | off: number 19: how he rides tilts his racecraft a little (racecraft.js); no key (a season saved before) = off
    rough:"on",           // number 10: on | clean | off: rough riding, take-outs, gestures and the officials' rulings (rough.js); "clean" = clean fights only; no key = off
    injuries:"on",       // on | off: a rider who falls hard may miss a round or two and comes back a little slow (injury.js); no key = off
    worst:"off",          // on | off: the very worst, super rare (injury.js); needs injuries on; Off until the stopped-race picture exists
    r2:"on",             // race realism, second pass: on | off: how races end and start, the gate pick of the second moto, a noisier qualifying, the person's rider by the computer skill (racecraft.js); a season saved before has no key = off
    piles:"on",          // on | off: a fall costs the men behind it time, and now and then one of them goes down over it (pileup.js); a season saved before has no key = off
    era:"on",            // on | off: the bike of the year leaves the gate as it did then (layouts.js eraK, course.js launch); a season saved before has no key = off
    ruts:"on"            // number 20: on | off: the track remembers where every bike went (r3d-ruts.js, view only); a season saved before has no key = off (the old fixed ruts)
  };
}
function normalize(o){
  var d=defaultOpts(), k; o=o||{};
  var hasCards=!!(o.war&&typeof o.war==="object"&&o.war.cards!==undefined);   /* mxtime: no cards setting = Auto (a saved season keeps what it saved) */
  for(k in d) if(o[k]!==undefined) d[k]=o[k];
  d.length=Round.MODE_OF[d.length]||"real";
  d.len=(d.len&&typeof d.len==="object")?clone(d.len):{};
  d.war=Race.mergeOpts(d.war||{}); delete d.war.len;
  if(!hasCards||d.war.cards==null) d.war.cards="auto";   /* Auto: TIME-MODEL.md 2.3, cardsFor(series, laps): 52 for a stadium race of more than 16 laps, else 26 (startRace) */
  d.fill=d.fill==="roster"?"roster":"full";
  d.nonTitle=d.nonTitle!==false;
  d.skill=["easy","normal","hard"].indexOf(d.skill)>=0?d.skill:"normal";
  d.one=d.one!=null&&+d.one>=1?Math.floor(+d.one):null;
  d.quali=d.quali==="off"||d.quali===false?"off":"on"; d.fantasy=d.fantasy==="off"||d.fantasy===false?"off":"on"; d.rivals=d.rivals==="off"||d.rivals===false?"off":"on"; d.rstyle=d.rstyle==="off"||d.rstyle===false?"off":"on";   /* number 19: how he rides tilts the head of a rider in a NEW season (racecraft.js tilt); a season saved before has no key */
  d.rough=d.rough==="off"||d.rough===false?"off":"on";
  d.injuries=d.injuries==="off"||d.injuries===false?"off":"on";
  d.worst=d.worst==="on"||d.worst===true?"on":"off";
  d.ruts=d.ruts==="off"||d.ruts===false?"off":"on";
  d.r2=d.r2==="off"||d.r2===false?"off":"on";
  d.era=d.era==="off"||d.era===false?"off":"on"; d.piles=d.piles==="off"||d.piles===false?"off":"on";
  return d;
}

/* privateers: generated, labelled. Plain first names + common surnames (no real rider is chosen on purpose; a clash with the season's
   roster is skipped) */
var PF="Alex|Ben|Brody|Caleb|Carter|Cody|Colton|Dalton|Derek|Dylan|Evan|Garrett|Hayden|Jace|Jared|Jesse|Josh|Kade|Kyle|Landon|Logan|Luke|Mason|Nate|Owen|Parker|Reid|Ryder|Seth|Shane|Travis|Tyler|Wade|Wyatt|Zane".split("|");
var PL="Abbott|Barnes|Bennett|Brooks|Carver|Dawson|Ellis|Fowler|Grant|Hale|Hayes|Holt|Keller|Lane|Mercer|Monroe|Nolan|Parsons|Pierce|Quinn|Rhodes|Sawyer|Shaw|Sutton|Talbot|Vance|Walsh|Warren|Wells|Yates".split("|");
var MAKES=["Honda","Yamaha","Kawasaki","Suzuki","KTM","Husqvarna","GasGas"];
/* facts audit: a labelled privateer of a NEW season (G.fm) rides one of the makes that season's real riders rode (no GasGas in 1980); a season saved before has no G.fm and keeps the old list */
function makesOf(G){ var out=[],seen={"Privateer":1},k,b; for(k in G.riders){ b=G.riders[k].kind==="pro"?G.riders[k].bike:null; if(b&&!seen[b]){ seen[b]=1; out.push(b); } } return out.length?out:MAKES; }

/* ---------------- a new season ---------------- */
function newSeason(season,index,opts,humans,seed){
  if(!season||!season.rounds||!season.riders) throw new Error("No season data.");
  humans=(humans||[]).slice(0,MAXH);
  var o=normalize(opts);
  var G={v:VER,id:"mxwar",sid:season.id,series:season.series,seriesName:season.seriesName,year:season.year,cls:season.cls,name:season.name,
    fmt:season.format,status:season.status,o:o,rs:(seed==null?Math.floor(Math.random()*4294967296):seed)>>>0,
    fm:1,riders:{},roster:[],humans:[],priv:[],formats:{},cal:[],ri:0,round:null,race:null,rmap:null,rkey:null,
    results:[],pts:{},st:{},last:null,over:false,log:[],ai:{}};
  if(season.tier){ G.tier=season.tier; G.k=season.k||"s"; G.bsid=season.base||null; G.region=season.region||null; G.cc=season.cc||null; }   /* the smaller class (class.js): a season of it says so, the premier class has none of these */
  if(o.quali==="on") G.qs=G.rs;   /* (fix49: the season's own seed, the root of every qualifying time and form) */
  var used={}, i, holder={};
  /* v2 (the CEO ~18:25): every rider of the season has their OWN number. The packer gives every rider a number (the real one where a
     source has it; a free one marked ns "a" = assigned, never shown as historical, where none does); a clash left in the data keeps the
     first rider's number and gives the next a free one (plateGen). */
  season.riders.forEach(function(r,k){ if(r.num!=null&&r.ns!=="a"&&!used[r.num]){ used[r.num]=1; holder[r.num]=k; } });
  /* review fix: an ASSIGNED number (ns "a": no source gives that rider one) is not history, so a person may take it; its rider gets
     another free number below. The assigned numbers are held after the people's picks. */
  var hnum={}; humans.forEach(function(h){ var n=Math.floor(+(h&&h.num)); if(n>=0&&n<=999) hnum[n]=1; });
  season.riders.forEach(function(r,k){ if(r.num!=null&&r.ns==="a"&&!used[r.num]&&!hnum[r.num]){ used[r.num]=1; holder[r.num]=k; } });
  /* the human riders */
  var hn={};
  humans.forEach(function(h,k){
    var name=String((h&&h.name)||("Rider "+(k+1))).trim().slice(0,60)||("Rider "+(k+1)), base=name, j=2;
    while(hn[name.toLowerCase()]) name=base+" "+(j++);
    hn[name.toLowerCase()]=1;
    var num=Math.floor(+(h&&h.num)); if(!(num>=0&&num<=999)) num=null;
    var id="h"+k;
    G.riders[id]={id:id,name:name,kind:"human",seat:k,plate:num,plateGen:num==null,bike:(h&&h.bike)?String(h.bike).slice(0,20):null,country:null,pos:null};
    G.humans.push(id);
  });
  /* a person's number must be free that season (the setup refuses a taken one, with who holds it); a clash that still gets here (an old
     setting, two people typing the same number) rides a free number instead */
  humans.forEach(function(h,k){ var r=G.riders["h"+k]; if(r.plate!=null&&used[r.plate]){ r.wanted=r.plate; r.plate=null; } if(r.plate==null){ r.plate=plate(G,used); r.plateGen=true; } used[r.plate]=1; });
  /* the real riders */
  season.riders.forEach(function(r,k){
    var id="r"+k, form=r.pos!=null&&r.pos<=5?2:r.pos!=null&&r.pos<=10?1:0;
    var own=r.num!=null&&holder[r.num]===k;
    G.riders[id]={id:id,name:r.name,kind:"pro",plate:own?r.num:null,plateGen:!own||r.ns==="a",ns:own?(r.ns||"s"):"a",bike:r.bike||"Privateer",country:r.country,pos:r.pos,realPts:r.pts,realWins:r.wins,starts:r.starts,edge:form,seed:r.seed||null};
    if(r.num!=null&&!own&&r.ns!=="a") G.riders[id].realNum=r.num;
    G.roster.push(id);
  });
  G.roster.forEach(function(id){ var r=G.riders[id]; if(r.plate==null){ r.plate=plate(G,used); used[r.plate]=1; } });
  /* the calendar (and its formats) */
  var fm=index&&index.formats||{};
  function need(id){ if(!fm[id]) throw new Error("Unknown format "+id); G.formats[id]=clone(fm[id]); }
  need(season.format);
  season.rounds.forEach(function(r){
    if(!r.title&&!o.nonTitle&&r.n!==o.one) return;   /* (one race: the round the person picked stays in the calendar, also a night that paid no points) */
    if(r.format) need(r.format);
    G.cal.push({n:r.n,date:r.date,city:r.city,state:r.state,country:r.country,venue:r.venue,name:r.name,stage:r.stage||null,title:!!r.title,tc:!!r.tc,mult:r.mult||1,motos:r.motos||null,format:r.format||null,winner:r.winner||null,
      entry:(r.entry||[]).map(function(k){ return "r"+k; }),tm:r.tm?clone(r.tm):null,bn:r.bn,tv:r.tv||null,sd:r.sd||0});   /* mxtimewire: that night's researched races (round.js raceInfo) */
  });
  G.tmv=2;
  G.dx=1;   /* (2026-12-28, the owner: a season made from now on: a rider of the smaller class is not in the bigger class on a night his region races, raceday.js D.busy) */
  if(!G.cal.length) throw new Error("No rounds to race.");
  if(o.one!=null) for(var q1=0;q1<G.cal.length;q1++) if(G.cal[q1].n===o.one){ G.one=1; G.ri=q1; break; }   /* number 36: one race: the season starts at that round and is over after it */
  /* SMX: the 20 seeds start from the seed points (seed 1 = 25 ... seed 20 = 1); the human riders take the last seeds (20, 19 ...) and the
     real riders they displace race the LCQ */
  var F0=G.formats[G.fmt]; G.base={};
  if(F0.direct&&F0.seedPoints){
    var seeds=G.roster.filter(function(id){ return G.riders[id].seed; }).sort(function(a,b){ return G.riders[a].seed-G.riders[b].seed; }).slice(0,F0.direct);
    var keep=Math.max(0,F0.direct-G.humans.length);
    seeds.slice(keep).forEach(function(id){ G.riders[id].seed=null; });
    seeds=seeds.slice(0,keep).concat(G.humans.slice(0,F0.direct-keep));
    seeds.forEach(function(id,k){ G.riders[id].seed=k+1; var p=F0.seedPoints[k]|0; if(p){ G.base[id]=p; G.pts[id]=p; } });
  }
  log(G,G.year+" "+G.seriesName+" ("+G.cls+"): "+G.cal.length+" rounds, "+G.roster.length+" riders.","season");
  var J0=JN(); if(J0) try{ G.jr=J0.create(G); }catch(x){}   /* mxann4 */
  return G;
}
function plate(G,used){ for(var k=0;k<500;k++){ var n=2+rint(G,998); if(!used[n]) return n; } for(n=2;n<1000;n++) if(!used[n]) return n; return 999; }
function log(G,t,k){ G.log.push({t:t,k:k||""}); if(G.log.length>60) G.log.splice(0,G.log.length-60); }
function rider(G,id){ return G.riders[id]; }
var NOST={races:0,finals:0,wins:0,hs:0,hsAll:0,pod:0,best:0,rounds:0,pl:{}};
function stRead(G,id){ return G.st[id]||NOST; }   // read-only: a standings read never changes G
function stOf(G,id){ return G.st[id]||(G.st[id]={races:0,finals:0,wins:0,hs:0,hsAll:0,pod:0,best:0,rounds:0,pl:{}}); }
function privateer(G){
  var taken={}, id, k;
  for(id in G.riders) taken[G.riders[id].name.toLowerCase()]=1;
  for(k=0;k<400;k++){ var nm=PF[rint(G,PF.length)]+" "+PL[rint(G,PL.length)]; if(!taken[nm.toLowerCase()]) break; }
  if(taken[nm.toLowerCase()]) nm="Privateer "+(G.priv.length+1);
  var used={}; for(id in G.riders) used[G.riders[id].plate]=1;
  id="p"+G.priv.length;
  G.riders[id]={id:id,name:nm,kind:"privateer",plate:plate(G,used),plateGen:true,bike:(G.fm?makesOf(G):MAKES)[rint(G,(G.fm?makesOf(G):MAKES).length)],country:null,pos:null};
  G.priv.push(id); return id;
}

/* ---------------- a round ---------------- */
function calFormat(G,cal){ return Round.formatFor({formats:G.formats},G.fmt,cal); }
function startRound(G){
  var cal=G.cal[G.ri], F=calFormat(G,cal), full=Round.fieldSize(F), H=G.humans.length;
  /* candidates: this round's real riders, then the roster (most starts, then the real final position), then privateers */
  var seen={}, cand=[];
  cal.entry.forEach(function(id){ if(!seen[id]){ seen[id]=1; cand.push(id); } });
  var HR=RH(); if(HR&&G.ro) cand=cand.filter(function(id){ return !HR.away(G,id)||G.riders[id].kind==="human"; });   /* number 10: a rider who is suspended does not start (a person's rider is never ruled on here) */
  var rest=G.roster.filter(function(id){ return !seen[id]&&!(HR&&G.ro&&HR.away(G,id)); });
  rest.sort(function(a,b){ var A=G.riders[a], B=G.riders[b]; return (B.starts|0)-(A.starts|0)||posKey(A)-posKey(B)||G.roster.indexOf(a)-G.roster.indexOf(b); });
  cand=cand.concat(rest);
  var DY=MX.Day&&MX.Day.cur; if(G.dx&&DY&&DY.busy) try{ var bz=DY.busy(G,G.ri); if(bz) cand=cand.filter(function(id){ return !bz[id]; }); }catch(x){}   /* (both classes on one night: one man rides one of them, raceday.js D.busy) */
  var IJ1=IJ(); if(IJ1&&IJ1.on(G)){ cand=IJ1.keep(G,cand); try{ var nr=IJ1.round(G); if(nr) IJ1.news(G,nr).forEach(function(t){ log(G,t,"inj"); }); }catch(x){} }   /* number 9: the hurt ones are not on the gate (the next ones of the list take their places) */
  var field=full;
  if(G.o.fill==="roster") field=Math.max(Math.min(full,cand.length+H),Math.min(full,Math.max(2,H+2)));
  field=Math.max(field,2);
  var entry, pk=0;
  if(F.direct){
    /* SMX: the seeds first (seed order: they ride straight into the motos), then the LCQ riders */
    var sd=G.humans.concat(IJ1&&IJ1.on(G)?IJ1.keep(G,G.roster):G.roster).filter(function(id){ return G.riders[id].seed&&!(HR&&G.ro&&HR.away(G,id)&&G.riders[id].kind!=="human"); }).sort(function(a,b){ return G.riders[a].seed-G.riders[b].seed; });
    entry=sd.concat(cand.filter(function(id){ return !G.riders[id].seed; }).slice(0,Math.max(0,field-sd.length)));
    while(entry.length<field){ entry.push(G.priv[pk]||privateer(G)); pk++; }
  } else {
    var nReal=Math.max(0,field-H); entry=G.humans.concat(cand.slice(0,nReal));
    while(entry.length<field){ entry.push(G.priv[pk]||privateer(G)); pk++; }
    /* the seed order: championship points, then the real final position (a human seeds as 20th), then the list order */
    var idx={}; entry.forEach(function(id,k){ idx[id]=k; });
    entry.sort(function(a,b){ return (G.pts[b]||0)-(G.pts[a]||0)||seedPos(G,a)-seedPos(G,b)||idx[a]-idx[b]; });
  }
  /* fix49: this round's qualifying; the riders stay the ones above, but they go to their heats and to the gate in qualifying order (SMX: the seeds keep their seed order) */
  var Q0=QL(), q0=null; if(Q0&&Q0.on(G)) try{ q0=Q0.build(G,entry,F); }catch(x){ q0=null; }
  if(q0&&!F.direct){ var qp={}; q0.rows.forEach(function(r){ qp[r.id]=r.place; }); entry.sort(function(a,b){ return qp[a]-qp[b]; }); }
  var team={}; entry.forEach(function(id){ team[id]=G.riders[id].bike||"Privateer"; });
  G.round=Round.newRound(F,G.ri,entry,G.o,team,{series:G.series,year:G.year,cal:cal});
  G.round.rl=1;   /* (audit: a round made now rides its REAL lap times, beat.js paceOf; a round saved before has no rl and keeps its quicker laps) */
  log(G,"Round "+(G.ri+1)+": "+(cal.city||cal.venue)+(cal.title?"":" (no points)")+".","round");
  return G.round;
}
function posKey(r){ return r.pos!=null?r.pos:500; }
/* REAL RIDERS' STRENGTH (brief 65/77, BG_audit/games/mxwar/fix18): a real rider's rating (0..1) from how his real year went: his final championship place (4/(3+pos):
   1 for the champion, 0.8 for 2nd, 0.5 for 5th, 0.31 for 10th, 0.17 for 20th), his points per start against the year's best (with a prior of 2 starts of no points,
   so a rider who started 3 rounds is not rated like a full season) and his wins per start (x2, at most 1; the same prior). 45 / 35 / 20 per cent. A generated
   privateer is 0. The people (and the seats they fill) all ride at one rating: that of a good top-10 rider of THAT year (the average of the year's 2nd to 5th): anybody's race,
   never the champion's level, never the back of the field. + - * / only (every device the same bits); read from the riders' own data, so a season saved before needs nothing new. */
var RT={hLo:2,hHi:5,hK:1,sk:{easy:[1,1],hard:[6,10]}};
function ratingOf(G,id){
  var r=G.riders[id]; if(!r) return 0;
  if(r.kind==="human"){   /* a person: the average rating of that year's real riders who finished RT.hLo..RT.hHi (2nd to 5th) in the championship, x RT.hK */
    var lo=RT.hLo, hi=RT.hHi, sk=G.o&&G.o.r2==="on"&&RT.sk[G.o.skill]; if(sk){ lo=sk[0]; hi=sk[1]; }   /* (race realism, second pass: the computer skill sets how good a person's rider is among the real ones: Easy a front runner, Hard a mid-pack man) */
    var sum=0, c=0; G.roster.forEach(function(x){ var R=G.riders[x]; if(R.kind==="pro"&&R.pos!=null&&R.pos>=lo&&R.pos<=hi){ sum+=proRating(G,R); c++; } });
    var h=c?RT.hK*sum/c:0.5; return Math.round((h>1?1:h)*1000)/1000; }
  if(r.kind!=="pro") return 0;
  return proRating(G,r);
}
function proRating(G,r){
  var best=0; G.roster.forEach(function(x){ var R=G.riders[x], v=(+R.realPts||0)/((R.starts|0)+2); if(v>best) best=v; });
  var pos=r.pos!=null&&r.pos>0?4/(3+r.pos):0, pps=best>0?((+r.realPts||0)/((r.starts|0)+2))/best:0, w=2*(r.realWins|0)/((r.starts|0)+2);
  var rt=0.45*pos+0.35*pps+0.20*(w>1?1:w);
  return Math.round((rt>1?1:rt<0?0:rt)*1000)/1000;
}
function seedPos(G,id){ var r=G.riders[id]; return r.kind==="human"?20:r.kind==="privateer"?600:posKey(r); }

/* what comes next: {t:"race", ...} | {t:"over"} */
function next(G){
  if(G.over) return {t:"over"};
  var cal=G.cal[G.ri], RG=G.round, r, ent;
  if(G.race){ var lr=RG&&RG.races.filter(function(x){ return x.key===G.rkey; })[0];
    return {t:"race",live:true,ri:G.ri,round:cal,key:G.rkey,label:raceLabel(G),kind:G.race.kind,i:lr?lr.i:0,len:G.race.o.len,lapS:lapOf(G),fl:G.race.fl||0,src:(lr&&lr.src)||"rule",lsrc:(lr&&lr.lsrc)||"venue",b:(lr&&lr.b)||0,bs:(lr&&lr.bs)||"",px:(lr&&lr.px)||0,real:lr?Round.realRace(cal,RG.F,lr.kind,lr.i):null,n:G.race.n,humanIn:G.rmap.some(isHuman.bind(null,G))}; }
  if(!RG){ var F=calFormat(G,cal), lapS=Round.nightLap(cal)||Round.lapTime(G.series,G.year,cal); r=F.qual.length?{label:F.qual[0].label+(F.qual[0].races>1?" 1":""),kind:F.qual[0].kind}:{label:F.finals.races>1?F.finals.label+" 1":F.finals.label,kind:F.finals.kind};
    var inf=Round.raceInfo(F,r.kind,0,G.o,lapS,G.year,cal);
    return {t:"race",live:false,ri:G.ri,round:cal,key:null,label:r.label,kind:r.kind,i:0,len:inf.len,lapS:inf.lap,fl:inf.fl,src:inf.src,lsrc:inf.lsrc,b:inf.base||0,bs:inf.bsrc||"",px:inf.px||0,real:inf.R,n:null,humanIn:G.humans.length>0,newRound:true}; }
  r=Round.current(RG); ent=Round.entrants(RG)||[];
  return {t:"race",live:false,ri:G.ri,round:cal,key:r.key,label:r.label,kind:r.kind,i:r.i,len:r.len,lapS:r.lap>0?r.lap:lapOf(G),fl:r.fl||0,src:r.src||"rule",lsrc:r.lsrc||"venue",b:r.b||0,bs:r.bs||"",px:r.px||0,real:Round.realRace(cal,RG.F,r.kind,r.i),n:ent.length,humanIn:ent.some(isHuman.bind(null,G))};
}
/* mxtimewire: every race of a round, the game's length and lap next to that night's research: [{label, kind, len, lap, fl, src, lsrc, real}]
   (the round under way: its races as built; a round not started yet: as it will be built) */
function roundRaces(G,ri){
  var cal=G.cal[ri==null?G.ri:ri]; if(!cal) return [];
  var RG=G.round&&G.round.ri===(ri==null?G.ri:ri)?G.round:null, F=RG?RG.F:calFormat(G,cal), out=[];
  if(RG) RG.races.forEach(function(r){ var live=G.race&&G.rkey===r.key;
    out.push({key:r.key,label:r.label,kind:r.kind,len:live?G.race.o.len:r.len,lap:live&&G.race.lapS>0?G.race.lapS:(r.lap>0?r.lap:RG.lapS),fl:live?(G.race.fl||0):(r.fl||0),src:r.src||"rule",lsrc:r.lsrc||"venue",b:r.b||0,bs:r.bs||"",px:r.px||0,real:Round.realRace(cal,F,r.kind,r.i),done:!!r.res,live:!!live,rule:Round.realSpec(F,r.kind,r.i,G.year)}); });
  else {
    var lapS=Round.nightLap(cal)||Round.lapTime(G.series,G.year,cal);
    function add(label,kind,i){ var inf=Round.raceInfo(F,kind,i,G.o,lapS,G.year,cal); out.push({key:null,label:label,kind:kind,len:inf.len,lap:inf.lap,fl:inf.fl,src:inf.src,lsrc:inf.lsrc,b:inf.base||0,bs:inf.bsrc||"",px:inf.px||0,real:inf.R,done:false,live:false,rule:inf.rule}); }
    F.qual.forEach(function(st){ for(var i=0;i<st.races;i++) add(st.label+(st.races>1?" "+(i+1):""),st.kind,i); });
    var f=F.finals; for(var i=0;i<f.races;i++) add(f.races===1&&f.kind!=="moto"?f.label:(F.isTC?"Main "+(i+1):f.label+" "+(i+1)),f.kind,i);
  }
  return out;
}
/* the first lap of the race on now (s; 0 = none researched: the track's own start) */
function firstLapOf(G){ return G&&G.race&&G.race.fl>0?G.race.fl:0; }
/* mxtimewire: a save made before the per-round timing: its calendar gets each round's research from the season file (matched by round
   number and date), and the round under way its races still to run recounted (round.js upgrade, lv 3); returns the rounds attached */
function attachTiming(G,season){
  if(!G||!season||!season.rounds) return 0;
  var n=0;
  /* mxtimewire review: tmv 2 = the timing with the red-flag / shortened / stoppage flags (ts, ev, us, rf): a tmv 1 save takes every
     round's timing again from the season file (data only: the races already run keep their results) and the round under way recounts
     its races to come (lv 3 -> 4), then the race under way is counted again at that research (realLive, lv 5) */
  var fresh=!(G.tmv>=2);
  G.cal.forEach(function(c){ if(c.tm!==undefined&&!fresh) return; var r=season.rounds.filter(function(x){ return x.n===c.n&&x.date===c.date; })[0];
    if(r) c.tm=r.tm?clone(r.tm):null; else if(c.tm===undefined) c.tm=null; if(c.tm) n++; });
  G.tmv=2;
  if(fresh&&G.round&&G.round.lv>3) G.round.lv=3;
  upgrade(G);
  return n;
}
/* the lap time of the round on now (seconds; mxlaps): the race's, the round's, else the track's */
/* audit: does the round under way (or the next one, a new round) ride real lap times? a round saved before has no rl */
function rlOf(G){ return G&&G.round&&!G.round.done?(G.round.rl?1:0):1; }
function lapOf(G){ if(G.race&&G.race.lapS>0) return G.race.lapS; var cr=G.round&&!G.round.done?Round.current(G.round):null; if(cr&&cr.lap>0) return cr.lap; if(G.round&&G.round.lapS>0) return G.round.lapS; var c=G.cal[Math.min(G.ri,G.cal.length-1)]; return Round.lapTime(G.series,G.year,c); }
/* an old save (before real lengths): the options' length mapped (short -> half, standard / long -> real), the round gets its lap time and
   its races still to run their real lengths; a race under way keeps its laps run and ends at its real length (never before the lap on now).
   A save from the first real-length build (round lv < 2: timed races one lap short): the races still to run are counted again.
   mxsave (lv 5): the race under way of any older round is then moved to its real length (realLive below). */
function upgrade(G){
  if(!G||!G.o) return G;
  var was=G.race&&G.race.o?G.race.o.len:0;   /* mxsave: the length the race under way had in the save */
  G.o.length=Round.MODE_OF[G.o.length]||"real";
  if(G.round&&!(G.round.lapS>0&&G.round.lv>=2)){
    var battles=!(G.round.lapS>0), live=G.race&&!G.race.over?Round.current(G.round):null;
    Round.upgrade(G.round,G.o,{series:G.series,year:G.year,cal:G.cal[G.ri],live:live?live.key:null});
    if(live&&G.race){ G.race.o.len=battles?Math.max(G.race.battle+1,live.len):G.race.o.len; live.len=G.race.o.len; }
  }
  if(G.race&&!(G.race.lapS>0)&&G.round) G.race.lapS=G.round.lapS;
  /* mxtimewire: the races still to run get that night's real laps and lap times (the race under way keeps its own) */
  if(G.round&&G.round.lv<4) Round.upgrade(G.round,G.o,{series:G.series,year:G.year,cal:G.cal[G.ri],live:G.race&&!G.race.over?G.rkey:null});
  if(G.round&&G.round.lv<5) realLive(G,was);
  adoptTime(G);   /* mxtime */
  var J3=JN(); if(J3) try{ J3.upgrade(G); }catch(x){}   /* mxann4: a save without a journal gets one from G.results */
  return G;
}
/* mxsave (the CEO, 2026-10-17 ~05:15, a phone shot of an old save's "Lap 6 of 100": "This track is unacceptable"; the owner's ruling: "any
   race still under way is moved to that round's REAL length (keep the laps already done; if more than the real length are done, the
   checkered flag falls at the next line crossing), and say so once"): a round saved before lv 5 gets the race under way counted exactly as
   the races still to come are (Round.raceInfo at the night's research and the Real / Half option): its laps, its lap time and its first
   lap. Everything else stays as saved (cards, places, the pot, a war in progress, crashes, DNFs, the yellow flag). Laps run >= that length:
   the race ends at the next line crossing (the lap on now; never 0 laps left). Runs once (lv 5); a save from before the per-round timing
   is counted again when attachTiming brings the research (lv 3 -> 5). G.lenNote = {key, was, len, real, done, half} when the length
   changed: the page says so once and clears it. */
function realLive(G,was){
  var RG=G.round, R=G.race, x=R&&!R.over?RG.races.filter(function(r){ return r.key===G.rkey; })[0]:null;
  if(x&&!x.res){
    var inf=Round.raceInfo(RG.F,x.kind,x.i,G.o,RG.lapS,RG.year,G.cal[G.ri]), done=R.battle|0, len=Math.max(inf.len,done+1);
    x.len=len; x.lap=inf.lap; x.fl=inf.fl; x.src=inf.src; x.lsrc=inf.lsrc;
    if(inf.base>0){ x.b=inf.base; x.bs=inf.bsrc; } else { delete x.b; delete x.bs; } if(inf.px>0) x.px=inf.px; else delete x.px;
    R.o.len=len; R.lapS=inf.lap; R.fl=inf.fl>0?inf.fl:0;
    var from=G.lenNote&&G.lenNote.key===G.rkey?G.lenNote.was:was;
    if(from!==len) G.lenNote={key:G.rkey,was:from,len:len,real:inf.len,done:done,half:G.o.length==="half"};
    else if(G.lenNote&&G.lenNote.key===G.rkey) delete G.lenNote;
  }
  RG.lv=5;
}
function isHuman(G,id){ return G.riders[id]&&G.riders[id].kind==="human"; }
function raceLabel(G){ var RG=G.round; if(!RG) return ""; var r=RG.races.filter(function(x){ return x.key===G.rkey; })[0]; return r?r.label:""; }

/* ---------------- a race ---------------- */
/* brief 91: "Fast gate start" in a season started before the row existed (no key in its rules): its NEXT races have the new start, as a new season's do (a season with the row Off holds "off" and stays Off; a race that is
   already built, on the gate or under way, keeps the start it was made with) */
function gateStart(o){ if(o&&o.war&&o.war.fg==null) o.war.fg="on"; return o; }
function startRace(G){
  try{ var RVp=MX.RiderVoices; if(RVp&&RVp.load&&typeof setTimeout==="function") setTimeout(function(){ try{ RVp.load(); }catch(x){} },4000); }catch(x){}   /* voices28: the home regions and the regional answers are fetched while the race runs, not at its finish line */
  if(G.over) return [];
  if(G.race) return [];
  if(!G.round) startRound(G);
  var RG=G.round, r=Round.current(RG), ent=Round.entrants(RG);
  if(G.o.r2==="on"&&MX.Craft&&MX.Craft.gateOrder) try{ ent=MX.Craft.gateOrder(G,RG,r,ent)||ent; }catch(x){}   /* (race realism, second pass: the gate pick of a second moto is the first moto's finish, racecraft.js) */
  gateStart(G.o);
  var o=clone(G.o.war); o.len=r.len;   /* (len: the round's laps, the season screen's estimate; a timed race finds its own laps on the clock) */
  if(o.cards==null) o.cards="auto";    /* mxbeat: every race is a beat race: 52 cards per rider whatever the House row says (race.js deals them; the row's value is kept as o.house) */
  var list=ent.map(function(id){ var R=G.riders[id]; return {id:id,name:R.name,human:R.kind==="human",edge:R.edge|0,rt:ratingOf(G,id)}; }), tin=timeInfo(G,RG,r);
  var Q1=QL(); if(Q1&&Q1.on(G)){ list.forEach(function(e){ var fm=Q1.form(G,e.id); if(fm!=null) e.form=fm; }); if(list.every(function(e){ return e.form!=null; })) tin.form=list.map(function(e){ return e.form; }); }   /* fix49: the form the qualifying times showed (beat.js fewInit) */
  var F1=FN(); if(RG.cur===0&&F1&&F1.on(G)) try{ F1.lock(G); }catch(x){}   /* fix49: the first gate of the round: the fantasy sheets are closed */
  var V1=RV(); if(V1&&V1.on(G)) try{ tin.rv=V1.seats(G,ent)||[]; }catch(x){ tin.rv=[]; }   /* brief 95 B: the rivals on this gate (beat.js fewRide) */
  if(MX.Craft) try{ tin.rc=MX.Craft.info(G,ent,list.map(function(e){ return e.rt; }),tin); }catch(x){}   /* number 39: every rider's head and his day (racecraft.js) */
  var H1=RH(); if(H1&&H1.on(G)) try{ tin.ro=H1.info(G,ent,tin); }catch(x){ tin.ro=null; }   /* number 10: the rival pairs on this gate, their tempers and what is on the line (rough.js; tm.ro) */
  var IJ2=IJ(); if(IJ2&&IJ2.on(G)){ tin.dmg=1; if(tin.rc) try{ IJ2.rust(G,ent,tin.rc); }catch(x){} }   /* number 9: the ones who are back from an injury are a little slow for three rounds */
  if(MX.Pile&&MX.Pile.on(G,list.length)) tin.pv=1;   /* 2026-12-27: a fall costs the men behind it time (pileup.js, tm.pv) */
  G.race=Race.newRace(o,list,Math.floor(rnd(G)*4294967296),tin);
  G.race.kind=r.kind; G.race.lapS=r.lap>0?r.lap:(RG.lapS||lapOf(G)); G.race.fl=r.fl>0?r.fl:0; G.rmap=ent.slice(); G.rkey=r.key;
  var cal=G.cal[G.ri], R=Round.realRace(cal,RG.F,r.kind,r.i);
  log(G,(cal.city||cal.venue)+" "+r.label+": "+ent.length+" riders, "+r.len+" laps (a lap "+(Math.round(G.race.lapS*10)/10)+" s"+((r.src==="real"||r.src==="time")&&R&&R.w&&R.t?"; in real life won in "+R.t.replace(/\.\d+$/,"")+" by "+R.w+(r.src==="time"?", the laps worked out from that time":""):r.src==="rule"?"; no research for this race: the era's rule":"")+").","race");
  return [{e:"race",ri:G.ri,key:r.key,label:r.label,kind:r.kind,n:ent.length,len:r.len,riders:ent.slice()}];
}
/* mxtime: what the time model needs to know about a race of this season (TIME-MODEL.md section 1): the series and year of the season file, the
   race's kind, its laps (r.len; the model itself uses the engine's flag G.o.len), its typical lap (the winner's median lap), its real first lap
   (0 = none) and the night's researched best lap (0 = none) */
function timeInfo(G,RG,r){
  var R=null; try{ R=Round.realRace(G.cal[G.ri],RG.F,r.kind,r.i); }catch(e){ R=null; }
  var info={series:G.series,year:G.year,kind:r.kind,L:r.len,p:r.lap>0?r.lap:(RG.lapS||lapOf(G)),fl:r.fl>0?r.fl:0,b:R&&R.b>0?R.b:0,beat:true,rl:RG.rl?1:0,pace:RG.rl?1:0,fmt:raceFmt(G,RG,r,R),keepLen:!!(G.o.len&&+G.o.len[r.kind]>=1)};   /* (keepLen: a lap count the player or a test chose is never scaled to the quicker laps, beat.js PACE_SX) */
  try{ firstLap(G,info); }catch(e){}   /* (fix19: the first lap on this round's course; nothing when the course scripts are not loaded) */
  if(info.hz&&RG.races&&RG.races.length){ var b0=0, tot=0, me=0; RG.races.forEach(function(x){ var l=Math.max(0,+x.len||0); tot+=l; if(x===r){ me=l; b0=tot-l; } }); if(tot>0) info.wr=[Math.round(b0/tot*1000)/1000,Math.round((b0+me)/tot*1000)/1000]; }   /* (brief 98: how worn the track is when this race starts and ends: the share of the round's laps, as the 3D dirt counts it (race3d.js nightOf): the ruts get deeper) */
  return info;
}
/* THE FIRST LAP AT THE LAP'S OWN PACE (fix19, the CEO 2026-12-22: "with the older tracks they start off slowly ... the riders and physics should be real pace"; BG_audit/games/mxwar/fix19).
   The model rides lap 1 in two parts: the funnel from the gate to turn 1 (the share t1 of the first lap, beat.js) and then the rest of the lap at one speed. Both used to be
   fixed shares of the first lap's time (t1 = 0.12, a first lap = the researched one or the typical lap), whatever this round's course is like: on a short start straight
   (Redbud, Southwick: turn 1 at 75-100 m) the field crawled for 15-20 s at a fifth of its pace; on the templates' 711 m outdoor start path it left like a rocket (177 km/h
   in 3 s); and a researched first lap that does not fit the layout's road made lap 1 up to 4x quicker than lap 2. Now the first lap's road time and the standing start's
   own time to turn 1 come from the course the 3D view builds for this round (Layouts.startInfo: the same pick and fit), at the later laps' pace: t1 = the funnel's share
   (so the gate -> turn 1 is the standing start's natural time) and fl = the road of lap 1 at the lap's pace; the researched first lap is kept when it is within a tenth of
   that pace (the lap 1 after turn 1 then rides within 10% of lap 2). Pure and deterministic from the round's numbers (the TV, a solo page and a replay agree); a page without
   the course scripts keeps the old shares. */
var FL_BAND=0.05;   /* lap 1 after turn 1 may ride this much quicker / slower than lap 2 and still keep the researched first lap */
function firstLap(G,info){
  var Ly=MX.Layouts, B=MX.Beat; if(!Ly||!Ly.startInfo||!B||!B.paceOf||!(info.p>0)||!G.cal||!G.cal.length) return;
  var c=G.cal[Math.min(G.ri,G.cal.length-1)], pace=B.paceOf(G.series,info.rl), p=info.p*pace;   /* (the fast hands' pace: the model's lap is p x pace, the lap the 3D view fits its course to) */
  var si=Ly.startInfo(G.series,G.year,c.n||(G.ri+1),c,p,info.rl,G.o&&G.o.era==="on"); if(!si) return;
  var rate2=si.Tlap/p, flG=si.T1/rate2, tau=si.th/si.T1;   /* flG: lap 1's road at the later laps' pace (model seconds); tau: the standing start's share of it */
  var lo=flG*(tau+(1-tau)/(1+FL_BAND)), hi=flG*(tau+(1-tau)/(1-FL_BAND));   /* the first laps whose ride after turn 1 is within the band of lap 2 */
  var fl=info.fl>0?info.fl*pace:flG; fl=Math.max(lo,Math.min(hi,fl));
  info.fl=Math.round(fl/pace*1000)/1000; info.t1=Math.round(si.th/rate2/fl*10000)/10000; if(si.lc) info.lc=si.lc;   /* (lc, brief 91: the launch off the gate; only a race with "Fast gate start" on uses it, beat.js) */
  var CZ=MX.Causes||(typeof require==="function"?require("./causes.js"):null); if(CZ&&si.C) try{ var hz=CZ.places(si.C,info.t1); if(hz) info.hz=hz; }catch(e){}
  if(MX.Craft&&MX.Craft.turnsU&&si.C) try{ var tn=MX.Craft.turnsU(si.C); if(tn.length) info.tn=tn; }catch(e){}   /* (number 16: the turns of this course as the model counts them (racecraft.js): the choice of the line counts in a race made with them) */   /* (brief 98: every fall has a reason: the places of this course where one can happen, on the course the 3D view builds) */
}
/* mxbeat: the race's real format (ACTION-PLAN-v3.md 2.4): "M min + K laps" = a timed race (the clock runs M minutes, x 0.5 at Half length, then the
   leader's next crossing starts the last K laps), else a lap count (null). The race's own researched rule ("20 min + 1 lap" in the night's lap chart)
   first; a researched race without a timed rule rides its real laps; a race with no research takes the era's rule (round.js realSpec). A per-kind
   lap override (tests, Party) is a lap count. */
function raceFmt(G,RG,r,R){
  if(G.o.len&&+G.o.len[r.kind]>=1) return null;
  var half=G.o.length==="half"?0.5:1;
  var mm=R&&R.u?/^(\d+(?:\.\d+)?)\s*min\s*\+\s*(\d+)\s*lap/i.exec(String(R.u)):null;
  if(mm) return {min:+mm[1]*half,plus:+mm[2]};
  if(R&&(R.l>0||R.u)) return null;
  var rule=null; try{ rule=Round.realSpec(RG.F,r.kind,r.i,G.year); }catch(e){ rule=null; }
  return rule&&rule.min>0?{min:rule.min*half,plus:rule.plus|0}:null;
}
/* mxtime: a race under way that has no G.tm (a save made before the time model) takes one from the lap it is on: the field at the line in the order of
   cards held, 0.6 s apart, every earlier lap exactly the typical lap (MXWar.Time.adopt); returns true when it did. An old season save needs nothing else. */
function adoptTime(G){
  var R=G&&G.race, T1=TM(); if(!R||R.over||!G.round||!T1) return false;
  if(R.tm&&R.tm.v===4) return false;   /* (a beat race already) */
  var RG=G.round, r=RG.races.filter(function(x){ return x.key===G.rkey; })[0]; if(!r) return false;
  var info=timeInfo(G,RG,r); if(R.o.len>=1) info.L=R.o.len;
  var B4=MX.Beat||(typeof require==="function"?require("./beat.js"):null);
  /* mxbeat: a race saved before the beats. At the gate (nothing turned yet): the race is built again as a beat race (52 cards each, its own seed from
     the saved one); under way: the per-lap model carries it to the last lap decided and the beats ride the rest (MXWar.Beat.adopt4: its saved lap count,
     its own deck). A race with no time model at all takes one first (MXWar.Time.adopt). */
  if(R.phase==="gate"&&!(R.battle>0)&&B4){
    var o=clone(G.o.war); o.len=r.len; if(o.cards==null) o.cards="auto";
    var list=(G.rmap||[]).map(function(id){ var Rd=G.riders[id]; return {id:id,name:Rd.name,human:Rd.kind==="human",edge:Rd.edge|0,rt:ratingOf(G,id)}; });
    if(list.length!==R.n) return false;
    var NR=Race.newRace(o,list,R.rs>>>0,info); NR.kind=R.kind; NR.lapS=R.lapS; NR.fl=R.fl; G.race=NR; return true;
  }
  var i3=clone(info); delete i3.beat; delete i3.fmt;
  if(R.phase==="war"&&R.battle+1>=R.o.len){ if(!R.tm) T1.adopt(R,i3); return true; }   /* (the last lap's war: the per-lap engine finishes it, and the race, as it was saved; a save from before the time model takes one first, as before the beats) */
  if(!R.tm) T1.adopt(R,i3);
  if(B4&&R.tm&&R.tm.v===3&&!R.over) B4.adopt4(R,info);
  return true;
}
/* mxbeat: a race run to the flag in short slices (a 40-rider moto is about 1 s of work on a Fire TV Stick): the page and the TV stay live between the
   slices (Skip to the finish, Sim). Resolves with the same events simRace returns. */
function simRaceAsync(G,slice){
  return new Promise(function(res){
    var ev=[]; if(!G||G.over){ res(ev); return; }
    if(!G.race) ev=ev.concat(startRace(G));
    var R=G.race, ms=slice>0?slice:24;
    (function tick(){ var t0=Date.now(); while(!R.over&&Date.now()-t0<ms) Race.step(R); if(!R.over){ setTimeout(tick,0); return; } if(G.race===R) ev=ev.concat(endRace(G)); res(ev); })();
  });
}
function fail(msg){ return {ok:false,msg:msg,ev:[]}; }
function apply(G,m){
  if(!G||G.over) return fail("The season is over.");
  if(!G.race) return fail("No race is running.");
  var res=Race.apply(G.race,m);
  if(res.ok&&G.race.over) res.ev=res.ev.concat(endRace(G));
  return res;
}
function step(G,opt){
  if(!G||G.over) return [];
  if(!G.race) return startRace(G);
  var ev=Race.step(G.race,opt);   /* (mxbeat: opt = {clock: [seats whose shot clock ran out]}, the record only) */
  if(G.race.over) ev=ev.concat(endRace(G));
  return ev;
}
/* run the current (or next) race to the flag at once (a race the page skips, sims, tests) */
function simRace(G){
  var ev=[]; if(!G||G.over) return ev;
  if(!G.race) ev=ev.concat(startRace(G));
  Race.run(G.race);
  return ev.concat(endRace(G));
}
/* mxtime: a race's classification in time, kept in G.last and in the raceDone event for the results (also for a race that was skipped): [id, laps, ms, dnf] per rider, the fastest lap */
function timeSummary(R){
  var T1=TM(); if(!R||!R.tm||!T1) return null;
  try{ var tm=R.tm, rows=T1.standings(R);
    var ro=tm.ro&&tm.ro.rl&&tm.ro.rl.length?tm.ro:null, rr=rows.map(function(r){ return [R.r[r.s].id,r.laps,r.t,r.dnf?1:0]; });
    if(ro&&R.res){ ro.rl.forEach(function(q){ if(q.t==="time"&&q.sec) rr.forEach(function(x){ if(x[0]===q.id&&!x[3]) x[2]+=q.sec*1000; }); }); var ix={}; R.res.forEach(function(id,i){ ix[id]=i; }); rr.sort(function(a,b){ return ix[a[0]]-ix[b[0]]; }); }   /* (number 10: the rulings are in the table too: the penalty seconds, the ruled order) */
    return {L:tm.L,p:tm.p,flag:tm.flag,rows:rr,best:tm.best?{id:R.r[tm.best.s].id,k:tm.best.k,t:tm.best.t}:null}; }catch(x){ return null; }
}
function endRace(G){
  var R=G.race, RG=G.round, r=Round.current(RG), ev=[];
  var order=R.res.slice(), hs=R.hs>=0?R.r[R.hs].id:null, fin=r.st<0;
  /* crashes (CRASH-CONTRACT.md): who went down (remounts and outs) and who did not finish; a save from before crashes has none */
  var dnf={}, cr={}, bt=!!(R.tm&&R.tm.v===4);
  R.r.forEach(function(p){ if(p.dnf) dnf[p.id]={lap:p.dnf.lap,why:p.dnf.why}; if(p.crashes) cr[p.id]=p.crashes; });
  if(bt){ /* mxbeat: the model's record (its laps, not the beats; a crash voided after his line never happened) */
    dnf={}; cr={}; R.tm.r.forEach(function(Rm,s){ var id=R.r[s].id; if(Rm.dnf) dnf[id]={lap:Rm.dnf.lap,why:Rm.dnf.why}; var c=Rm.cr+(Rm.dnf&&Rm.dnf.why==="crash"?1:0); if(c) cr[id]=c; }); }
  var ej=null; if(R.tm&&R.tm.ro&&R.tm.ro.rl) R.tm.ro.rl.forEach(function(q){ if(q.t==="eject"){ (ej=ej||[]).push(q.id); } });   /* number 10: the officials threw him out for the night */
  var F2=FT(), fr=null; if(F2&&F2.on(G)) try{ fr=F2.record(G,R,r); if(fr&&fr.rule&&fr.rule.ej&&fr.rule.ej.length) ej=(ej||[]).concat(fr.rule.ej); }catch(x){ fr=null; }   /* number 11: a fight after the race (fights.js: decided from the race alone; the officials' ruling may throw a man out for the night) */
  var tr=Round.record(RG,order,hs,R.why,dnf,ej);
  order.forEach(function(id,p){ var s=stOf(G,id); s.races++; if(fin){ s.finals++; } if(cr[id]) s.crashes=(s.crashes|0)+cr[id]; if(dnf[id]&&dnf[id].why==="crash") s.dnfs=(s.dnfs|0)+1; });
  if(hs!=null){ var sh=stOf(G,hs); sh.hsAll++; if(fin) sh.hs++; }
  G.last={ri:G.ri,key:r.key,label:r.label,kind:r.kind,order:order,hs:hs,why:R.why,battles:bt?R.tm.L:R.battle,len:R.o.len,wars:R.wars,toMain:tr.toMain,toNext:tr.toNext,out:tr.out,dnf:dnf,crashes:cr,tm:timeSummary(R)};
  if(bt){ G.last.beats=R.battle; G.last.pile=(R.pile||[]).map(function(s){ return R.r[s].id; }); var fl={}; R.r.forEach(function(p){ if(p.human) fl[p.id]={own:p.own|0,auto:p.auto|0,aon:p.aon!=null?p.aon:null}; }); G.last.flips=fl; }   /* (the results: "You flipped 64 of 71 cards yourself") */
  /* brief-47 (the CEO: "the highest card wins"): a race ranked by cards (race.js o.rank) keeps every rider's cards at the flag for the results lines; an older race has none */
  if(R.o&&R.o.rank==="cards"){ var cd={}; R.r.forEach(function(p){ cd[p.id]=p.out?0:p.pk.length; }); G.last.rank="cards"; G.last.cards=cd; }
  var cal=G.cal[G.ri];
  log(G,(cal.city||cal.venue)+" "+r.label+": "+G.riders[order[0]].name+" wins"+(hs!=null?" (holeshot "+G.riders[hs].name+")":"")+".","race");
  ev.push({e:"raceDone",ri:G.ri,key:r.key,label:r.label,kind:r.kind,order:order,hs:hs,why:R.why,toMain:tr.toMain,toNext:tr.toNext,out:tr.out,walkover:tr.walkover||null,dnf:dnf,crashes:cr,tm:G.last.tm,rank:G.last.rank||null,cards:G.last.cards||null,rough:R.tm&&R.tm.ro&&R.tm.ro.rl&&R.tm.ro.rl.length?R.tm.ro.rl:null});   /* (number 10: the officials' rulings: each says why in plain words, rough.js) */
  if(fr){ G.last.fight=fr; ev[ev.length-1].fight=F2.sheet?{key:fr.key,l:fr.rule&&fr.rule.l||[],at:fr.at}:null; }   /* number 11: the fight and its ruling go to the results (sheet, TV) */
  var H2=RH(); if(H2&&R.tm&&R.tm.ro) try{ H2.after(G,R,r); G.last.rough={rl:R.tm.ro.rl||[],raw:R.tm.ro.raw||null,n:R.tm.ro.L.length,wr:H2.wronged(G,R)}; }catch(x){}   /* number 10: the rulings go into the season's book and the results sheet */
  var V2=RV(); if(V2&&V2.on(G)) try{ V2.race(G,R,r); }catch(x){}   /* brief 95 B: what this race did between the riders */
  if(F2&&F2.on(G)) try{ F2.learn(G); }catch(x){}   /* number 11: the book remembers the fight */
  if(MX.Craft) try{ MX.Craft.after(G,R); }catch(x){}   /* number 39: what he remembers of it */
  try{ styAfter(G,R); }catch(x){}   /* number 19: how he rides develops (view only) */
  var IJ3=IJ(); if(IJ3&&IJ3.on(G)) try{ var il=IJ3.race(G,R,r); if(il&&il.length) G.last.inj=il; }catch(x){}   /* number 9: who was hurt in this race's falls (G.last.inj) */
  var J1=JN(); if(J1) try{ J1.race(G,R,r); }catch(x){}   /* mxann4: the race in the journal */
  if(MX.Show&&MX.Show.keep) try{ MX.Show.keep(G,R,r); }catch(x){}   /* number 14: the finished race stays for the shows (a reference, nothing written) */
  if(MX.Interviews&&MX.Interviews.keep) try{ MX.Interviews.keep(G,R,r); }catch(x){}   /* number 15: the finished race stays for the interviews (a reference, nothing written) */
  G.race=null; G.rmap=null; G.rkey=null;
  if(RG.done) ev=ev.concat(endRound(G));
  return ev;
}
/* number 19 (brief 95, the CEO: "each rider must have their own way of racing and that can develop as the season progresses"): HOW HE RIDES, drawn (r3d-style.js), changes in small steps from what happened to him. VIEW ONLY: no model number, lap time or result reads it.
   G.sty[name] = six steps [aggression, smoothness, corners, whoops, jump boldness, fitness] added to his traits, at most +-0.15 each (r3d-style.js clamps); after a race: a win and a result better than his rating raise his aggression, corners and boldness, a worse one lowers them,
   a hard fall makes him careful for a race or two (aggression and boldness down, smoothness up; every step also fades 7% a race, so a small thing is forgotten), long races build fitness; a man in his first four races learns 1.6 times as fast.
   Next season each man starts half way back to his beginning (nextSeason). Old saves have no G.sty: they start from the traits as they are. */
function styAfter(G,R){
  var order=R&&R.res; if(!order||!order.length||!G.riders) return; var S=G.sty||(G.sty={}), n=order.length, tm=R.tm, rated={}, ex={};
  order.forEach(function(id){ rated[id]=ratingOf(G,id); }); order.slice().sort(function(a,b){ return (rated[b]-rated[a])||(a<b?-1:1); }).forEach(function(id,i){ ex[id]=i; });
  var long=(R.o&&R.o.len||0)>=8?0.008:0.003;
  order.forEach(function(id,p){ var Rd=G.riders[id]; if(!Rd||!Rd.name) return; var d=S[Rd.name]; if(!d) d=S[Rd.name]=[0,0,0,0,0,0];
    var seat=-1; for(var q=0;q<R.r.length;q++) if(R.r[q].id===id){ seat=q; break; }
    var Rm=tm&&tm.r&&seat>=0?tm.r[seat]:null, hard=!!(Rm&&((Rm.dnf&&Rm.dnf.why==="crash")||(Rm.hold&&tm.P&&tm.P.FH&&Rm.hold.some(function(h){ return h[1]-h[0]>1000*tm.P.FH[2]; })))),
        e=n>1?(ex[id]-p)/(n-1):0, st=G.st&&G.st[id], k=st&&st.races<=4?1.6:1, w=p===0?1:0;
    for(var i=0;i<6;i++) d[i]*=0.93;
    d[0]+=k*(0.012*e+0.015*w-(hard?0.02:0)); d[1]+=k*(hard?0.012:-0.003*Math.max(e,0)); d[2]+=k*0.006*e; d[4]+=k*(0.010*e-(hard?0.02:0)+0.006*w); d[5]+=k*long*(0.5+0.5*e);
    for(i=0;i<6;i++) d[i]=Math.round(Math.max(-0.15,Math.min(0.15,d[i]))*10000)/10000; }); }
function styDev(G,name){ var d=G&&G.sty&&name?G.sty[name]:null; return d||null; }
function endRound(G){
  var RG=G.round, cal=G.cal[G.ri], sc=Round.score(RG,cal.title), ev=[], id;
  if(cal.mult>1) for(id in sc.pts) sc.pts[id]*=cal.mult;   // SMX: Playoff 2 pays double, the Final triple
  sc.cls.forEach(function(id,p){
    var s=stOf(G,id); s.rounds++;
    if(sc.pts[id]) G.pts[id]=(G.pts[id]||0)+sc.pts[id];
    if(sc.wins[id]) s.wins+=sc.wins[id];
    (sc.places[id]||[]).forEach(function(pl){ s.pl[pl]=(s.pl[pl]||0)+1; });
    if(p<3&&sc.main.indexOf(id)>=0) s.pod++;
    if(sc.main.indexOf(id)>=0&&(!s.best||p+1<s.best)) s.best=p+1;
  });
  var pts={}; for(id in sc.pts) if(sc.pts[id]) pts[id]=sc.pts[id];
  G.results.push({ri:G.ri,n:cal.n,city:cal.city,venue:cal.venue,date:cal.date,title:cal.title,tc:RG.tc,fmt:RG.fmt,winner:sc.winner,cls:sc.cls,pts:pts,wins:sc.wins,hs:sc.hs,main:sc.main,
    races:RG.races.map(function(r){ return {key:r.key,label:r.label,kind:r.kind,res:r.res,hs:r.hs,why:r.why,len:r.len}; })});
  var F2=FN(); if(F2&&F2.on(G)) try{ F2.score(G); }catch(x){}   /* fix49: the fantasy points of the round */
  log(G,"Round "+(G.ri+1)+" "+(cal.city||cal.venue)+": "+G.riders[sc.winner].name+" wins the night.","round");
  ev.push({e:"roundDone",ri:G.ri,winner:sc.winner,cls:sc.cls,pts:pts});
  var J2=JN(); if(J2) try{ J2.round(G); }catch(x){}   /* mxann4: the round in the journal */
  var V3=RV(); if(V3&&V3.on(G)) try{ V3.round(G); }catch(x){}   /* brief 95 B: the rivalries cool a little; the title race keeps two of them warm */
  G.round=null; G.ri++;
  if(G.ri>=G.cal.length||G.one){
    G.over=true; var L=standings(G);
    if(G.one){ ev.push({e:"seasonOver",one:1,champion:sc.winner,standings:L.map(function(x){ return x.id; })}); return ev; }   /* (one race: no title) */
    if(V3&&V3.on(G)) try{ V3.season(G,L); }catch(x){}   /* brief 95 B: a title decided between two riders */
    log(G,G.riders[L[0].id].name+" is the "+G.year+" champion.","champion");
    ev.push({e:"seasonOver",champion:L[0].id,standings:L.map(function(x){ return x.id; })});
  }
  return ev;
}

/* both classes every race day (raceday.js): the showdown of the smaller class is ONE race with the same 22 men in both regions' seasons. It is raced in one of them (`from`); this season (G, the other region) takes its result without a Race:
   the places by NAME, the points as the race paid them (when this round pays: cal.title), the results, the standings and the books filled as endRound does. A rider this season does not know is left out. G must be at that round (nothing under way). src: that result of `from` (default its last). */
function takeRound(G,from,src){
  if(!G||!from||G.over||G.round||G.race||!from.results||!from.results.length) return false;
  src=src||from.results[from.results.length-1]; var cal=G.cal[G.ri]; if(!src||!cal) return false;
  var byName={}, id; for(id in G.riders) byName[String(G.riders[id].name).toLowerCase()]=id;
  function map(x){ var R=from.riders[x], k=R?String(R.name).toLowerCase():""; return k&&byName[k]?byName[k]:null; }
  var cls=[], pts={}, wins={}, hs={}, main=[], places={}, races;
  src.cls.forEach(function(x){ var m=map(x); if(!m) return; cls.push(m); if(cal.title&&src.pts&&src.pts[x]) pts[m]=src.pts[x]; if(src.wins&&src.wins[x]) wins[m]=src.wins[x]; });
  (src.main||[]).forEach(function(x){ var m=map(x); if(m) main.push(m); });
  for(id in (src.hs||{})){ var mh=map(id); if(mh) hs[mh]=src.hs[id]; }
  cls.forEach(function(m,p){ places[m]=[p+1]; });
  races=(src.races||[]).map(function(r){ var rs=(r.res||[]).map(map).filter(Boolean); return {key:r.key,label:r.label,kind:r.kind,res:rs,hs:r.hs!=null?map(r.hs):null,why:r.why||null,len:r.len}; });
  races.forEach(function(r){ var fin=r.kind==="main"||r.kind==="moto"; (r.res||[]).forEach(function(x){ var s=stOf(G,x); s.races++; if(fin) s.finals++; }); if(r.hs!=null&&(r.kind==="main"||r.kind==="moto")){ var sh=stOf(G,r.hs); sh.hsAll++; sh.hs++; } });
  cls.forEach(function(x,p){
    var s=stOf(G,x); s.rounds++;
    if(pts[x]) G.pts[x]=(G.pts[x]||0)+pts[x];
    if(wins[x]) s.wins+=wins[x];
    (places[x]||[]).forEach(function(pl){ s.pl[pl]=(s.pl[pl]||0)+1; });
    if(p<3&&main.indexOf(x)>=0) s.pod++;
    if(main.indexOf(x)>=0&&(!s.best||p+1<s.best)) s.best=p+1;
  });
  G.results.push({ri:G.ri,n:cal.n,city:cal.city,venue:cal.venue,date:cal.date,title:cal.title,tc:src.tc,fmt:src.fmt,winner:cls[0],cls:cls,pts:pts,wins:wins,hs:hs,main:main,races:races});
  log(G,"Round "+(G.ri+1)+" "+(cal.city||cal.venue)+": "+G.riders[cls[0]].name+" wins the night.","round");
  var ev=[{e:"roundDone",ri:G.ri,winner:cls[0],cls:cls,pts:pts}];
  G.ri++;
  if(G.ri>=G.cal.length||G.one){ G.over=true; var L=standings(G); if(!G.one){ log(G,G.riders[L[0].id].name+" is the "+G.year+" champion.","champion"); ev.push({e:"seasonOver",champion:L[0].id,standings:L.map(function(y){ return y.id; })}); } else ev.push({e:"seasonOver",one:1,champion:cls[0],standings:L.map(function(y){ return y.id; })}); }
  return ev;
}

/* ---------------- championship standings: every rider their own place ---------------- */
function lastCmp(G,a,b){
  for(var k=G.results.length-1;k>=0;k--){
    var c=G.results[k].cls, ia=c.indexOf(a), ib=c.indexOf(b);
    if(ia<0&&ib<0) continue;
    if(ia<0) return 1; if(ib<0) return -1;
    return ia-ib;
  }
  return 0;
}
function standings(G){
  var ids=[], id;
  for(id in G.st) if(G.st[id].rounds>0||G.st[id].races>0) ids.push(id);
  for(id in G.pts) if(ids.indexOf(id)<0) ids.push(id);
  G.humans.forEach(function(h){ if(ids.indexOf(h)<0) ids.push(h); });
  ids.sort(function(a,b){
    var d=(G.pts[b]||0)-(G.pts[a]||0); if(d) return d;
    var A=stRead(G,a), B=stRead(G,b);
    if(A.wins!==B.wins) return B.wins-A.wins;
    for(var p=1;p<=40;p++){ var x=(A.pl[p]||0)-(B.pl[p]||0); if(x) return -x; }
    d=lastCmp(G,a,b); if(d) return d;
    d=posKey(G.riders[a])-posKey(G.riders[b]); if(d) return d;
    return a<b?-1:a>b?1:0;
  });
  var top=ids.length?(G.pts[ids[0]]||0):0;
  return ids.map(function(id,i){ var R=G.riders[id], s=stRead(G,id); return {place:i+1,id:id,name:R.name,plate:R.plate,plateGen:R.plateGen,bike:R.bike,kind:R.kind,human:R.kind==="human",pts:G.pts[id]||0,gap:top-(G.pts[id]||0),wins:s.wins,hs:s.hs,pod:s.pod,rounds:s.rounds,best:s.best||null}; });
}

/* ---------------- the red plate (the CEO v2: "The points leader should have the red plate"): the championship points leader, by the
   standings' own tie-break (points, wins, 2nds ...); nobody before the first points are scored. It moves after every round (the Main, or
   the round's motos). ---------------- */
function redPlate(G){ if(!G) return null; var L=standings(G); return L.length&&L[0].pts>0?L[0].id:null; }
/* THE CUT LINE of the race on the gate / in progress (brief-47 F1): who advances, from the stage's own numbers (round.js st[].toMain / toNext, never typed in here):
   { key, kind, n (riders in it), lines: [{at (the line falls after this many riders), to ("main"|"next"), text}], rule (the same in one sentence) }.
   null for a final (a Main or a moto: nobody advances); a line is left out when the field is no bigger than its cut (nobody is below it).
   The tower draws the lines in the live order; the results board's "to the Main" tags come from the same numbers (Round.record). */
function cuts(G){
  var RG=G&&G.round; if(!RG||RG.done) return null;
  var r=RG.races[RG.cur]; if(!r||r.st<0||!RG.st||!RG.st[r.st]) return null;
  var stg=RG.st[r.st], last=r.st===RG.st.length-1, F=RG.F||calFormat(G,G.cal[G.ri]), ent=Round.entrants(RG)||[], n=ent.length;
  var fin=F&&F.finals&&F.finals.kind==="moto"?"the motos":"the Main";   /* (the same words as the results board's "to the Main" tag) */
  var nx=F&&F.qual&&F.qual[r.st+1]?F.qual[r.st+1].label:"next race";
  var toMain=+stg.toMain||0, toNext=last?0:(stg.toNext==="rest"?"rest":(+stg.toNext||0)), lines=[];
  if(toMain>0&&toMain<n) lines.push({at:toMain,to:"main",text:"Top "+toMain+" advance to "+fin});
  if(toNext==="rest"){ if(lines.length) lines[0].text+=" \u00B7 the rest go to the "+nx; }
  else if(toNext>0&&toMain+toNext<n) lines.push({at:toMain+toNext,to:"next",text:"Next "+toNext+" go to the "+nx});
  if(!lines.length) return { key:r.key, kind:r.kind, n:n, lines:[], rule:"" };
  var rule=lines.map(function(x){ return x.text; }).join(" \u00B7 ");
  return { key:r.key, kind:r.kind, n:n, lines:lines, rule:rule };
}

/* ---------------- seats: human rider index <-> race seat ---------------- */
function raceSeat(G,id){ return G.rmap?G.rmap.indexOf(id):-1; }
function humanSeats(G){ return G.humans.map(function(id){ return raceSeat(G,id); }); }

/* ---------------- snapshot (Party phones; -1 = the TV) ---------------- */
function snapshot(G,seat){
  var me=seat>=0?G.humans[seat]:null, rs=me?raceSeat(G,me):-1, L=standings(G);
  var riders={}; function add(id){ if(id&&!riders[id]){ var R=G.riders[id]; riders[id]={id:id,name:R.name,plate:R.plate,plateGen:R.plateGen,ns:R.ns||null,bike:R.bike,country:R.country,kind:R.kind}; } }
  if(G.rmap) G.rmap.forEach(add); L.forEach(function(r){ add(r.id); });
  var RG=G.round;
  return {v:G.v,id:"mxwar",sid:G.sid,name:G.name,series:G.series,seriesName:G.seriesName,year:G.year,cls:G.cls,status:G.status,o:G.o,me:seat,meId:me,
    cal:G.cal.map(function(c,i){ return {n:c.n,date:c.date,city:c.city,state:c.state,country:c.country,venue:c.venue,name:c.name,stage:c.stage,mult:c.mult,title:c.title,tc:c.tc,done:i<G.ri,next:i===G.ri,winner:G.results[i]?G.results[i].winner:null}; }),
    ri:G.ri,next:next(G),base:G.base||{},
    round:RG?{fmt:RG.fmt,tc:RG.tc,cur:RG.cur,lapS:RG.lapS||null,mode:RG.mode||G.o.length,races:RG.races.map(function(r){ return {key:r.key,label:r.label,kind:r.kind,len:r.len,lap:r.lap||null,fl:r.fl||null,src:r.src||"rule",done:!!r.res,res:r.res,hs:r.hs,n:(r.st<0?RG.fin:r.ent)?(r.st<0?RG.fin:r.ent).length:null}; })}:null,
    race:G.race?Race.snapshot(G.race,rs):null,lapS:lapOf(G),rmap:G.rmap?G.rmap.slice():null,raceSeat:rs,
    standings:L,red:L.length&&L[0].pts>0?L[0].id:null,riders:riders,last:G.last,over:G.over,log:G.log.slice(-8).map(function(e){ return e.t; })};
}

/* ---------------- the next season (brief 107, the CEO 2026-12-23: "whatever season you start off on, whoever wins the title, they should move on to
   the next season"). ONE place where a finished season hands what it knows to the next one: nextSeason(G, D2, index) -> the new G, with G.carry
   (what was handed over: where it came from, the champion, the plate, every person's seasons / titles / wins). Rivalries, injuries and suspensions
   (briefs 92C, 95, 96) are added to carry.* HERE and nowhere else. A season in progress, an old save and a season that finished before this brief are
   not touched by any of it (G.carry is only ever read when it is there). Deterministic: the new seed comes from the old one (never Math.random). ---------------- */
function MXC(){ return MX.Class||null; }
var ORDER=["sx","mx","smx"], OTHERW={sx:"supercross",mx:"outdoor",smx:"SMX playoffs"};
function yearsOf(index,series){ return ((index&&index.seasons)||[]).filter(function(s){ return s.series===series&&!s.tier; }).sort(function(a,b){ return a.year-b.year; }); }
function pick(s){ return s?{id:s.id,year:s.year,series:s.series,cls:s.tier?s.cls:null}:null; }
/* what may follow a finished season: next = the same series' next year that HAS data (a gap in the years is jumped), or, after the last one we have,
   the first year of that series (last: true); other = the same year's other series (the rider's year: supercross, then outdoors, then the playoffs), if that year has it */
function nextChoices(G,index){
  if(G.one) return {next:null,last:false,other:null};   /* (one race has no next season) */
  var CL=MXC();
  if(CL&&G.tier){   /* the smaller class: the same class of the next year (West stays West), the same year's other series in the same class when it has one */
    var me=CL.find(index,G.sid)||{id:G.sid,series:G.series,year:G.year,tier:G.tier,k:G.k}, nn=CL.next(index,me), oc=null;
    ORDER.slice().sort(function(a,b){ var ia=ORDER.indexOf(a), ib=ORDER.indexOf(b), mi=ORDER.indexOf(G.series); return ((ia<mi)-(ib<mi))||(ia-ib); }).forEach(function(se){ if(!oc&&se!==G.series){ var c=CL.pick(index,se,G.year,G.k); if(c&&((G.k==="s"||G.k==="e"||G.k==="w")?CL.key(c)!=="p":CL.key(c)===G.k)) oc=c; } });
    return {next:pick(nn.next),last:nn.last,other:pick(oc)};
  }
  var list=yearsOf(index,G.series), nx=null, i;
  if(CL){ list=list.filter(function(s){ return !s.tier; }); }
  for(i=0;i<list.length;i++) if(list[i].year>G.year){ nx=list[i]; break; }
  var last=!nx; if(last) nx=list[0]||null;
  var oth=((index&&index.seasons)||[]).filter(function(s){ return s.year===G.year&&s.series!==G.series&&!s.tier; });
  oth.sort(function(a,b){ var ia=ORDER.indexOf(a.series), ib=ORDER.indexOf(b.series), me=ORDER.indexOf(G.series); return ((ia<me)-(ib<me))||(ia-ib); });
  return {next:pick(nx),last:last&&!!nx,other:pick(oth[0]||null)};
}
/* the words of the buttons (the solo page and the Party TV say the same) */
function nextWords(ch){
  if(!ch||!ch.next) return {main:"",note:"",other:""};
  return {main:ch.last?"Start again in "+ch.next.year:"Next season: "+ch.next.year+(ch.next.cls?" ("+ch.next.cls+")":""),
    note:ch.last?"That was the last season we have.":"",
    other:ch.other?"The "+ch.other.year+" "+(OTHERW[ch.other.series]||ch.other.series)+" season"+(ch.other.cls?" ("+ch.other.cls+")":""):""};
}
function ownNum(R){ return R.own!=null?R.own:(R.wanted!=null?R.wanted:R.plate); }
function shallow(x){ var o={}, k; for(k in x) o[k]=x[k]; return o; }
function times(n){ return n===1?"One-time":n===2?"Two-time":n===3?"Three-time":n+"-time"; }
function careerLine(p){
  if(!p||!p.seasons) return "";
  return (p.titles>0?times(p.titles)+" champion":"No title yet")+". "+p.wins+(p.wins===1?" win":" wins")+" in "+p.seasons+(p.seasons===1?" season":" seasons")+".";
}
function nextSeason(G,D2,index,o){
  if(!G||!G.over||!G.humans||!G.cal) throw new Error("The season is not over.");
  if(!D2||!D2.rounds||!D2.riders) throw new Error("No season data.");
  var L=standings(G), top=L[0], champId=top.id, champR=G.riders[champId], humanChamp=champR.kind==="human", old=(G.carry&&G.carry.people)||{};
  var D2c=shallow(D2); D2c.riders=D2.riders.map(shallow);
  var held={}, hold={}, mode="none", moved=null;
  D2c.riders.forEach(function(r){ if(r.num!=null&&r.ns!=="a") held[r.num]=r; });
  G.humans.forEach(function(h){ var R=G.riders[h], n=(h===champId)?1:ownNum(R); if(n!=null) hold[n]=1; });
  function freeNext(){ for(var n=2;n<1000;n++) if(!held[n]&&!hold[n]) return n; return 999; }
  /* a person's own number that a real rider holds in the new year: last season's number if it is free, else the free number nearest to his own
     (the setup page's freeNear rule: the lower one first); never random. His own number stays his own and comes back as soon as it is free. */
  function freeNearOwn(n){ for(var d=1;d<1000;d++){ var a=n-d, b=n+d; if(a>=2&&!held[a]&&!hold[a]) return a; if(b<=999&&!held[b]&&!hold[b]) return b; } return freeNext(); }
  /* the real rider who has #1 in that year's data steps aside: his own career number (the number he wore in the season just finished), else the next free one */
  function stepAside(r){
    var was=null; for(var id in G.riders){ var P=G.riders[id]; if(P.kind==="pro"&&P.name===r.name){ was=P.realNum!=null?P.realNum:P.plate; break; } }
    var to=(was!=null&&was!==1&&!held[was]&&!hold[was])?was:null, own=to!=null;
    if(to==null) to=freeNext();
    delete held[1]; r.num=to; r.ns=own?"c":"a"; held[to]=r; moved={name:r.name,from:1,to:to};
  }
  var holder=held[1]||null;
  if(humanChamp){ mode="human"; if(holder) stepAside(holder); }
  else {
    var pr=null; D2c.riders.forEach(function(r){ if(!pr&&r.name===champR.name) pr=r; });
    if(pr){ mode="pro"; if(pr.num!==1){ delete held[pr.num]; if(holder&&holder!==pr) stepAside(holder); pr.num=1; pr.ns="c"; held[1]=pr; } }
  }
  var swaps={};
  var hl=G.humans.map(function(h){ var R=G.riders[h], n=h===champId?1:ownNum(R), by=n!=null?(held[n]||(n===1&&h!==champId&&humanChamp?{name:champR.name}:null)):null;   /* (somebody else at the table won the title: number 1 is his now, also when it was this person's own number) */
    if(by){   /* taken by a real rider this year (a number only a real source gives; a number assigned by the game is free to take) */
      var was=R.wanted==null?R.plate:null, to=(was!=null&&was!==n&&was>=2&&!held[was]&&!hold[was])?was:freeNearOwn(n);   /* (a number that was itself a fallback of an older save is not "last season's number") */
      var dup=false; G.humans.forEach(function(g){ if(g!==h&&swaps[g]&&swaps[g].got===to) dup=true; });
      if(dup) to=freeNearOwn(n);
      swaps[h]={want:n,got:to,by:by.name}; hold[to]=1; n=to;
    }
    return {name:R.name,num:n,bike:R.bike}; });
  var seed=((G.rs^Math.imul(+D2.year||1,0x9E3779B1))+0x7F4A7C15)>>>0;
  var o2=clone(o||G.o); o2.one=null;   /* (the next season of a season is a whole season: the Menu's One race switch, left on, is not a rule of it) */
  var G2=newSeason(D2c,index,gateStart(o2),hl.slice(0,MAXH),seed);   /* (o: the settings as they stand in the Menu now; none given: the old season's) */
  if(hl.length>MAXH) addHumans(G2,hl.slice(MAXH));
  if(G.sty){ G2.sty={}; for(var sn in G.sty) G2.sty[sn]=G.sty[sn].map(function(x){ return Math.round(x*5000)/10000; }); }   /* (number 19: half way back to where each man began) */
  /* every person keeps his own number (it comes back when he loses #1) and his seasons, titles and wins */
  var people={}, lines=[];
  G.humans.forEach(function(h,k){
    var R=G.riders[h], me=standings(G).filter(function(x){ return x.id===h; })[0]||{}, p=old[h]||{titles:0,wins:0,seasons:0};
    var rec={name:R.name,titles:(p.titles|0)+(h===champId?1:0),wins:(p.wins|0)+(me.wins|0),seasons:(p.seasons|0)+1,place:me.place|0,own:ownNum(R)};
    if(swaps[h]) rec.swap=swaps[h]; people[h]=rec; if(G2.riders[h]) G2.riders[h].own=rec.own;
  });
  var multi=G.humans.length>1;
  G.humans.map(function(h){ return {h:h,p:people[h]}; }).sort(function(a,b){ return (b.p.titles-a.p.titles)||(b.p.wins-a.p.wins); }).forEach(function(x){ lines.push((multi?x.p.name+": ":"")+careerLine(x.p)); });
  G2.carry={v:1,from:{sid:G.sid,year:G.year,series:G.series,name:G.seriesName,cls:G.cls},
    champion:{id:champId,name:champR.name,human:humanChamp,pts:top.pts,wins:top.wins|0,plate:champR.plate},
    plate:{mode:mode,who:mode==="human"?champId:(mode==="pro"?champId:null),name:mode==="none"?null:champR.name,moved:moved},
    people:people,lines:lines};
  var hr=hereOf(G); if(hr) G2.carry.here=hr;   /* fix49: every person's best result in every city so far (quali.js track) */
  var V4=RV(), rb=null; if(V4) try{ rb=V4.carry(G,G2); }catch(x){ rb=null; } if(rb) G2.carry.rivals=rb;   /* brief 95 B: the rivalries go along (G2.rv: half the heat a year; the pairs of whom one stays at home wait there too) */
  var IJ4=IJ(), ic=null; if(IJ4) try{ ic=IJ4.carry(G,G2); }catch(x){ ic=null; } if(ic){ G2.carry.inj=ic; IJ4.adopt(G2,ic); }   /* number 9: who has retired stays away (injury.js) */
  /* (suspensions of brief 96 are put on G2.carry here) */
  return G2;
}
/* fix49: { person: { "series|city": [best place, year] } } of this season and the ones before it (a season without qualifying hands nothing on) */
function hereOf(G){
  if(!(G.o&&G.o.quali==="on")&&!(G.carry&&G.carry.here)) return null;
  var out=G.carry&&G.carry.here?clone(G.carry.here):{};
  G.humans.forEach(function(h){ var o=out[h]||(out[h]={}); G.results.forEach(function(r){ var p=r.cls.indexOf(h)+1, k=G.series+"|"+(r.city||r.venue); if(p>0&&(!o[k]||p<=o[k][0])) o[k]=[p,G.year]; }); });
  return out;
}
/* what the new season says about where it came from (one line each; the solo page and the Party TV show the same words): the number 1 plate, then every person's career */
function carryWords(G,only){
  var c=G&&G.carry; if(!c||!c.from) return {plate:"",swap:[],lines:[]};
  var pl="", you=c.plate&&c.plate.name==="You";
  if(c.plate&&c.plate.mode!=="none"&&c.plate.name) pl=c.plate.name+", the "+c.from.year+" champion, "+(you?"wear":"wears")+" the number 1 plate"+(c.plate.moved?" ("+c.plate.moved.name+" moves to #"+c.plate.moved.to+")":"")+".";
  /* a person whose own number a real rider has this year says so (never a silent swap) */
  var sw=[], ps=c.people||{}, multi=Object.keys(ps).length>1;
  Object.keys(ps).forEach(function(h){ var p=ps[h]; if(!p||!p.swap||(only&&only!==h)) return;
    var who=multi&&!only?p.name:"you", verb=who==="you"?"ride":"rides";
    sw.push("#"+p.swap.want+" is "+p.swap.by+"'s number in "+G.year+": "+who+" "+verb+" #"+p.swap.got+" this season."); });
  return {plate:pl,swap:sw,lines:(c.lines||[]).slice()};
}
/* a person beyond the first MAXH (a Party table of 9 to 16): joins the way newSeason adds its people: his number when free (an assigned number
   of a real rider is free to take: that rider gets another), else a free one; his name made unique */
function addHumans(Gs,list){
  var used={}, names={}, id;
  for(id in Gs.riders){ var R=Gs.riders[id]; if(R.plate!=null) used[R.plate]=id; if(R.kind==="human") names[R.name.toLowerCase()]=1; }
  list.forEach(function(h){
    var k=Gs.humans.length, hid="h"+k, name=String(h.name||("Rider "+(k+1))).trim().slice(0,60)||("Rider "+(k+1)), base=name, j=2;
    while(names[name.toLowerCase()]) name=base+" "+(j++);
    names[name.toLowerCase()]=1;
    var num=Math.floor(+h.num); if(!(num>=0&&num<=999)) num=null;
    if(num!=null&&used[num]!=null){ var o=Gs.riders[used[num]]; if(o&&o.kind==="pro"&&o.plateGen){ delete used[num]; o.plate=null; o.plate=plate(Gs,used); used[o.plate]=o.id; } else { num=null; } }
    var gen=num==null; if(gen) num=plate(Gs,used);
    Gs.riders[hid]={id:hid,name:name,kind:"human",seat:k,plate:num,plateGen:gen,bike:h.bike?String(h.bike).slice(0,20):null,country:null,pos:null};
    used[num]=hid; Gs.humans.push(hid);
  });
}

/* brief 120 (Party save and continue): a rider of the table gets another name (a new person takes over a computer's rider): everywhere the season keeps it: the rider, the race under way, the
   qualifying list, the fantasy sheets, the career that goes along. Unique among the people, as in newSeason. Nothing else changes: the number, the team, the points and every result are the rider's.
   Returns the name he has now. */
function rename(G,id,name){
  var R=G&&G.riders&&G.riders[id], k, j=2; if(!R||R.kind!=="human") return R?R.name:"";
  var base=String(name==null?"":name).replace(/\s+/g," ").trim().slice(0,60), nm=base, taken={}; if(!base) return R.name;
  G.humans.forEach(function(h){ if(h!==id&&G.riders[h]) taken[G.riders[h].name.toLowerCase()]=1; });
  while(taken[nm.toLowerCase()]) nm=base+" "+(j++);
  if(nm===R.name) return nm;
  R.name=nm;
  if(G.race&&G.rmap){ var s=G.rmap.indexOf(id); if(s>=0&&G.race.r[s]) G.race.r[s].name=nm; }
  for(k in (G.ql||{})) ((G.ql[k]&&G.ql[k].rows)||[]).forEach(function(r){ if(r.id===id) r.name=nm; });
  if(G.fan&&G.fan.rounds) for(k in G.fan.rounds){ var sh=G.fan.rounds[k].sheets; if(sh&&sh[id]) sh[id].name=nm; }
  if(G.carry&&G.carry.people&&G.carry.people[id]) G.carry.people[id].name=nm;
  return nm;
}

/* ---------------- invariants: [] = fine ---------------- */
function check(G){
  var err=[], id, k;
  if(G.race){ Race.check(G.race).forEach(function(e){ err.push("race: "+e); }); if(!G.rmap||G.rmap.length!==G.race.n) err.push("rmap"); }
  var sum={}; for(id in (G.base||{})) sum[id]=G.base[id];
  G.results.forEach(function(r,i){
    var u={}; r.cls.forEach(function(x){ if(u[x]) err.push("round "+i+": "+x+" twice"); u[x]=1; if(!G.riders[x]) err.push("round "+i+": unknown "+x); });
    for(var x in r.pts) sum[x]=(sum[x]||0)+r.pts[x];
    if(!r.title&&Object.keys(r.pts).length) err.push("round "+i+": points in a non-title round");
  });
  for(id in G.pts) if((sum[id]||0)!==G.pts[id]) err.push("points of "+id+" "+G.pts[id]+" != "+(sum[id]||0));
  var L=standings(G), seen={};
  L.forEach(function(r,i){ if(r.place!==i+1) err.push("place"); if(seen[r.id]) err.push("standings twice "+r.id); seen[r.id]=1; if(i&&r.pts>L[i-1].pts) err.push("standings not sorted"); });
  if(G.ri>G.cal.length) err.push("ri");
  if(G.over&&(G.round||G.race)) err.push("over with a round");
  if(G.round){ var RG=G.round, ent=RG.entry, u2={}; ent.forEach(function(x){ if(u2[x]) err.push("entry twice "+x); u2[x]=1; }); G.humans.forEach(function(h){ if(!u2[h]) err.push("human not in the round "+h); }); }
  for(k=0;k<G.humans.length;k++) if(!G.riders[G.humans[k]]||G.riders[G.humans[k]].kind!=="human") err.push("human "+k);
  return err;
}

MX.Season={styDev:styDev,styAfter:styAfter,timeInfo:timeInfo,raceFmt:raceFmt,simRaceAsync:simRaceAsync,adoptTime:adoptTime,upgrade:upgrade,lapOf:lapOf,rlOf:rlOf,firstLapOf:firstLapOf,roundRaces:roundRaces,attachTiming:attachTiming,VER:VER,MAXH:MAXH,defaultOpts:defaultOpts,normalize:normalize,newSeason:newSeason,next:next,startRound:startRound,startRace:startRace,apply:apply,step:step,simRace:simRace,takeRound:takeRound,
  standings:standings,rename:rename,nextSeason:nextSeason,addHumans:addHumans,nextChoices:nextChoices,nextWords:nextWords,careerLine:careerLine,carryWords:carryWords,redPlate:redPlate,cuts:cuts,snapshot:snapshot,check:check,raceSeat:raceSeat,humanSeats:humanSeats,rider:rider,calFormat:calFormat,ratingOf:ratingOf,RT:RT};
if(typeof module!=="undefined"&&module.exports) module.exports=MX.Season;
})(typeof window!=="undefined"?window:globalThis);
