/* MOTOCROSS WAR 3D - THE MARKS OF THE PLACES (number 29, the CEO 2026-12-25: "Do research on the culture of each track"): one row per real place and the things that stand there, with the years they stand.
   Pure data (an ES module; r3d-marks.js draws it into the outdoor world). Every row is a published fact from BG_audit/games/mxwar/culture/tracks (sure 3, or sure 2 checked a second time); the pictures
   are our own: plain boards, flags, bales, tyres, a silo. No company, no logo. Names are only the places' own names.
   A mark: { t: kind, from, to (years it stands), at: where on the lap, d: metres along from there, off: metres outside the fence, r: the board's picture on the sheet, ... }
   at: "fin" (the finish line, d metres along the lap; negative = before it) | "share" (n = the share of the lap, as places.js says it) | "jump" (the biggest jump of the lap, d from its lip) |
       "whoops" (the middle of the first row of whoops) | "gate" (behind the start gate) | "hall" (the biggest traced building of the real place)
   t: "sign" (a board on two posts) | "bunting" (a string of pennants over the fence, n spans) | "flags" (n small flags; no colour = the stars and stripes) | "tyres" (white painted tyre stacks on the
      inside of the n sharpest corners) | "silo" (beside the traced barns) | "bales" (n round bales in the fields) | "collage" (a big board) | "monster" (the Whoop Monster) | "pole" (a tall flag pole)
   (2026-12-27, "Every track has its own culture") t: "state" (the state's flag between two stars and stripes on tall poles, ahead of the gate) | "name" (the place's name on a big board ahead of the gate,
      across from the flags) | "food" (the menu over the food trailer: food = its two dishes, the region's own) | "sign" with txt (a board painted with these words: sty "park" / "ply" / "white" / the
      weathered board, bg, fg, o = its colours, s = the letters' size); st:1 on "flags" = every third one the state's. at: also "valley" (the land's deepest hollow on the lap) and "climb" (its steepest climb).
      cap = the words over the flight's picture of it (r3d-flight.js), pri = how much the flight wants it (2 first). The dishes are what the region is known for (any cookbook of the state), not a stall's menu. */
export const MARKS={
  /* RedBud: the national is on the Independence Day weekend (sure 3); LaRocco's Leap is the biggest jump of the lap (sure 3); the long RED BUUUD (sure 2, places.js) */
  redbud:[
    {t:"bunting",from:1978,at:"fin",d:-95,n:7,off:3.2},
    {t:"bunting",from:1978,at:"fin",d:20,n:5,off:3.2,side:-1},
    {t:"flags",from:1978,at:"fin",d:-60,n:9,off:5.5,st:1},
    {t:"sign",from:1991,at:"jump",d:-14,off:3.4,r:"leap",w:7.4,h:2.3,cap:"LaRocco's Leap, the big one",pri:2},
    {t:"sign",from:1985,at:"fin",d:-135,off:4.4,r:"redbud",w:7.4,h:2.2,cap:"Somebody yells RedBud, the hill yells it back",pri:1},
    {t:"state",from:1978,cap:"Michigan's flag beside the stars and stripes"},
    {t:"food",from:1978,food:["CHERRY PIE","CONEY DOGS"],cap:"Cherry pie and coney dogs: Michigan food",pri:2}],
  /* Unadilla: a dairy farm in a valley (sure 2, places.js: "a dairy farm once"): a silo beside the barns and round bales in the fields; Gravity Cavity, the hollow fans line (places.js un_cavity), and the
     steep climb they call The Wall; the name is Iroquois (places.js un_name) */
  unadilla:[
    {t:"silo",from:1969},
    {t:"bales",from:1969,n:16},
    {t:"sign",from:2000,at:"valley",n:0.5,off:3.8,r:"cavity",txt:"GRAVITY CAVITY",bg:"#2d4f86",o:"#0b1a33",s:16,w:7.6,h:1.6,cap:"Gravity Cavity: down one side, straight up the other",pri:2},
    {t:"sign",from:2000,at:"climb",d:12,off:3.6,r:"wall",txt:"THE WALL",bg:"#6a1f1c",o:"#240806",s:21,w:6.2,h:1.6,cap:"The Wall: the steepest climb of the lap",pri:2},
    {t:"name",from:1969,r:"uname",txt:"UNADILLA",sty:"park",bg:"#2c3d2a",s:24,cap:"Unadilla: an Iroquois name, the place of meeting"},
    {t:"state",from:1969,cap:"New York's flag beside the stars and stripes"},
    {t:"food",from:1969,food:["SPIEDIES","SALT POTATOES"],cap:"Spiedies and salt potatoes: upstate New York food",pri:2}],
  /* Budds Creek: Henry Hill (sure 3); white painted tyres marked the corners in the early years (sure 2) */
  budds:[
    {t:"sign",from:1996,at:"share",n:0.18,off:3.6,r:"henry",w:7.4,h:2.3,cap:"Henry Hill, Doug Henry's hill since 1995",pri:2},
    {t:"tyres",from:1989,to:1995,n:6},
    {t:"flags",from:1989,at:"fin",d:-70,n:8,off:5.5,st:1},
    {t:"name",from:1989,r:"bname",txt:"BUDDS CREEK",sty:"park",bg:"#2a3a4a",s:20,cap:"Budds Creek, in the woods of southern Maryland"},
    {t:"state",from:1989,cap:"Maryland's flag beside the stars and stripes"},
    {t:"food",from:1989,food:["CRAB CAKES","PIT BEEF"],cap:"Crab cakes and pit beef: Maryland food",pri:2}],
  /* High Point: the name sign (the plywood letters, sure 2) at the start; from 2021 a big collage behind the gate (sure 2); the fans' green slopes are the ground itself */
  highpoint:[
    {t:"sign",from:1977,at:"gate",d:-26,off:7,r:"hp",w:6.4,h:1.9},
    /* (N7: the 2021 collage board is out until it has a sharp picture) */
    {t:"state",from:1977,cap:"Pennsylvania's flag beside the stars and stripes"},
    {t:"food",from:1977,food:["PIEROGIES","HALUSKI"],cap:"Pierogies and haluski: western Pennsylvania food",pri:2}],
  /* Southwick: the Legion post behind the track (sure 2): its flag pole and its sign at the biggest building */
  southwick:[
    {t:"pole",from:1976,at:"hall"},
    {t:"sign",from:1976,at:"hall",r:"post338",w:5.4,h:1.6,cap:"The Legion post the track was cut behind",pri:2},
    {t:"state",from:1976,cap:"Massachusetts' flag beside the stars and stripes"},
    {t:"food",from:1976,food:["FRIED DOUGH","CLAM CHOWDER"],cap:"Fried dough and clam chowder: New England food",pri:2}],
  /* Washougal: the climb everybody talks about (places.js) */
  washougal:[
    {t:"sign",from:1980,at:"share",n:0.36,off:3.6,r:"hill",w:7.4,h:2.3,cap:"Horsepower Hill: you find out what your engine has",pri:2},
    {t:"name",from:1980,r:"wname",txt:"WASHOUGAL",sty:"park",bg:"#23402c",s:24,cap:"Washougal: firs all the way up, the Columbia below"},
    {t:"state",from:1980,cap:"Washington's flag beside the stars and stripes"},
    {t:"food",from:1980,food:["SMOKED SALMON","ESPRESSO"],cap:"Smoked salmon and espresso: Northwest food",pri:2}],
  /* Spring Creek: the Whoop Monster at the whoops, 1995 to 2010 (sure 2, a second source: the Star Tribune); Mount Martin, the big hill (places.js sc_mount, from 2010) */
  springcreek:[
    {t:"monster",from:1995,to:2010,at:"whoops"},
    {t:"sign",from:1995,to:2010,at:"whoops",d:-22,off:3.6,r:"whoop",w:7,h:2.2},
    {t:"sign",from:2010,at:"share",n:0.73,off:3.8,r:"mount",txt:"MOUNT MARTIN",bg:"#3c5a2a",o:"#101c08",s:18,w:7.4,h:1.7,cap:"Mount Martin: long, steep, no hiding on it",pri:2},
    {t:"name",from:1976,r:"sname",txt:"SPRING CREEK",sty:"park",bg:"#3a2e22",s:20,cap:"Spring Creek, in the river valley of Minnesota"},
    {t:"state",from:1976,cap:"Minnesota's flag beside the stars and stripes"},
    {t:"food",from:1976,food:["CHEESE CURDS","WALLEYE"],cap:"Cheese curds and walleye: Minnesota food",pri:2}],
  /* Thunder Valley: more than six thousand feet up in the foothills (places.js tv_high) */
  thunder:[
    {t:"name",from:2005,r:"tname",txt:"THUNDER VALLEY",sty:"park",bg:"#3a3430",s:17,cap:"Thunder Valley: six thousand feet up, thin air"},
    {t:"state",from:2005,cap:"Colorado's flag beside the stars and stripes",pri:2},
    {t:"food",from:2005,food:["GREEN CHILE","BISON BURGERS"],cap:"Green chile and bison burgers: Colorado food",pri:2}],
  /* Hangtown: the Gold Rush name of Placerville (places.js ht_name), Hangtown fry is that town's Gold Rush dish */
  hangtown:[
    {t:"name",from:1979,r:"hname",txt:"HANGTOWN",sty:"ply",s:24,cap:"Hangtown: the Gold Rush name of Placerville"},
    {t:"state",from:1979,cap:"California's bear flag beside the stars and stripes",pri:2},
    {t:"food",from:1979,food:["HANGTOWN FRY","TRI-TIP"],cap:"Hangtown fry, the Gold Rush dish, and tri-tip",pri:2}],
  /* Pala: the land of the Pala Band of Mission Indians (places.js pa_land) */
  pala:[
    {t:"name",from:2010,r:"pname",txt:"PALA",sty:"park",bg:"#5a3a24",s:26,cap:"Pala: the land of the Pala Band of Mission Indians"},
    {t:"state",from:2010,cap:"California's bear flag beside the stars and stripes",pri:2},
    {t:"food",from:2010,food:["CARNE ASADA","FISH TACOS"],cap:"Carne asada and fish tacos: San Diego food",pri:2}],
  /* Ironman: Godzilla, the giant uphill jump, 2014 to 2024 (places.js im_godzilla) */
  ironman:[
    {t:"sign",from:2014,to:2024,at:"climb",d:8,off:3.8,r:"godz",txt:"GODZILLA",bg:"#2c4a2a",o:"#0a1808",s:22,w:6.6,h:1.7,cap:"Godzilla: the giant uphill jump",pri:2},
    {t:"name",from:2014,r:"iname",txt:"IRONMAN",sty:"park",bg:"#2a2a2e",s:24,cap:"Ironman, down in the Indiana farmland"},
    {t:"state",from:2014,cap:"Indiana's flag beside the stars and stripes",pri:2},
    {t:"food",from:2014,food:["PORK TENDERLOIN","SUGAR CREAM PIE"],cap:"Pork tenderloin and sugar cream pie: Indiana food",pri:2}],
  /* Glen Helen: Mount Saint Helen, built in 1999 (places.js gh_helen) */
  glenhelen:[
    {t:"sign",from:1999,at:"share",n:0.57,off:3.8,r:"msh",txt:"MOUNT SAINT HELEN",bg:"#7a4a22",o:"#2a1404",s:14,w:7.6,h:1.6,cap:"Mount Saint Helen, the big climb, built in 1999",pri:2},
    {t:"name",from:1992,r:"gname",txt:"GLEN HELEN",sty:"park",bg:"#4a3a2a",s:22,cap:"Glen Helen, at the foot of the San Bernardino mountains"},
    {t:"state",from:1992,cap:"California's bear flag beside the stars and stripes"},
    {t:"food",from:1992,food:["CARNE ASADA","TRI-TIP"],cap:"Carne asada and tri-tip: Southern California food",pri:2}]
};
