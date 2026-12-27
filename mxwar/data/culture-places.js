/* Motocross War: THE CULTURE OF THE PLACES (the owner, 2026-12-27: "Do research on the culture of each track"). What a visitor knows about the twelve outdoor places and the six stadiums before the race, and how the minutes
   before the race show it: only what is public (where the place is, what its ground, hills, trees and weather are like, that fans camp in its fields, which weekend its round falls on) - nothing about private people,
   nothing drunk, nothing said by anybody real. Plain script (ES5). MXWar.CulturePlaces = { out: {id: place}, stad: {key: place}, pick(venue, city) -> place | null, line(place, key, date) -> text | null }.
   place.mix = the share of each kind of pitch on the camp road (home, trailer, toy, pickup, van, tents); place.fl = which flags fly (us, mxw = the state's own since 2026-12-27 (r3d-marks.js campFlag), chk, send, brap, wide); place.fire / grill / kid / dog / sofa = how much of each
   (0..1); place.cl = the colours of the cloth: warm, cool, earth; place.cap = the little words over the picture, by kind of shot (camp, fire, kids, fans, pits, land, gate): the first that fits the date is used.
   place.shots = the kinds of shot the place likes (the others are filled in); place.view = what the "land" shot looks at: hill, firs, sand, peaks, farm, valley, desert, oaks. */
(function(g){
"use strict";
var MX=g.MXWar=g.MXWar||{};
if(MX.CulturePlaces) return;
var OUT={
  unadilla:{name:"Unadilla",where:"New Berlin, New York",view:"hill",cl:"warm",fire:0.8,grill:0.6,kid:1,dog:0.8,sofa:0.5,
    mix:{home:0.30,trailer:0.15,toy:0.16,pickup:0.17,van:0.08,tents:0.14},fl:{us:3,mxw:2,chk:2,send:2,brap:1,wide:1},
    cap:{camp:["Camping the whole weekend, in the fields round the track","The camp fields fill up for the weekend"],fire:["Fire rings and folding chairs"],kids:["Pit bikes on the camp road"],fans:["The fans along the fence"],pits:["The pits: bikes on stands, tyre warmers on"],land:["Hills and farm country on every side"],gate:["Down to the gate"]}},
  redbud:{name:"RedBud",where:"Buchanan, Michigan",view:"oaks",cl:"warm",fire:0.7,grill:0.7,kid:1,dog:0.7,sofa:0.2,
    mix:{home:0.25,trailer:0.2,toy:0.12,pickup:0.2,van:0.08,tents:0.15},fl:{us:5,mxw:2,chk:2,send:1,brap:1,wide:1},
    cap:{camp:["The camp fields round RedBud","A round that often falls on the Fourth of July weekend"],fire:["Fire rings and folding chairs"],kids:["Pit bikes on the camp road"],fans:["The fans along the fence"],pits:["The pits: bikes on stands, tyre warmers on"],land:["Michigan oaks and sandy farm country"],gate:["Down to the gate"]},
    july4:"Fourth of July weekend at RedBud"},
  southwick:{name:"The Wick 338",where:"Southwick, Massachusetts",view:"sand",cl:"earth",fire:0.8,grill:0.5,kid:0.8,dog:0.8,sofa:0.1,
    mix:{home:0.12,trailer:0.2,toy:0.12,pickup:0.3,van:0.1,tents:0.16},fl:{us:2,mxw:2,chk:2,send:1,brap:2,wide:1},
    cap:{camp:["Camping in the New England woods"],fire:["Fire rings under the pines"],kids:["Pit bikes in the sand lanes"],fans:["The fans on the banks"],pits:["The pits: the sand gets into everything"],land:["Sand country: the ground is deep sand"],gate:["Down to the gate"]}},
  washougal:{name:"Washougal",where:"Washougal, Washington",view:"firs",cl:"cool",fire:0.9,grill:0.4,kid:0.8,dog:1,sofa:0.1,
    mix:{home:0.12,trailer:0.2,toy:0.08,pickup:0.2,van:0.12,tents:0.28},fl:{us:2,mxw:2,chk:2,send:1,brap:1,wide:1},
    cap:{camp:["Tents and rain tarps under the firs"],fire:["Fire rings under the firs"],kids:["Pit bikes between the tents"],fans:["The fans on the hillside"],pits:["The pits under the firs"],land:["Tall firs close in the track"],gate:["Down to the gate"]}},
  buddscreek:{name:"Budds Creek",where:"Mechanicsville, Maryland",view:"hill",cl:"warm",fire:0.6,grill:0.8,kid:0.9,dog:0.7,sofa:0.3,
    mix:{home:0.14,trailer:0.22,toy:0.10,pickup:0.32,van:0.08,tents:0.14},fl:{us:3,mxw:4,chk:2,send:2,brap:1,wide:1},
    cap:{camp:["Pickups and trailers on the grass"],fire:["Grills and folding chairs"],kids:["Pit bikes on the camp road"],fans:["The fans on the hill"],pits:["The pits: bikes on stands"],land:["The hill, and the fans all over it"],gate:["Down to the gate"]}},
  thundervalley:{name:"Thunder Valley",where:"Lakewood, Colorado",view:"peaks",cl:"cool",fire:0.5,grill:0.6,kid:0.8,dog:0.8,sofa:0.1,
    mix:{home:0.16,trailer:0.14,toy:0.18,pickup:0.24,van:0.12,tents:0.16},fl:{us:2,mxw:3,chk:2,send:1,brap:1,wide:2},
    cap:{camp:["Campers' rigs on the high plains"],fire:["Grills and folding chairs"],kids:["Pit bikes on the camp road"],fans:["The fans along the fence"],pits:["The pits: tyre warmers on"],land:["Over a mile up: thin air, the mountains behind"],gate:["Down to the gate"]}},
  highpoint:{name:"High Point",where:"Mt. Morris, Pennsylvania",view:"hill",cl:"earth",fire:0.7,grill:0.6,kid:0.9,dog:0.7,sofa:0.2,
    mix:{home:0.14,trailer:0.2,toy:0.12,pickup:0.26,van:0.1,tents:0.18},fl:{us:3,mxw:2,chk:2,send:1,brap:1,wide:1},
    cap:{camp:["Campers on the mountain"],fire:["Fire rings and folding chairs"],kids:["Pit bikes on the camp road"],fans:["The fans on the slopes"],pits:["The pits on the hillside"],land:["A track laid on a mountainside"],gate:["Down to the gate"]}},
  springcreek:{name:"Spring Creek",where:"Millville, Minnesota",view:"farm",cl:"warm",fire:0.7,grill:0.7,kid:1,dog:0.8,sofa:0.3,
    mix:{home:0.2,trailer:0.2,toy:0.14,pickup:0.2,van:0.08,tents:0.18},fl:{us:3,mxw:2,chk:2,send:1,brap:1,wide:1},
    cap:{camp:["The camping fields in farm country"],fire:["Fire rings and folding chairs"],kids:["Pit bikes on the camp road"],fans:["The fans along the fence"],pits:["The pits: bikes on stands"],land:["Farm country and big sky"],gate:["Down to the gate"]}},
  ironman:{name:"Ironman",where:"Crawfordsville, Indiana",view:"farm",cl:"warm",fire:0.6,grill:0.7,kid:0.9,dog:0.7,sofa:0.2,
    mix:{home:0.2,trailer:0.22,toy:0.12,pickup:0.22,van:0.08,tents:0.16},fl:{us:3,mxw:2,chk:3,send:1,brap:1,wide:1},
    cap:{camp:["The camp fields behind the track"],fire:["Grills and folding chairs"],kids:["Pit bikes on the camp road"],fans:["The fans along the fence"],pits:["The pits: bikes on stands"],land:["Indiana farm fields all round"],gate:["Down to the gate"]}},
  hangtown:{name:"Prairie City",where:"Rancho Cordova, California",view:"oaks",cl:"earth",fire:0.2,grill:0.7,kid:0.7,dog:0.8,sofa:0.1,
    mix:{home:0.18,trailer:0.16,toy:0.2,pickup:0.22,van:0.12,tents:0.12},fl:{us:2,mxw:2,chk:2,send:2,brap:1,wide:2},
    cap:{camp:["Rigs in the dry grass"],fire:["Shade canopies and coolers"],kids:["Pit bikes in the dust"],fans:["The fans on the grassy banks"],pits:["The pits: shade and tyre warmers"],land:["Golden grass and oaks, the Sacramento heat"],gate:["Down to the gate"]}},
  glenhelen:{name:"Glen Helen",where:"San Bernardino, California",view:"desert",cl:"earth",fire:0.2,grill:0.7,kid:0.7,dog:0.7,sofa:0.1,
    mix:{home:0.2,trailer:0.16,toy:0.22,pickup:0.22,van:0.1,tents:0.1},fl:{us:2,mxw:2,chk:2,send:2,brap:1,wide:2},
    cap:{camp:["Rigs and canopies on the dry ground"],fire:["Shade canopies and coolers"],kids:["Pit bikes in the dust"],fans:["The fans on the hillsides"],pits:["The pits: shade and tyre warmers"],land:["Dry hills above the Inland Empire"],gate:["Down to the gate"]}},
  foxraceway:{name:"Fox Raceway",where:"Pala, California",view:"valley",cl:"warm",fire:0.2,grill:0.7,kid:0.7,dog:0.8,sofa:0.1,
    mix:{home:0.2,trailer:0.16,toy:0.2,pickup:0.22,van:0.1,tents:0.12},fl:{us:2,mxw:2,chk:2,send:2,brap:1,wide:2},
    cap:{camp:["Rigs and canopies in the valley"],fire:["Shade canopies and coolers"],kids:["Pit bikes in the dust"],fans:["The fans on the banks"],pits:["The pits: shade and tyre warmers"],land:["A valley of dry hills and sun"],gate:["Down to the gate"]}}
};
/* the six stadiums that come up most: what the lot outside and the show inside are known for (public: the Saturday before the race the lots fill, riders are introduced one by one, the lights go down) */
var STAD={
  anaheim:{name:"Anaheim",where:"California",lot:"warm",fire:0,cap:{lot:["The parking lot: the party before the gates open"],show:["The lights go down"],intro:["The riders, one by one"]}},
  glendale:{name:"Glendale",where:"Arizona",lot:"warm",cap:{lot:["The lot outside, an hour before the gates"],show:["The lights go down"],intro:["The riders, one by one"]}},
  oakland:{name:"Oakland",where:"California",lot:"cool",cap:{lot:["Tailgates in the Bay Area chill"],show:["The lights go down"],intro:["The riders, one by one"]}},
  arlington:{name:"Arlington",where:"Texas",lot:"warm",cap:{lot:["Texas tailgates before the gates"],show:["The lights go down"],intro:["The riders, one by one"]}},
  indianapolis:{name:"Indianapolis",where:"Indiana",lot:"cool",cap:{lot:["The lot outside the stadium"],show:["The lights go down"],intro:["The riders, one by one"]}},
  saltlake:{name:"Salt Lake City",where:"Utah",lot:"cool",cap:{lot:["The lot outside, the mountains behind"],show:["The lights go down"],intro:["The riders, one by one"]}}
};
function norm(s){ return String(s||"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim(); }
var NAMES={ "unadilla":"unadilla","new berlin":"unadilla","redbud":"redbud","red bud":"redbud","buchanan":"redbud","wick":"southwick","338":"southwick","southwick":"southwick","washougal":"washougal","budds creek":"buddscreek","mechanicsville":"buddscreek","thunder valley":"thundervalley","lakewood":"thundervalley","high point":"highpoint","mt morris":"highpoint","spring creek":"springcreek","millville":"springcreek","ironman":"ironman","crawfordsville":"ironman","prairie city":"hangtown","rancho cordova":"hangtown","glen helen":"glenhelen","san bernardino":"glenhelen","fox raceway":"foxraceway","pala":"foxraceway" };
var STADN={ "anaheim":"anaheim","angel stadium":"anaheim","glendale":"glendale","state farm":"glendale","oakland":"oakland","coliseum":"oakland","arlington":"arlington","at t stadium":"arlington","indianapolis":"indianapolis","lucas oil":"indianapolis","salt lake":"saltlake","rice eccles":"saltlake" };
function find(T,N,venue,city){ var s=norm(venue)+" | "+norm(city), k; for(k in N) if(s.indexOf(k)>=0) return {key:N[k],place:T[N[k]]}; return null; }
MX.CulturePlaces={out:OUT,stad:STAD,
  pick:function(venue,city){ var o=find(OUT,NAMES,venue,city)||find(STAD,STADN,venue,city); return o?o.place:null; },
  outKey:function(venue,city){ var o=find(OUT,NAMES,venue,city); return o?o.key:null; },
  stadKey:function(venue,city){ var o=find(STAD,STADN,venue,city); return o?o.key:null; },
  /* the words for one kind of shot; date = "2025-07-05": a round on the first weekend of July at RedBud says so */
  line:function(place,key,date,pickN){ if(key&&key.charAt(0)==="=") return key.slice(1);   /* (the flight's look at one of the place's own things brings its own words: marks.js cap) */
    if(!place||!place.cap) return null; var a=place.cap[key]; if(!a||!a.length) return null; var m=/^\d{4}-(\d\d)-(\d\d)/.exec(date||""); if(key==="camp"&&place.july4&&m&&+m[1]===7&&+m[2]<=8) return place.july4; return a[((pickN|0)%a.length+a.length)%a.length]; }
};
})(typeof window!=="undefined"?window:globalThis);
