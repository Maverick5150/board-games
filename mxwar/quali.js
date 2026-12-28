/* MOTOCROSS WAR — QUALIFYING in every city (brief 108 A; the CEO, 2026-12-23: "for each city you should have a qualifying round ... put random names in there for people who qualify to race ...
   this player is doing good on that track, so you know he's going to do good"; 2026-12-24: "they show you the qualifying laps and how everybody did"). Pure, no DOM, ES5.
   Node: module.exports = MXWar.Quali; browser: window.MXWar.Quali (load after season.js; season.js finds it lazily either way).
   ON for a season whose options say so (G.o.quali "on", the default of a NEW season, season.js normalize). A season saved before has no key = off = everything exactly as it was.
   WHAT IT DOES. Season.startRound asks for it (build): every rider of today's program gets a FORM for the round and two timed sessions, 8 to 14 made-up locals come to try and miss the cut, and the
   program's riders go to their heats in qualifying order (the riders themselves stay exactly the riders of the program). Season.startRace hands the form to the race (beat.js fewInit), so what the
   times show is what the races do.
   THE FORM (0 = the best man today .. 1): how the track suits him (a fixed taste per rider for hard ground, sand, ruts, whoops and thin air, against this track's own kind, measured from HIS average
   over the season's calendar: everybody has better and worse tracks, nobody has a better or worse season for it) and how he feels today, ranked over the riders of the program. THE TIMES: the round's real lap at the race's own pace (Beat.paceOf) x (1 + half of the race's own spread, Beat.FEW.spr, at his place in today's order
   (his real strength and his form, mixed as the race mixes them) + a little luck in each session). Everything comes from the season's own seed (G.qs) and the round through stable hashes: never
   Math.random, never G.rs, so a reload, a phone and the TV have the same numbers.
   STATE: G.ql[ri] = Q (the round under way, plain JSON; older rounds are dropped to their fastest man when the next one is built):
     Q = { v:1, ri, city, venue, title, ses:[name, name], kind (the track in words), cut (how many go through by time), bubble (ms: the last man in), best (id), n (riders of the program),
           rows:[{ id, name, plate, bike, town, human, extra, t1, t2, best, gap, place, in, prov, note }], f:{ id: form } }
     in = through by his time; prov = a person outside the cut, who gets a provisional start (a person is never sent home); extra = a made-up local, never in the races. f is the model's own, never shown.
   API: on ensure build form last track story rowOf racers fmt kindOf */
(function(g){
"use strict";
var MX=g.MXWar=g.MXWar||{};
if(MX.Quali) return;
function req(p){ try{ return typeof require==="function"?require(p):null; }catch(e){ return null; } }
function SN(){ return MX.Season||req("./season.js"); }
function RD(){ return MX.Round||req("./round.js"); }
function BT(){ return MX.Beat||req("./beat.js"); }
function TM(){ return MX.Time||req("./time.js"); }

/* ---------------- stable numbers ---------------- */
function hs(s){ var h=2166136261>>>0; s=String(s||""); for(var i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,16777619)>>>0; } h^=h>>>15; h=Math.imul(h,0x2c1b3c6d)>>>0; h^=h>>>12; return h>>>0; }
function hu(a,b,c,d){ var h=2166136261>>>0, v=[a|0,b|0,c|0,d|0], i; for(i=0;i<4;i++){ h^=v[i]&255; h=Math.imul(h,16777619)>>>0; h^=(v[i]>>>8)&255; h=Math.imul(h,16777619)>>>0; h^=(v[i]>>>16)&255; h=Math.imul(h,16777619)>>>0; h^=(v[i]>>>24)&255; h=Math.imul(h,16777619)>>>0; } h^=h>>>15; h=Math.imul(h,0x2c1b3c6d)>>>0; h^=h>>>12; return (h>>>0)/4294967296; }   /* (beat.js hu) */
function lin(T,u){ if(u<=T[0][0]) return T[0][1]; for(var i=1;i<T.length;i++) if(u<=T[i][0]) return T[i-1][1]+(T[i][1]-T[i-1][1])*(u-T[i-1][0])/(T[i][0]-T[i-1][0]); return T[T.length-1][1]; }
function seedOf(G){ return G.qs!=null?G.qs>>>0:hs(String(G.sid)+"|"+(G.humans||[]).map(function(h){ return G.riders[h]?G.riders[h].name:""; }).join("|")); }
function low(s){ return String(s||"").toLowerCase(); }
function ix(id){ var c=String(id).charAt(0); return (c==="h"?0:c==="r"?1000:2000)+(+String(id).slice(1)||0); }   /* (a tie is broken by who he is, never by the order of a list) */

/* ---------------- the numbers of the model (tuned with fix49\meas49.js) ---------------- */
var K={
  taste:1.1, day:1.0,             /* the form: how the track suits him (more or less than his average track), how he feels today (weights before the ranking) */
  half:0.5,                       /* the times are spread over half of the race's own spread (one clean lap each, no traffic, no fight) */
  luck:0.002,                     /* a session's own luck: up to this share of a lap lost */
  shift:0.006,                    /* the track gets quicker or rougher for everybody between the sessions (+- this share) */
  crash:0.028, sore:[0.003,0.009],/* a session lost to a crash, per rider and session; the other one is then a little slower too (sore, a spare bike): a good man can stand far down the list for it */
  q2:{sx:0.006,mx:0.022},          /* race realism, second pass (G.o.r2): how far a rider's qualifying can be off his race form (a share of a lap, at most) */
  pole:{sx:0.970,smx:0.970,mx:0.950}   /* the fastest lap of the day against the round's typical race lap (an open track, one hard lap: about as quick as the best lap of the race, measured) */
};

/* audit (a round with real lap times, G.round.rl): the gap to the fastest time by PLACE, as a share of the lap. Real qualifying lists: Supercross first to twentieth 2 to 4 s of a 50 to 65 s lap (the 450SX
   sheets of 2023-2025: 0.7 s to the 5th, 1.0 s to the 10th, 2.8 s to the 20th, about 5 s to the 40th), outdoors first to fortieth 8 to 14 s of a 2 minute lap (the 450 timed practice: 1.5 s to the 10th, 4 s to the 20th, 10 s to the 40th) */
var RQ={ sx:[[0,0],[4,0.0075],[9,0.017],[19,0.041],[29,0.058],[39,0.074],[59,0.105],[79,0.135],[200,0.2]], mx:[[0,0],[4,0.012],[9,0.022],[19,0.040],[39,0.080],[59,0.112],[79,0.14],[200,0.2]] };

/* ---------------- the track's kind ---------------- */
/* [hard ground, sand, ruts, whoops, thin air] 0..1, and the same in plain words */
function kindOf(series,cal,year){
  var v=low((cal&&cal.venue)||"")+" "+low((cal&&cal.city)||""), st=String((cal&&cal.state)||"").toUpperCase();
  function R(hard,sand,ruts,whoops,alt,words){ return {k:[hard,sand,ruts,whoops,alt],words:words}; }
  if(series==="mx"){
    if(/southwick|wick 338|motocross 338|moto-x 338/.test(v)) return R(0,1,0.5,0.4,0,"Deep sand");
    if(/millville|spring creek/.test(v)) return R(0.1,0.5,0.6,0.9,0,"Soft dirt and long sand whoops");
    if(/lakewood|thunder valley|castle rock|denver/.test(v)) return R(0.7,0,0.4,0.2,1,"Hard ground and thin mountain air");
    if(st==="FL"||/daytona/.test(v)) return R(0,0.9,0.4,0.4,0,"Sand");
    if(/washougal/.test(v)) return R(0.8,0,0.4,0.1,0,"Slick, hard ground");
    if(/budds creek|mechanicsville/.test(v)) return R(0.5,0,0.7,0.1,0,"Side hills and ruts");
    if(st==="CA"||st==="NV"||st==="AZ"||st==="UT") return R(1,0,0.4,0.2,st==="UT"?0.5:0,st==="CA"?"Hard ground and big hills":"Hard, dry ground");
    return R(0.2,0.1,1,0.2,0,"Soft dirt and deep ruts");
  }
  var w=0.35+0.65*hu(hs(v),year|0,7,411), big=w>0.75;
  if(/daytona/.test(v)) return R(0,0.8,0.7,0.6,0,"Sand and deep ruts");
  if(st==="CO"||st==="UT") return R(0.9,0,0.3,w,1,"Hard dirt and thin mountain air");
  if(st==="CA"||st==="AZ"||st==="NV") return R(1,0,0.2,w,0,big?"Hard, slick dirt and big whoops":"Hard, slick dirt");
  if(st==="TX"||st==="FL"||st==="LA"||st==="OK") return R(0.6,0.1,0.5,w,0,big?"Hard dirt and big whoops":"Hard dirt that breaks up");
  return R(0.15,0,1,w,0,big?"Soft dirt, ruts and big whoops":"Soft dirt and deep ruts");
}
/* a rider's fixed taste (the same rider likes the same ground in every season); a person's comes with the season */
function tasteOf(G,id){ var R=G.riders[id]||{}, h=hs(low(R.name)), s=R.kind==="human"?seedOf(G):0, t=[], i; for(i=0;i<5;i++) t.push(2*hu(h,s,i,421)-1); return t; }

/* ---------------- the made-up locals ---------------- */
var FIRST=[   /* by the year they ride in */
  "Gary|Steve|Randy|Danny|Kenny|Terry|Larry|Dale|Keith|Scott|Greg|Tim|Chuck|Rob|Craig|Phil|Ray|Wayne|Glenn|Barry|Dennis|Roger|Alan|Bruce|Don".split("|"),
  "Jason|Brian|Kevin|Shawn|Josh|Matt|Nathan|Derek|Cody|Justin|Kyle|Brandon|Heath|Casey|Erik|Todd|Clint|Shane|Jared|Billy|Dustin|Corey|Darren|Joel|Trent".split("|"),
  "Cole|Hunter|Austin|Colton|Dylan|Tanner|Logan|Tristan|Carter|Bryce|Luke|Mason|Connor|Blake|Garrett|Jace|Grant|Trey|Zack|Wyatt|Gage|Levi|Parker|Brody|Caleb".split("|")];
var LAST="Abernathy|Albright|Barlow|Beasley|Bowden|Burkett|Cantrell|Carmody|Colvin|Crandall|Dempsey|Drummond|Eckert|Fairchild|Faulkner|Fenwick|Gentry|Gillespie|Goodwin|Granger|Hadley|Halverson|Hargrove|Hollis|Ingram|Jarrett|Kimball|Kirkland|Landry|Lockhart|Maddox|Mayfield|Merritt|Norwood|Oakley|Pendleton|Prescott|Radford|Rollins|Schaefer|Sheffield|Stanfield|Stoddard|Tillman|Trask|Underhill|Vickers|Wakefield|Weston|Whitlock|Winslow|Woodard|Yarborough|Zeller".split("|");
/* real towns by state (California in two halves); a third of the locals come from next door */
var TOWNS={
  CAS:"Fontana|Hesperia|Temecula|Perris|Ramona|Lakeside|Hemet|Yucaipa|Lancaster|Simi Valley|Santee|Corona",CAN:"Lodi|Turlock|Manteca|Auburn|Redding|Gilroy|Vacaville|Oroville|Chico|Placerville|Modesto|Clovis",
  FL:"Ocala|Lakeland|Kissimmee|Palatka|Sebring|Bushnell|Okeechobee|Brooksville",TX:"Waco|Conroe|Tyler|Seguin|Kerrville|Lufkin|Weatherford|Katy|Victoria",MI:"Kalamazoo|Flint|Jackson|Monroe|Owosso|Muskegon|Adrian|Lapeer",
  GA:"Macon|Rome|Dalton|Griffin|Statesboro|Valdosta|Cartersville|Newnan",LA:"Houma|Hammond|Slidell|Lafayette|Ruston|Covington|Thibodaux",WA:"Yakima|Kelso|Puyallup|Camas|Wenatchee|Ellensburg|Chehalis|Enumclaw",OR:"Salem|Medford|Redmond|Albany|Hood River|Roseburg",
  PA:"Butler|Latrobe|Hanover|Lebanon|Uniontown|Greensburg|Lock Haven|Kittanning",MO:"Rolla|Festus|Sedalia|Joplin|Hannibal|Farmington|Warrensburg",MD:"Frederick|Hagerstown|Westminster|Waldorf|Elkton|Salisbury",
  MA:"Westfield|Ludlow|Ware|Athol|Palmer|Brockton|Gardner",CT:"Danbury|Torrington|Norwich|Bristol|Willimantic",RI:"Westerly|Coventry|Warwick|Cranston",AL:"Cullman|Gadsden|Opelika|Decatur|Talladega|Selma",
  NY:"Oneonta|Cortland|Norwich|Elmira|Binghamton|Geneva|Cobleskill|Olean",AZ:"Mesa|Apache Junction|Casa Grande|Prescott|Kingman|Buckeye|Yuma",NJ:"Vineland|Millville|Toms River|Howell|Hammonton|Englishtown|Vernon",
  OK:"Shawnee|Ponca City|Enid|Guthrie|El Reno|Ada",NV:"Henderson|Pahrump|Fernley|Fallon|Elko|Boulder City",NC:"Hickory|Statesville|Asheboro|Shelby|Lexington|Mooresville|Sanford",SC:"Rock Hill|Gaffney|Florence|Greer",
  IN:"Kokomo|Muncie|Lafayette|Bedford|Columbus|Marion|Vincennes|Greencastle",MN:"Rochester|Winona|Mankato|St. Cloud|Faribault|Brainerd|Red Wing",WI:"La Crosse|Eau Claire|Janesville|Wausau|Baraboo",
  OH:"Troy|Zanesville|Chillicothe|Mansfield|Lima|Marietta|Wooster|Canton",CO:"Pueblo|Greeley|Loveland|Golden|Fort Collins|Longmont|Castle Rock",IL:"Peoria|Joliet|Decatur|Belleville|Kankakee|Ottawa|Carbondale",
  UT:"Tooele|Provo|Ogden|Logan|Cedar City|St. George|Heber City",ON:"Barrie|Guelph|Orangeville|Brantford|Kitchener|Sarnia",TN:"Cookeville|Jackson|Bristol|Clarksville|Morristown|Dickson",MS:"Tupelo|Hattiesburg|Corinth|Oxford|Hernando",
  KY:"Elizabethtown|Bowling Green|Paducah|Frankfort|London|Owensboro",VA:"Danville|Martinsville|Roanoke|Lynchburg|Salem",KS:"Lawrence|Topeka|Emporia|Salina|Ottawa",WV:"Morgantown|Elkins|Clarksburg|Fairmont|Beckley"
};
var NEXT={CAS:"AZ",CAN:"NV",FL:"GA",TX:"OK",MI:"OH",GA:"AL",LA:"MS",WA:"OR",PA:"OH",MO:"IL",MD:"VA",DC:"VA",MA:"CT",AL:"TN",NY:"PA",AZ:"CAS",NJ:"PA",OK:"KS",NV:"UT",NC:"SC",IN:"IL",MN:"WI",OH:"WV",CO:"UT",IL:"WI",UT:"CO",ON:"MI",TN:"KY",MS:"LA",KY:"TN",VA:"NC",KS:"MO",WV:"PA",RI:"MA"};
var NORTH=/oakland|san francisco|santa clara|san jose|sacramento|rancho cordova|livermore|hollister|sonoma|plymouth|tahoe/;
function stateKey(cal){ var st=String((cal&&cal.state)||"").toUpperCase(); if(st==="CA") return NORTH.test(low(cal.city))?"CAN":"CAS"; if(st==="DC") return "MD"; return TOWNS[st]?st:"CAS"; }
function townFrom(key,u){ var L=TOWNS[key].split("|"); return L[Math.min(L.length-1,Math.floor(u*L.length))]+", "+(key==="CAS"||key==="CAN"?"CA":key); }
/* a privateer of the program (season.js: made up, labelled) keeps one home town for the season */
function homeOf(G,id){ var ks=Object.keys(TOWNS), h=hs(low(G.riders[id].name)), k=ks[Math.floor(hu(h,seedOf(G),1,431)*ks.length)]; return townFrom(k,hu(h,seedOf(G),2,432)); }
function locals(G,cal,ri,sd){
  var n=8+Math.floor(hu(sd,ri,1,441)*7), used={}, plates={}, id, i, out=[], key=stateKey(cal), makes=[], H=g.MXWarHistory&&g.MXWarHistory.names;
  var F=FIRST[G.year<1990?0:G.year<2010?1:2];
  for(id in G.riders){ var R=G.riders[id]; used[low(R.name)]=1; if(R.plate!=null) plates[R.plate]=1; if(R.kind==="pro"&&R.bike&&R.bike!=="Privateer") makes.push(R.bike); }
  if(!makes.length) makes=["Honda","Yamaha","Kawasaki","Suzuki"];
  for(i=0;i<n;i++){
    var nm="", k=0, pl;
    do { nm=F[Math.floor(hu(sd,ri*64+i,k,442)*F.length)]+" "+LAST[Math.floor(hu(sd,ri*64+i,k,443)*LAST.length)]; k++; } while(k<60&&(used[low(nm)]||(H&&H[low(nm)]!=null)||out.some(function(x){ return x.name.split(" ")[1]===nm.split(" ")[1]; })));
    k=0; do { pl=100+Math.floor(hu(sd,ri*64+i,k,444)*900); k++; } while(k<400&&plates[pl]);
    used[low(nm)]=1; plates[pl]=1;
    out.push({id:"x"+ri+"-"+i,name:nm,plate:pl,bike:makes[Math.floor(hu(sd,ri*64+i,1,445)*makes.length)],town:townFrom(hu(sd,ri*64+i,2,446)<0.3&&TOWNS[NEXT[key]]?NEXT[key]:key,hu(sd,ri*64+i,3,447))});
  }
  return out;
}

/* ---------------- the round's qualifying ---------------- */
function on(G){ return !!(G&&G.o&&G.o.quali==="on"); }
function raced(RG){ return !!(RG&&(RG.cur>0||RG.races.some(function(r){ return r.res; }))); }
function ensure(G){
  if(!on(G)||G.over||!G.cal||!G.cal[G.ri]) return null;
  var q=G.ql&&G.ql[G.ri]; if(q&&q.rows) return q;
  if(G.round&&(G.race||raced(G.round))) return null;   /* (this round began without one: nothing is made up afterwards) */
  if(!G.round){ SN().startRound(G); q=G.ql&&G.ql[G.ri]; return q&&q.rows?q:null; }   /* (season.js startRound builds it: the heats come from it) */
  return build(G,G.round.entry.slice(),G.round.F);
}
/* ratings and form -> today's order of the riders of the program (0 = the best man today .. 1), mixed as a race mixes them (beat.js fewInit) */
function build(G,entry,F){
  var rl=!G.round||!!G.round.rl;   /* (audit: a round made now has real lap times; one under way from a save keeps its own) */
  if(!on(G)) return null;
  var ri=G.ri, cal=G.cal[ri], sd=seedOf(G), S=SN(), B=BT(), Rd=RD(), n=entry.length, i, kd=kindOf(G.series,cal,G.year);
  /* the form: the track's taste and the day, ranked over the program */
  var all=G.cal.map(function(c){ var k=kindOf(G.series,c,G.year).k, m=Math.sqrt(k.reduce(function(a,x){ return a+x*x; },0))||1; return k.map(function(x){ return x/m; }); });
  function suits(t,k){ var s=0; for(var j=0;j<5;j++) s+=k[j]*t[j]; return s; }
  var raw={}; entry.forEach(function(id){ var t=tasteOf(G,id), mean=all.reduce(function(a,k){ return a+suits(t,k); },0)/all.length; raw[id]=K.taste*(suits(t,all[ri])-mean)+K.day*(2*hu(sd,ri,hs(id),401)-1); });
  var by=entry.slice().sort(function(a,b){ return (raw[b]-raw[a])||(ix(a)-ix(b)); }), f={}; by.forEach(function(id,k){ f[id]=Math.round(1000*k/Math.max(1,n-1))/1000; });
  /* today's order: the real strength's place and the form */
  var real=G.o.war&&G.o.war.real, wr=Math.min(0.95,(real&&(rl?B.FEW.RL.DFR:B.FEW.DFR)[real]||0)*(rl?B.FEW.RL.WRQ:(B.FEW.WRQ||1))), rt={}; entry.forEach(function(id){ rt[id]=S.ratingOf(G,id); });
  var q0=entry.slice().sort(function(a,b){ return (rt[b]-rt[a])||(ix(a)-ix(b)); }), sc={}; q0.forEach(function(id,k){ sc[id]=wr*k/Math.max(1,n-1)+(1-wr)*f[id]; });
  var ord=q0.slice().sort(function(a,b){ return (sc[a]-sc[b])||(ix(a)-ix(b)); }), u={}, rk={}; ord.forEach(function(id,k){ u[id]=k/Math.max(1,n-1); rk[id]=k; });
  /* the round's lap */
  var cls=B.classOf(G.series,F.finals.kind), spr=B.FEW.spr[cls], lapS=Rd.nightLap(cal)||Rd.lapTime(G.series,G.year,cal), lp=1e9, base;
  for(i=0;i<F.finals.races;i++) lp=Math.min(lp,Rd.raceInfo(F,F.finals.kind,i,G.o,lapS,G.year,cal).lap);   /* (two motos of one day can have different researched laps: the quicker one) */
  base=lp*B.paceOf(G.series,rl)*(K.pole[G.series]||K.pole.sx)*1000;
  var old=G.year<2007, ses=old?["Practice 1","Practice 2"]:["Qualifying 1","Qualifying 2"], sh=(2*hu(sd,ri,3,402)-1)*K.shift, used={};
  function lap(x,luck,s){ var t=Math.round(base*(1+x+luck+(s===1?Math.max(0,sh):Math.max(0,-sh)))); while(used[t]) t++; used[t]=1; return t; }   /* (every time its own thousandth) */
  function row(id,x,h){   /* two sessions; one of them can be lost to a crash */
    if(G.o.r2==="on") x+=(K.q2[G.series==='mx'?'mx':'sx'])*(2*hu(sd,ri*4+5,h,407)-1)*(0.4+1.2*hu(sd,ri*4+6,h,408));   /* (race realism, second pass: the sessions do not show the race's order to the place: a man is quick in one, tight in the other) */
    var c1=hu(sd,ri*4+1,h,403)<K.crash, c2=!c1&&hu(sd,ri*4+2,h,403)<K.crash, l1=K.luck*hu(sd,ri*4+1,h,404), l2=K.luck*hu(sd,ri*4+2,h,404);
    if(c1||c2) x+=K.sore[0]+(K.sore[1]-K.sore[0])*hu(sd,ri*4+3,h,406);
    var t1=c1?null:lap(x,l1,0), t2=c2?null:lap(x,l2,1);
    return {t1:t1,t2:t2,best:Math.min(t1==null?1e12:t1,t2==null?1e12:t2),note:c1||c2?"crashed in "+ses[c1?0:1].toLowerCase():""};
  }
  var dy=null; if(MX.Craft){ dy={}; entry.forEach(function(id){ dy[id]=MX.Craft.day(G,id); }); }   /* number 39: the form of the day (racecraft.js): the times show it, every race of the round has it */
  var rows=ord.map(function(id){ var R=G.riders[id], r=row(id,(rl?lin(RQ[G.series==='mx'?'mx':'sx'],rk[id]):K.half*lin(spr,u[id]))+(dy?K.half*dy[id][0]/1e5:0),hs(id));
    return {id:id,name:R.name,plate:R.plate,bike:R.bike||"",town:R.kind==="privateer"?homeOf(G,id):"",human:R.kind==="human",extra:false,t1:r.t1,t2:r.t2,best:r.best,gap:0,place:0,in:true,prov:false,note:r.note}; });
  /* the cut: every rider of the program who is not a person makes it; the locals are all slower than the last of them */
  var bubble=0; rows.forEach(function(r){ if(!r.human&&r.best>bubble) bubble=r.best; });
  if(!bubble) rows.forEach(function(r){ if(r.best>bubble) bubble=r.best; });
  var ex=locals(G,cal,ri,sd), over=bubble/base-1;
  ex.forEach(function(e,k){ var x=over+0.0008+0.030*Math.pow((k+hu(sd,ri,k,405))/ex.length,1.3), r=row(e.id,x,hs(e.id));
    rows.push({id:e.id,name:e.name,plate:e.plate,bike:e.bike,town:e.town,human:false,extra:true,t1:r.t1,t2:r.t2,best:r.best,gap:0,place:0,in:false,prov:false,note:r.note}); });
  rows.forEach(function(r){ if(r.human&&r.best>bubble){ r.in=false; r.prov=true; } });
  rows.sort(function(a,b){ return a.best-b.best; });
  rows.forEach(function(r,k){ r.place=k+1; r.gap=r.best-rows[0].best; });
  var cut=rows.filter(function(r){ return r.in; }).length;
  var q={v:1,ri:ri,city:cal.city||cal.venue||"",venue:cal.venue||"",title:old?"Timed practice":"Qualifying",ses:ses,kind:kd.words,cut:cut,bubble:bubble,best:rows[0].id,n:n,rows:rows,f:f}; if(dy) q.dy=dy;
  var keep={}; for(i in (G.ql||{})) if(+i!==ri) keep[i]={ri:+i,best:G.ql[i].best}; keep[ri]=q; G.ql=keep;   /* (an older round keeps only who was fastest: the save stays small) */
  return q;
}
/* his form for the round under way (0 = the best today); null when there is none (off, an old save) */
function form(G,id){ var q=on(G)&&G.ql&&G.ql[G.ri]; return q&&q.f&&q.f[id]!=null?q.f[id]:null; }
function rowOf(q,id){ if(q&&q.rows) for(var i=0;i<q.rows.length;i++) if(q.rows[i].id===id) return q.rows[i]; return null; }
/* the riders who race today, the fastest first (everybody through by time, and a person's provisional start) */
function racers(q){ return q&&q.rows?q.rows.filter(function(r){ return !r.extra; }):[]; }

/* ---------------- what is known about a rider: the last results, the best in this city ---------------- */
function last(G,id,n){ var out=[], R=(G&&G.results)||[]; for(var i=R.length-1;i>=0&&out.length<(n||3);i--){ var p=R[i].cls.indexOf(id); if(p>=0) out.push({city:R[i].city||R[i].venue,place:p+1}); } return out; }
/* the best overall result in this city: this season's earlier visit, a person's own seasons before (G.carry.here), a real rider's real wins there before this year (data/history.js); null = nothing known */
function track(G,id){
  var c=G.cal[Math.min(G.ri,G.cal.length-1)], city=c.city||c.venue, R=G.riders[id], best=null;
  function take(p,y){ if(p>0&&(!best||p<best.place||(p===best.place&&y>best.year))) best={place:p,year:y}; }
  (G.results||[]).forEach(function(r){ if((r.city||r.venue)===city){ var p=r.cls.indexOf(id); if(p>=0) take(p+1,G.year); } });
  var hr=G.carry&&G.carry.here&&G.carry.here[id]&&G.carry.here[id][G.series+"|"+city]; if(hr) take(hr[0],hr[1]);
  var H=G.tier?null:g.MXWarHistory; if(H&&H.names&&R&&R.kind==="pro"){ var ni=H.names[low(R.name)], ci=H.s?H.s.indexOf(city):-1;
    if(ni!=null&&ci>=0) for(var i=0;i<H.rounds.length;i++){ var x=H.rounds[i], se=H.seasons[x[0]]; if(x[4]===ni&&x[3]===ci&&se&&se[1]===G.series&&se[2]<G.year) take(1,se[2]); } }
  return best;
}
function ord(n){ var t=n%100; return n+((t>=11&&t<=13)?"th":(["th","st","nd","rd"][n%10]||"th")); }
/* one plain line under a rider's name ("" = nothing yet): the solo page and the Party say the same words */
function story(G,id){
  var L=last(G,id,3), T=track(G,id), a=[];
  if(L.length) a.push((L.length>1?"Last "+L.length+": ":"Last race: ")+L.map(function(x){ return ord(x.place); }).join(", "));
  if(T) a.push(T.place===1?"Won here in "+T.year:"Best here: "+ord(T.place)+(T.year!==G.year?" ("+T.year+")":""));
  return a.join(" · ");
}
function fmt(ms){ var T=TM(); if(ms==null) return ""; if(T&&T.fmtLap) return T.fmtLap(ms/1000); var s=ms/1000, m=Math.floor(s/60), r=(s-m*60).toFixed(3); return m?m+":"+(r.length<6?"0":"")+r:r; }

MX.Quali={K:K,on:on,ensure:ensure,build:build,form:form,rowOf:rowOf,racers:racers,last:last,track:track,story:story,fmt:fmt,ord:ord,kindOf:kindOf,tasteOf:tasteOf,seedOf:seedOf,hu:hu,hs:hs,FIRST:FIRST,LAST:LAST,TOWNS:TOWNS};
if(typeof module!=="undefined"&&module.exports) module.exports=MX.Quali;
})(typeof window!=="undefined"?window:globalThis);
