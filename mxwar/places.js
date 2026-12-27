/* MOTOCROSS WAR - THE REAL PLACES (brief 121, number 22 of the CEO's list: "Doug Henry's infamous crash. Full throttle crash."): what the announcers know about the twelve real outdoor
   tracks the game draws (site.js). Pure data and small look-ups, no DOM, ES5. Node: module.exports = MXWar.Places; browser: window.MXWar.Places (load before announce.js; found lazily).
   THE RULES. Every fact is real and published (each one's source: BG_audit/games/mxwar/fix61/progress.md); a winner of a national named here is also the winner in the game's own season files
   (fix61/story61.js checks it). A fact is only told in a season AFTER the year it happened (y: strictly before the season's year; u: the last season it is told in, when a later fact takes its
   place). A real person's injury: short, respectful, only what everybody has read. announce.js says at most two of them in a race and never one twice in a season.
   A fact: { id, y (0 = no year to it), u, at:[a, b] (the share of the lap where the leader reaches the place it is about: it is said there), open:1 (may open the round), then:"id" (Hutch answers
   Wes's fact with this one), only:1 (said as that answer, or alone with its "nf" line), n:{slot: a real rider's name}, s:{slot: [caption, speech]}, L:["ROLE|tags|text"] }
     tags: fol = the line as the answer to the fact before it; nf = the line on its own. The slots {c125} {c250} {c500} are the classes as they are said.
   API: forVenue(venue) -> key | null; facts(key, year) -> the facts that can be told in that season; get(id); lines() -> the bank lines for announce.js, each tagged pl_<id>; list */
(function(g){
"use strict";
var MX=g.MXWar=g.MXWar||{};
if(MX.Places) return;
/* the venue's name in the season files (site.js uses the same names) -> the place */
var VENUES={"budds creek motocross park":"budds","redbud mx":"redbud","red bud track n trail":"redbud","unadilla mx":"unadilla","unadilla valley sports center":"unadilla","motocross 338":"southwick","moto x 338":"southwick",
  "the wick 338":"southwick","high point raceway":"highpoint","washougal mx park":"washougal","spring creek mx park":"springcreek","thunder valley motocross park":"thunder","prairie city svra":"hangtown",
  "prairie city ohv park":"hangtown","glen helen raceway":"glenhelen","ironman raceway":"ironman","fox raceway at pala":"pala","pala raceway":"pala",
  "daytona international speedway":"daytona","anaheim stadium":"anaheim","edison international field":"anaheim","angel stadium":"anaheim"};   /* (number 29) */
var P={
/* ---- Budds Creek, Maryland ---- */
budds:[
  {id:"bc_henry",y:1995,at:[0.145,0.235],then:"bc_back",s:{air:["2.8 seconds","two point eight seconds"]},L:[
    "C||That's Henry Hill. In 1995 Doug Henry went off it wide open and stayed in the air for {air}.",
    "C||Henry Hill. June of 1995, Doug Henry, full throttle off the top, and {air} in the air."]},
  {id:"bc_back",y:1998,only:1,n:{who:"Doug Henry"},L:[
    "A|fol|He broke his back that day. In 1998 he came back to this same track, won, and took the championship.",
    "A|fol|It broke his back. Three years later he won right here, and won the title too. That's the story I remember.",
    "A|nf|{who} broke his back on that hill in 1995. In 1998 he came back here and won."]},
  {id:"bc_96",y:1996,u:1998,only:1,L:[
    "A|fol|He broke his back that day, and the next year he was racing again. That's a tough man."]},
  {id:"bc_bowl",y:0,open:1,L:[
    "C||This place is a natural amphitheater. From the hill you can see almost the whole track.",
    "A||Budds Creek is a natural bowl. The people up on that hill see nearly all of the track."]},
  {id:"bc_mxon",y:2007,open:1,L:[
    "C||Team USA won the Motocross of Nations right here at Budds Creek, in 2007.",
    "A||The Motocross of Nations came here in 2007, and Team USA won it at home."]},
  {id:"bc_dc",y:0,open:1,L:[
    "C||The nation's capital is about an hour from here. Down in this valley you would never know it."]}],
/* ---- RedBud, Michigan ---- */
redbud:[
  /* number 29 (the culture of the places): what the crowd and the calendar say */
  {id:"rb_july",y:1978,open:1,L:[
    "C||RedBud is the Fourth of July national. It has been, most years, since 1978.",
    "A||The Fourth of July weekend belongs to this race. The whole region comes to it."]},
  {id:"rb_crowd",y:1978,open:1,L:[
    "A||This is the biggest crowd in American motocross. Ask the riders, and the fans are what they remember."]},
  {id:"rb_leap",y:1991,at:[0.485,0.58],then:"rb_clear",n:{who:"Mike LaRocco"},L:[
    "C||There it is, LaRocco's Leap: 120 feet, uphill, named for {who}.",
    "C||LaRocco's Leap, named for {who}. 120 feet from takeoff to landing, and it goes uphill."]},
  {id:"rb_clear",y:1991,only:1,n:{who:"Mike LaRocco"},L:[
    "A|fol|And he was the first man to clear it. On a {c125}.",
    "A|fol|He was the first one over it, too, and he did it on a {c125}.",
    "A|nf|{who} was the first man to clear LaRocco's Leap, and he did it on a {c125}."]},
  {id:"rb_first",y:1974,open:1,n:{who:"Mike Hartwig"},L:[
    "C||The first national at RedBud was in 1974, and a Michigan rider won it: {who}.",
    "A||A home-state rider won the first national here, back in 1974: {who}, from Michigan."]},
  {id:"rb_call",y:2010,L:[
    "C||Listen to the hills. Somebody yells RedBud, and everybody yells it right back.",
    "A||You hear that call here all weekend: RedBud! And the whole hillside answers."]},
  {id:"rb_name",y:0,open:1,L:[
    "C||The name comes from the road out front: Red Bud Trail."]},
  {id:"rb_mxon18",y:2018,u:2022,open:1,L:[
    "C||The Motocross of Nations was held here in 2018, and France won it."]},
  {id:"rb_mxon22",y:2022,open:1,L:[
    "C||Team USA won the Motocross of Nations right here at RedBud, in 2022.",
    "A||The Motocross of Nations was here in 2022, and Team USA won it at home."]}],
/* ---- Unadilla, New York ---- */
unadilla:[
  {id:"un_farm",y:1969,open:1,L:[
    "C||This was a dairy farm once. They have raced motorcycles on it since 1969.",
    "A||It used to be a dairy farm. The racing started here in 1969."]},
  {id:"un_nations",y:1987,open:1,L:[
    "C||The first Motocross of Nations ever held in America was right here, in 1987.",
    "A||In 1987 the Motocross of Nations came to America for the first time, and it came to Unadilla."]},
  {id:"un_gp",y:1992,open:1,L:[
    "C||From 1978 to 1992 the United States Grand Prix for the {c250} class was right here.",
    "A||The best in the world used to come here every year: the {c250} Grand Prix, from 1978 to 1992."]},
  {id:"un_name",y:0,open:1,L:[
    "C||Unadilla is an Iroquois name. It means the place of meeting.",
    "A||The name is Iroquois. Unadilla: the place of meeting."]},
  {id:"un_cavity",y:0,L:[
    "C||Gravity Cavity has been part of this track from the beginning.",
    "A||Everybody who comes here knows Gravity Cavity: down one side of the hole, straight up the other."]}],
/* ---- Southwick, Massachusetts ---- */
southwick:[
  /* number 29 */
  {id:"sw_sand",y:1976,open:1,L:[
    "A||Southwick is the only sand track on the circuit. The ruts get deeper every moto.",
    "C||It is the only sand track in the series, and by the last moto it is all ruts and whoops."]},
  {id:"sw_first",y:1976,open:1,n:{who:"Pierre Karsmakers"},L:[
    "C||The first national here was in 1976. Pierre Karsmakers won it, his last win in America."]},
  {id:"sw_legion",y:0,open:1,s:{post:["338","three thirty-eight"]},L:[
    "C||American Legion Post {post} is right next door. Its members cut this track out of the woods.",
    "A||The members of the Legion post next door, number {post}, cleared these woods and built this track."]},
  {id:"sw_eight",y:2007,open:1,n:{who:"Ricky Carmichael"},L:[
    "C||{who} won here eight years in a row, from 2000 to 2007.",
    "A||Eight straight wins in this sand for {who}, 2000 through 2007. Think about that."]},
  {id:"sw_dowd",y:1998,n:{who:"John Dowd"},L:[
    "C||{who}, from Chicopee, just up the road, won here in 1997 and again in 1998.",
    "A||The home crowd got its man here: {who}, from Chicopee, the winner in 1997 and 1998."]},
  {id:"sw_back",y:2016,open:1,L:[
    "C||Southwick lost its national after 2013. In 2016 the race came back."]}],
/* ---- High Point, Pennsylvania ---- */
highpoint:[
  /* number 29 */
  {id:"hp_bowl",y:1977,open:1,L:[
    "A||High Point is a bowl of green hills. From almost anywhere on the grass you can see nearly the whole track.",
    "C||The fans sit on the green slopes all around this bowl, and they can see almost every corner."]},
  {id:"hp_rc",y:2008,n:{who:"Ricky Carmichael"},L:[
    "C||Ricky Carmichael won every big-class national at this track from 2002 through 2007."]},
  {id:"hp_farm",y:1977,open:1,L:[
    "C||This was the Holbert family's farm. The race track opened in 1977.",
    "A||Two brothers named Holbert wanted a race track on their farm. It opened in 1977."]},
  {id:"hp_hare",y:1979,open:1,L:[
    "C||The very first national hare scramble was held at this track, in 1979."]},
  {id:"hp_maico",y:1977,L:[
    "A||A factory team visiting from Europe helped lay this track out, back in the seventies.",
    "C||A visiting factory team from Europe had a hand in the design of this track, back in the seventies."]},
  {id:"hp_henry",y:1995,n:{who:"Doug Henry"},L:[
    "C||{who} took his first win in the big class right here, in 1995.",
    "A||This is where {who} won in the big class for the first time. That was 1995."]}],
/* ---- Washougal, Washington ---- */
washougal:[
  /* number 29 */
  {id:"wa_shade",y:1980,open:1,L:[
    "A||Look at the shadows from those firs late in the day. The track is hard to read in there.",
    "C||The tall firs throw long dark shadows across the track in the late motos."]},
  {id:"wa_fence",y:1980,open:1,L:[
    "C||At Washougal the fans stand right at the fence, and they get peppered with roost."]},
  {id:"wa_volcano",y:1980,open:1,L:[
    "C||The first national here was in July of 1980, seven weeks after Mount Saint Helens erupted.",
    "A||Mount Saint Helens erupted in May of 1980. Seven weeks later they ran the first national here."]},
  {id:"wa_sun",y:1980,open:1,n:{who:"Chuck Sun"},L:[
    "C||{who}, from Oregon, won the {c500} class at the first national here, in 1980."]},
  {id:"wa_hill",y:0,at:[0.28,0.44],L:[
    "C||The famous climb at this track is called Horsepower Hill.",
    "A||Horsepower Hill is the climb everybody talks about here. You find out what your engine has."]},
  {id:"wa_rv",y:2013,n:{who:"Ryan Villopoto"},L:[
    "C||{who} is from this state, and he won here in 2013.",
    "A||They had a home winner here in 2013: {who}, from Washington."]},
  {id:"wa_river",y:0,open:1,L:[
    "C||The Columbia River runs along the bottom of this mountain, and the fir trees go all the way up.",
    "A||Fir trees everywhere, and the Columbia River down below. It's one of the prettiest places we race."]}],
/* ---- Spring Creek, Millville, Minnesota ---- */
springcreek:[
  /* number 29 */
  {id:"sc_monster",y:1995,u:2010,open:1,L:[
    "C||That is the Whoop Monster, in tattered camouflage, standing at the whoops. He hands toy bikes to the kids.",
    "A||The Whoop Monster stands right in the whoops, and he gives out toy bikes and stuffed animals."]},
  {id:"sc_climb",y:1976,open:1,L:[
    "C||This place started with a hill climb in 1967. The motocross track came in 1976.",
    "A||It was a hill climb first, in 1967. They built the motocross track in 1976."]},
  {id:"sc_family",y:2013,open:1,L:[
    "C||The Martin family bought this track in 1987. Two of the sons, Alex and Jeremy, grew up here and raced this national."]},
  {id:"sc_jm1",y:2014,u:2021,n:{who:"Jeremy Martin"},L:[
    "C||{who} won the {c250} class here in 2014, at his own family's track."]},
  {id:"sc_jm3",y:2021,n:{who:"Jeremy Martin"},L:[
    "C||{who} won the {c250} class at his own family's track three times: 2014, 2016 and 2021.",
    "A||Imagine winning at home. {who} did it here in the {c250} class in 2014, 2016 and 2021."]},
  {id:"sc_mount",y:2010,at:[0.66,0.80],L:[
    "C||The big hill at this track is Mount Martin. The Martin family runs the place.",
    "A||Mount Martin is the big one here. It's long, it's steep, and there is no hiding on it."]}],
/* ---- Thunder Valley, Lakewood, Colorado ---- */
thunder:[
  {id:"tv_first",y:2005,open:1,n:{who:"Ricky Carmichael"},L:[
    "C||The first national here was in 2005, and {who} won it."]},
  {id:"tv_night",y:2008,open:1,L:[
    "C||In 2008 they ran this national at night, under the lights. That had never been done before.",
    "A||The first outdoor national ever run at night was right here, in 2008."]},
  {id:"tv_fuel",y:2008,L:[
    "C||In the first years here it was so hot and so high up that the fuel boiled in the bikes.",
    "A||The heat and the altitude used to make the fuel boil here. That's how hard this place was on a bike."]},
  {id:"tv_high",y:0,open:1,L:[
    "C||We are more than six thousand feet above the sea at this track.",
    "A||Six thousand feet up, the air is thin, and every engine here loses some power."]},
  {id:"tv_tomac",y:2018,n:{who:"Eli Tomac"},L:[
    "C||{who} is from Colorado, and he won here in 2018."]}],
/* ---- Hangtown, California ---- */
hangtown:[
  {id:"ht_name",y:1969,open:1,L:[
    "C||Hangtown is what they called Placerville in the Gold Rush. This race started out there, in 1969.",
    "A||The name is from the Gold Rush. Placerville was Hangtown then, and the first race was near there, in 1969."]},
  {id:"ht_moved",y:1979,open:1,L:[
    "C||This race moved to Prairie City in 1979, and it has stayed here ever since."]},
  {id:"ht_club",y:0,open:1,L:[
    "C||A motorcycle club puts this race on: the Dirt Diggers North.",
    "A||This one is run by a motorcycle club, the Dirt Diggers North. They're volunteers."]},
  {id:"ht_wood",y:1978,L:[
    "C||In the seventies people called this race the Woodstock of motocross."]},
  {id:"ht_old",y:2010,open:1,L:[
    "C||There is no older race in this series than Hangtown."]}],
/* ---- Ironman, Crawfordsville, Indiana ---- */
ironman:[
  {id:"im_first",y:2014,open:1,n:{who:"Ken Roczen"},L:[
    "C||The first national here was in 2014, and {who} won it."]},
  {id:"im_godzilla",y:2014,L:[
    "C||The giant uphill jump at this track has a name: Godzilla.",
    "A||They call the big uphill jump here Godzilla. You know it when you see it."]},
  {id:"im_herlings",y:2017,n:{who:"Jeffrey Herlings"},L:[
    "C||In 2017 {who} came over from the Netherlands, raced here, and won.",
    "A||{who} came all the way from the Netherlands in 2017, and he won this race."]},
  {id:"im_tomac",y:2021,open:1,n:{who:"Eli Tomac"},L:[
    "C||{who} won here three years in a row: 2019, 2020 and 2021."]},
  {id:"im_flat",y:0,open:1,L:[
    "A||From the road it looks like flat farmland. Then the ground drops away, and there's a race track down there.",
    "C||From the road you see flat Indiana farmland. Then the ground opens up, and the track is down inside it."]}],
/* ---- Glen Helen, California ---- */
glenhelen:[
  {id:"gh_helen",y:1999,at:[0.51,0.64],L:[
    "C||The big climb here is Mount Saint Helen. They built it in 1999.",
    "A||They built Mount Saint Helen in 1999. The track says no hill in motocross has been filmed more."]},
  {id:"gh_tall",y:2006,open:1,L:[
    "C||The first turn here has its own name: Talladega. It's a long, fast sweeper."]},
  {id:"gh_perfect",y:2008,open:1,n:{who:"James Stewart"},L:[
    "C||{who} began his perfect season right here, in 2008: 24 motos, 24 wins.",
    "A||In 2008 {who} won all 24 motos of the season, and it started at this track."]},
  {id:"gh_vets",y:1992,open:1,L:[
    "C||The veterans have held their world championship at this track since 1992."]}],
/* ---- Pala, California ---- */
pala:[
  {id:"pa_finale",y:2010,open:1,L:[
    "C||The first national here was in 2010, and it was the last round of that season."]},
  {id:"pa_land",y:2010,open:1,L:[
    "C||The Pala Band of Mission Indians helped open this track. We're on their land.",
    "A||This is the land of the Pala Band of Mission Indians, and they helped open this track."]},
  {id:"pa_dungey",y:2011,open:1,n:{who:"Ryan Dungey"},L:[
    "C||{who} won here in 2010 and again in 2011."]},
  {id:"pa_diego",y:2010,L:[
    "A||The San Diego area went decades without a national, until this track got one in 2010.",
    "C||Before this track got a national in 2010, the San Diego area had gone decades without one."]},
  {id:"pa_tomac",y:2019,n:{who:"Eli Tomac"},L:[
    "C||The nationals came back to Pala in 2019, and {who} won that day."]}],
/* ---- number 29: two supercross places ---- */
daytona:[
  {id:"dy_week",y:1971,open:1,L:[
    "C||Racing here goes back to 1971. That is three years before there was a supercross championship.",
    "A||Daytona is part of Bike Week, in March. The track is cut into the infield of the big speedway."]},
  {id:"dy_rough",y:1985,L:[
    "A||Daytona is rough and sandy. It has always been the roughest track of the year."]},
  {id:"dy_start",y:1990,open:1,L:[
    "C||They say supercross starts at Daytona. Most years the leader after this race has won the title."]}],
anaheim:[
  {id:"an_open",y:1999,open:1,L:[
    "C||Anaheim is where the year starts. No other stadium has hosted more openers.",
    "A||Everybody marks this one on the calendar. It is where the season begins."]},
  {id:"an_base",y:1976,open:1,L:[
    "C||This is a baseball park. They build the whole track right on the field."]},
  {id:"an_86",y:1987,L:[
    "A||The race everybody brings up here is 1986. David Bailey and Rick Johnson, with the lead changing hands again and again."]}]
};
var BY={}, k;
for(k in P) P[k].forEach(function(f){ f.place=k; BY[f.id]=f; });
function norm(s){ return String(s||"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim(); }
function forVenue(v){ return VENUES[norm(v)]||null; }
/* the facts that can be told in a season of that year: what had happened before it (never the season's own year) */
function facts(key,year){ return (P[key]||[]).filter(function(f){ return f.y<+year&&(f.u==null||+year<=f.u); }); }
function lines(){ var out=[]; for(var p in P) P[p].forEach(function(f){ f.L.forEach(function(t){ var a=t.split("|"); out.push(a[0]+"|pl_"+f.id+(a[1]?" "+a[1]:"")+"|"+a.slice(2).join("|")); }); }); return out; }
MX.Places={forVenue:forVenue,facts:facts,get:function(id){ return BY[id]||null; },lines:lines,list:P,venues:VENUES};
if(typeof module!=="undefined"&&module.exports) module.exports=MX.Places;
})(typeof window!=="undefined"?window:globalThis);
