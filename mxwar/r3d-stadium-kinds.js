/* MOTOCROSS WAR 3D - WHICH BUILDING IS IT (the stadiums' kinds): a Supercross fan knows the building at first sight, so every stadium round gets the traits of the real place and the real years
   (open to the sky, a fabric dome, a ribbed concrete shell, cables, a sliding roof, glass; a bowl, a horseshoe with one open end, a baseball park with outfield stands and a scoreboard, a speedway's one grandstand;
   one, two or three tiers; the colour of the seats; what shows over the rim). Pure data and arithmetic: no three.js, no DOM, nothing random. ES module.
   kindOf(look) -> a kind: {id, name, roof, shape, tiers, e, ks, kh, seat:[lower, middle, upper] (sRGB hex), board, lamps, view, cut:{at, w, from} | keep:{at, w}, rh, doubt}
     roof:  open | air (an air-held fabric dome: Silverdome, Metrodome, Hoosier, RCA) | rib (ribs of concrete: Kingdome) | truss (steel and skylights: Astrodome, Superdome, the Rams' dome) | cable (cable-held panels: Georgia Dome, Suncoast)
            | slide (a sliding roof, shut for the winter) | petal (eight petals: Mercedes-Benz) | glass (a glass or foil roof: U.S. Bank) | hole (roof over the stands, open above the floor: Texas Stadium) | canopy (over the stands on two sides: Seattle, Levi's)
     shape: bowl | shoe (one end open) | ball (a baseball park: the outfield side low, the scoreboard behind it) | track (one grandstand of a speedway, the rest open)
     tiers: 1, 2 or 3; e: how square the footprint is (6 = a rounded rectangle, 3.6 = nearly an oval); ks / kh: the depth and the height of the bowl (1 = the old default)
     cut.at: 0..1 round the bowl where the open side lies (0 = the east end) or "far" (the end furthest from the tunnel), w its width (share of the ring), from: "all" | "mid" (the upper two tiers go) | "up" (the top tier goes)
     board: small (a scoreboard of lamps) | mid | big | hung (the video board over the floor) | halo (a ring of screen round the bowl) | gondola (the old Superdome's) | corner (one in every corner); view: what stands behind an open side (r3d-stadium-view.js)
   WHAT IS CERTAIN and what is not: roof kind, shape, open sides and landmarks are what the buildings are known for (the table in the project notes names the sources); the colour of seats is a best reading of public photos and where it is not sure the row says doubt:1.
   Nothing here names a sponsor or draws a logo. */
const H=s=>s;
const DEF={id:"bowl",name:"Stadium",roof:"open",shape:"bowl",tiers:3,e:6,ks:1,kh:1,seat:["#1f2a4a","#2a2f3e","#232734"],board:"big",lamps:"towers",view:"city",rh:0,doubt:1};
/* [pattern on venue (and city), from year, to year, traits] - the first row that fits wins */
const T=[
  /* ---- Los Angeles ---- */
  [/memorial coliseum/i,1974,2030,{id:"coliseum",name:"Los Angeles Memorial Coliseum",tiers:2,e:3.6,ks:1.0,kh:0.95,seat:["#6a5c4e","#7a6a58","#4d4640"],board:"small",view:"palms",doubt:1}],
  [/dodger stadium/i,1974,2030,{id:"dodger",name:"Dodger Stadium",shape:"ball",tiers:3,e:4.5,ks:1.0,kh:1.0,seat:["#c9892a","#b85a22","#2f6f86"],board:"big",view:"hills",cut:{at:"far",w:0.30,from:"mid"}}],
  [/rose bowl/i,1974,2030,{id:"rose",name:"Rose Bowl",tiers:1,e:3.4,ks:1.05,kh:0.9,seat:["#8a8a86","#9a9a94","#7e7e7a"],board:"small",view:"sgmtn",doubt:1}],
  /* ---- Anaheim ---- */
  [/anaheim stadium/i,1974,1997,{id:"anaheim80",name:"Anaheim Stadium",shape:"ball",tiers:3,e:4.5,seat:["#7a4a32","#6a3a2c","#4a4f66"],board:"small",view:"bigA",cut:{at:"far",w:0.30,from:"mid"},doubt:1}],
  [/edison|angel stadium/i,1998,2030,{id:"angel",name:"Angel Stadium",shape:"ball",tiers:3,e:4.5,seat:["#2c4a86","#7a2e34","#22376a"],board:"big",view:"rocks",cut:{at:"far",w:0.32,from:"mid"},doubt:1}],
  /* ---- Houston ---- */
  [/astrodome/i,1974,2030,{id:"astro",name:"Astrodome",roof:"truss",tiers:3,e:3.4,ks:1.0,kh:1.0,seat:["#b8561e","#c9a62e","#7a2a36"],board:"mid",lamps:"ring",rh:19,view:"none",doubt:1}],
  [/reliant|nrg/i,1974,2030,{id:"nrg",name:"NRG Stadium",roof:"slide",tiers:3,e:5,seat:["#2a406e","#9a2c38","#2c3342"],board:"big",lamps:"ring",rh:21,view:"none",doubt:1}],
  /* ---- Seattle ---- */
  [/kingdome/i,1974,2030,{id:"kingdome",name:"Kingdome",roof:"rib",tiers:3,e:3.4,ks:1.0,kh:1.0,seat:["#2a4f8a","#3a5e96","#33507c"],board:"mid",lamps:"ring",rh:25,view:"none",doubt:1}],
  [/qwest|centurylink|lumen/i,1974,2030,{id:"seattle",name:"Seattle's stadium",roof:"canopy",shape:"shoe",tiers:3,e:5.2,seat:["#1c3a6e","#2a4a3a","#22304a"],board:"big",cut:{at:"far",w:0.26,from:"up"},view:"seattle",rh:10,doubt:1}],
  /* ---- Detroit, Minneapolis, Indianapolis ---- */
  [/silverdome/i,1974,2030,{id:"silverdome",name:"Pontiac Silverdome",roof:"air",tiers:2,e:3.6,seat:["#2a4a96","#c4c6ca","#3a5aa6"],board:"mid",lamps:"ring",rh:17,view:"none",doubt:1}],
  [/ford field/i,1974,2030,{id:"ford",name:"Ford Field",roof:"glass",tiers:3,e:5,seat:["#2a62a8","#3a4254","#262c38"],board:"big",view:"window",cut:{at:"far",w:0.20,from:"mid"},lamps:"ring",rh:16,doubt:1}],
  [/metrodome/i,1974,2030,{id:"metrodome",name:"Metrodome",roof:"air",tiers:2,e:4.5,seat:["#2a4f9a","#6a4a48","#5a4a6a"],board:"mid",lamps:"ring",rh:11,view:"none",doubt:1}],
  [/u\.?s\.? bank stadium/i,1974,2030,{id:"usbank",name:"U.S. Bank Stadium",roof:"glass",tiers:3,e:5,seat:["#4a2c7e","#3c3e48","#2a2c36"],board:"big",view:"window",cut:{at:"far",w:0.20,from:"mid"},lamps:"ring",rh:18,doubt:1}],
  [/hoosier|rca dome/i,1974,2030,{id:"rca",name:"RCA Dome",roof:"air",tiers:2,e:4.4,seat:["#2a4a9c","#3a548c","#2f3e66"],board:"mid",lamps:"ring",rh:13,view:"none",doubt:1}],
  [/lucas oil/i,1974,2030,{id:"lucas",name:"Lucas Oil Stadium",roof:"slide",tiers:3,e:5.2,seat:["#2a4a8e","#3a4458","#2c3342"],board:"big",view:"window",cut:{at:"far",w:0.20,from:"mid"},lamps:"ring",rh:20,doubt:1}],
  /* ---- the domes of the south and the midwest ---- */
  [/superdome/i,1974,2005,{id:"superdome",name:"Superdome",roof:"truss",tiers:3,e:3.4,seat:["#6a2a3a","#c4a45a","#4c505c"],board:"gondola",lamps:"ring",rh:30,view:"none",doubt:1}],   /* (the gondola of screens over the middle, 1975 to 2005) */
  [/superdome/i,2006,2030,{id:"superdome",name:"Superdome",roof:"truss",tiers:3,e:3.4,seat:["#6a2a3a","#c4a45a","#4c505c"],board:"big",lamps:"ring",rh:30,view:"none",doubt:1}],
  [/georgia dome/i,1974,2030,{id:"gadome",name:"Georgia Dome",roof:"cable",tiers:3,e:3.8,seat:["#7a2430","#5a5e68","#3c4864"],board:"big",lamps:"ring",rh:16,view:"none",doubt:1}],
  [/mercedes-benz/i,1974,2030,{id:"merc",name:"Mercedes-Benz Stadium",roof:"petal",tiers:3,e:4.6,seat:["#8a2432","#3a3e48","#242830"],board:"halo",lamps:"ring",rh:20,view:"none",doubt:1}],
  [/trans world|edward jones|america.s center/i,1974,2030,{id:"stlouis",name:"The St. Louis dome",roof:"truss",tiers:3,e:4.6,seat:["#1f3a6e","#d0c4a0","#26324e"],board:"mid",lamps:"ring",rh:17,view:"none",doubt:1}],
  [/suncoast|tropicana/i,1974,2030,{id:"suncoast",name:"Suncoast Dome",roof:"cable",tiers:3,e:3.6,seat:["#1a6a72","#2a4a66","#3a3e48"],board:"mid",lamps:"ring",rh:15,view:"none",doubt:1}],
  [/state farm|university of phoenix/i,1974,2030,{id:"glendale",name:"The Glendale stadium",roof:"slide",tiers:3,e:5,seat:["#7a2030","#3c3f48","#2a2d36"],board:"big",lamps:"ring",rh:19,view:"none",doubt:1,dim:0.55,few:5}],
  [/at&t stadium|cowboys stadium/i,1974,2030,{id:"att",name:"The Arlington stadium",roof:"slide",tiers:3,e:5.2,seat:["#2c466e","#8a96a8","#3a4864"],board:"hung",view:"window",cut:{at:"far",w:0.22,from:"mid"},lamps:"ring",rh:24,doubt:1}],
  [/bank one|chase field/i,1974,2030,{id:"phoenixbp",name:"The Phoenix ballpark",roof:"slide",shape:"ball",tiers:3,e:4.6,seat:["#6e2a34","#2a6a6a","#33384a"],board:"big",lamps:"ring",rh:17,view:"brick",cut:{at:"far",w:0.30,from:"mid"},doubt:1}],
  [/rogers centre|skydome/i,1974,2030,{id:"toronto",name:"Rogers Centre",roof:"slide",shape:"ball",tiers:3,e:4.6,seat:["#233a6e","#324a7a","#2a3550"],board:"big",lamps:"ring",rh:20,view:"cn",cut:{at:"far",w:0.30,from:"mid"},doubt:1}],
  /* ---- Texas ---- */
  [/texas stadium/i,1974,2030,{id:"texas",name:"Texas Stadium",roof:"hole",tiers:2,e:4.2,seat:["#2c3c70","#8c9298","#2a3256"],board:"mid",lamps:"rim",rh:8,view:"city",doubt:1}],
  [/cotton bowl/i,1974,2030,{id:"cotton",name:"Cotton Bowl",tiers:2,e:3.6,seat:["#8a2c2c","#2c4a8a","#7a7a78"],board:"small",view:"city",doubt:1}],
  /* ---- the west ---- */
  [/petco/i,1974,2030,{id:"petco",name:"PETCO Park",shape:"ball",tiers:3,e:5,seat:["#2a3a56","#6a5a46","#2a3a56"],board:"big",view:"sd",cut:{at:"far",w:0.30,from:"mid"},doubt:1}],
  [/snapdragon/i,1974,2030,{id:"snapdragon",name:"Snapdragon Stadium",tiers:2,e:5,seat:["#8a1e2e","#3a3e46","#2a2d36"],board:"big",view:"mesa",cut:{at:"far",w:0.20,from:"up"},doubt:1}],
  [/qualcomm|jack murphy|san diego stadium/i,1974,2030,{id:"sdstad",name:"The Mission Valley stadium",tiers:3,e:4.4,seat:["#2a4a82","#c46a1a","#3a4a70"],board:"mid",view:"hills",doubt:1}],
  [/pacific bell|sbc park|at&t park|oracle park/i,1974,2030,{id:"sfpark",name:"The San Francisco ballpark",shape:"ball",tiers:3,e:5,seat:["#173a2c","#1c4a38","#223a30"],board:"big",view:"bay",cut:{at:"far",w:0.30,from:"mid"},doubt:0}],
  [/levi/i,1974,2030,{id:"levis",name:"Levi's Stadium",roof:"canopy",tiers:3,e:5,seat:["#a0202c","#a89060","#3a3f4a"],board:"big",rh:6,view:"hills",doubt:1}],
  [/spartan stadium/i,1974,2030,{id:"spartan",name:"Spartan Stadium",shape:"shoe",tiers:1,e:4.4,ks:0.72,kh:0.6,seat:["#3a4a8a","#5a6a9a","#3a4a8a"],board:"small",view:"hills",cut:{at:"far",w:0.30,from:"all"}}],
  [/coliseum/i,1974,2030,{id:"oakland",name:"Oakland Coliseum",tiers:2,e:4.4,seat:["#2a5a3a","#c8a838","#6a6e70"],board:"mid",view:"hills",doubt:1}],
  [/rice-eccles/i,1974,2030,{id:"rice",name:"Rice-Eccles Stadium",shape:"shoe",tiers:2,e:5,seat:["#a0222c","#b02a34","#8a1e28"],board:"big",view:"wasatch",cut:{at:"far",w:0.22,from:"mid"}}],
  [/sam boyd|silver bowl/i,1974,2030,{id:"samboyd",name:"Sam Boyd Stadium",shape:"shoe",tiers:2,e:4.4,ks:0.9,kh:0.8,seat:["#8a8e94","#b02a34","#7a7e84"],board:"mid",view:"desertmtn",cut:{at:"far",w:0.24,from:"mid"},doubt:1}],
  [/sun devil/i,1974,2030,{id:"sundevil",name:"Sun Devil Stadium",tiers:2,e:3.8,seat:["#7a2236","#c4a43a","#7a2236"],board:"mid",view:"butte",doubt:1}],
  [/mile high|mile-high|empower/i,1974,2030,{id:"milehigh",name:"Mile High Stadium",tiers:3,e:4.6,seat:["#d0651c","#20386a","#2d3342"],board:"big",view:"rockies",doubt:1}],
  /* ---- the east ---- */
  [/gillette|foxboro|sullivan/i,1974,1999,{id:"foxboro",name:"Foxboro Stadium",shape:"bowl",tiers:1,e:4.4,ks:0.8,kh:0.7,seat:["#a02a2a","#5a6a9a","#3a4a7a"],board:"small",view:"none",doubt:1}],
  [/gillette/i,2000,2030,{id:"gillette",name:"Gillette Stadium",shape:"shoe",tiers:3,e:5.4,seat:["#1c2c5a","#2f3a52","#3a4056"],board:"big",view:"lighthouse",cut:{at:"far",w:0.22,from:"up"},doubt:1}],
  [/metlife/i,2010,2030,{id:"meadow",name:"The Meadowlands stadium",tiers:3,e:5.2,seat:["#2a3f6a","#4a5262","#6a7080"],board:"corner",view:"nyc",doubt:1}],   /* (a screen in every corner of the upper deck) */
  [/giants stadium|metlife/i,1974,2030,{id:"meadow",name:"The Meadowlands stadium",tiers:3,e:5.2,seat:["#2a3f6a","#4a5262","#6a7080"],board:"big",view:"nyc",doubt:1}],
  [/lincoln financial|john f kennedy|jfk/i,2000,2030,{id:"philly",name:"Lincoln Financial Field",tiers:3,e:5,seat:["#0f4a45","#1f2a35","#1c2d38"],board:"big",view:"city",doubt:1}],
  [/john f kennedy|jfk/i,1974,1999,{id:"jfk",name:"JFK Stadium",shape:"shoe",tiers:1,e:3.8,ks:0.9,kh:0.7,seat:["#8a8e90","#9a9e9e","#7e8284"],board:"small",view:"city",cut:{at:"far",w:0.26,from:"all"},doubt:1}],
  [/three rivers/i,1974,2030,{id:"threerivers",name:"Three Rivers Stadium",tiers:3,e:3.4,seat:["#a43c2a","#c9902a","#8a6a3a"],board:"mid",view:"city",doubt:1}],
  [/acrisure|heinz/i,1974,2030,{id:"pgh",name:"The Pittsburgh stadium",tiers:3,e:4.8,seat:["#1c1c20","#c9a02a","#2a2a30"],board:"big",view:"pgh",cut:{at:"far",w:0.22,from:"up"},doubt:1}],
  [/rfk|robert f/i,1974,2030,{id:"rfk",name:"RFK Stadium",tiers:2,e:3.6,seat:["#7a2c2c","#b06a2a","#a84a28"],board:"small",view:"city",doubt:1}],
  [/arrowhead/i,1974,2030,{id:"arrowhead",name:"Arrowhead Stadium",tiers:2,e:4.6,seat:["#9a2a2a","#c9a02a","#2a3a6a"],board:"small",view:"none",doubt:1}],
  [/rich stadium|highmark|ralph wilson/i,1974,2030,{id:"rich",name:"Rich Stadium",tiers:2,e:4.2,seat:["#2a4a8a","#a02a2a","#3a4a7a"],board:"small",view:"none",doubt:1}],
  [/cleveland stadium|municipal/i,1974,2030,{id:"cleveland",name:"Cleveland Stadium",tiers:2,e:3.5,seat:["#7a7a78","#a06a2a","#6a6a68"],board:"small",view:"lake",doubt:1}],
  [/huntington bank|firstenergy|cleveland browns/i,1974,2030,{id:"cle26",name:"The Cleveland stadium",tiers:3,e:5,seat:["#c4561a","#3a2a22","#2a2a2e"],board:"big",view:"lake",doubt:1}],
  [/citrus bowl|camping world/i,1974,2030,{id:"citrus",name:"Citrus Bowl",tiers:2,e:4.2,seat:["#b05a20","#a83a2c","#3a4a7a"],board:"mid",view:"palms",doubt:1}],
  [/orange bowl/i,1974,2030,{id:"orange",name:"Orange Bowl",shape:"shoe",tiers:2,e:4.2,seat:["#c4651a","#2c5ea0","#d98a30"],board:"small",view:"miami",cut:{at:"far",w:0.24,from:"mid"},doubt:1}],
  [/tampa stadium|houlihan/i,1974,1998,{id:"tampa",name:"Tampa Stadium",tiers:2,e:4.0,seat:["#a8281e","#d9a02a","#a8281e"],board:"small",view:"palms",doubt:1}],
  [/raymond james/i,1974,2030,{id:"rayjay",name:"Raymond James Stadium",tiers:3,e:5,seat:["#8a1e2a","#5a5e66","#3a3e46"],board:"big",view:"ship",doubt:1}],
  [/fulton county/i,1974,2030,{id:"fulton",name:"Fulton County Stadium",tiers:3,e:3.4,seat:["#8a4a2a","#c7a84a","#8a3a3a"],board:"small",view:"city",doubt:1}],
  [/jacksonville|everbank|tiaa|ever/i,1974,2030,{id:"jax",name:"Jacksonville's stadium",tiers:3,e:5,seat:["#126a6e","#1a2a30","#8a8a84"],board:"big",view:"city",doubt:1}],
  [/nissan stadium|nashville/i,1974,2030,{id:"nash",name:"Nissan Stadium",tiers:3,e:5,seat:["#2a4a7a","#6a7a90","#1f2f50"],board:"big",view:"nash",doubt:1}],
  [/protective stadium|birmingham/i,1974,2030,{id:"bham",name:"Protective Stadium",tiers:3,e:5,seat:["#2c3a5a","#6a2a3a","#2a2f3c"],board:"big",view:"city",doubt:1}],
  [/memorial stadium/i,1974,2030,{id:"memorial",name:"Memorial Stadium",shape:"shoe",tiers:1,e:4.4,ks:0.7,kh:0.55,seat:["#6a6a70","#7a7a80","#6a6a70"],board:"small",view:"woods",cut:{at:"far",w:0.30,from:"all"},doubt:1}],
  [/orlando/i,1974,2030,{id:"citrus2",name:"Orlando's stadium",tiers:2,e:4.2,seat:["#b05a20","#a83a2c","#3a4a7a"],board:"mid",view:"palms",doubt:1}],
  /* ---- the speedways and the fairgrounds: one grandstand, the rest is open ground ---- */
  [/speedway|raceway/i,1974,2030,{id:"speedway",name:"A speedway",shape:"track",tiers:1,e:4.6,ks:0.9,kh:0.62,seat:["#8e9096","#9a9ca0","#80828a"],board:"small",view:"woods",keep:{at:"far",w:0.46},doubt:0}],
  [/state fair|cal-expo|fairground/i,1974,2030,{id:"fair",name:"A fairground",shape:"track",tiers:1,e:4.4,ks:0.7,kh:0.5,seat:["#7a6a58","#8a7a68","#6a5a48"],board:"small",view:"woods",keep:{at:"far",w:0.40},doubt:1}]
];
const cache={};
export function kindOf(look){
  const v=String((look&&look.venue)||"")+" | "+String((look&&look.city)||""), y=(look&&look.year)|0||2024, key=v+"|"+y;
  if(cache[key]) return cache[key];
  let k=null;
  for(let i=0;i<T.length;i++){ const r=T[i]; if(y>=r[1]&&y<=r[2]&&r[0].test(v)){ k=Object.assign({},DEF,r[3]); break; } }
  if(!k) k=Object.assign({},DEF,{id:y<1990?"old-bowl":y<2006?"mid-bowl":"new-bowl",name:"A stadium",board:y<1990?"small":y<2006?"mid":"big",tiers:y<1990?2:3,e:y<1990?4:5.2});
  /* the scoreboard of the time, whatever the building: no big video board before the late 1980s, none like today's before 2010 */
  if(y<1988&&k.board!=="small") k.board="small"; else if(y<2002&&(k.board==="big"||k.board==="hung"||k.board==="halo")) k.board="mid";
  if(k.cut&&k.id==="oakland") k.cut=null;
  if(k.id==="oakland"&&y<1995) k=Object.assign(k,{shape:"shoe",cut:{at:"far",w:0.26,from:"mid"}});   /* (before 1995 the end beyond the field was open to the hills; Mount Davis closed it) */
  cache[key]=k; return k;
}
/* the open window in a bowl's ring: -> {a, b} as ring fractions (a to b, going round, may wrap), or null; rfFar = the ring fraction of the end furthest from the tunnel */
export function windowOf(kind,rfFar){
  const c=kind.cut||kind.keep; if(!c) return null; const at=c.at==="far"||c.at==null?rfFar:c.at, w=c.w||0.2; return {a:at-w/2,b:at+w/2,at:at,w:w};
}
/* is a ring fraction inside the window (wrapping round) -> 0 outside .. 1 inside (a short soft edge) */
export function inWindow(win,rf){ if(!win) return 0; let d=Math.abs(((rf-win.at)%1+1.5)%1-0.5); return d<=win.w/2?1:0; }
/* a building with a shut roof over the floor (the sky is not seen, the weather is kept out) */
export function isClosed(kind){ const r=kind&&kind.roof; return !!r&&r!=="open"&&r!=="hole"&&r!=="canopy"; }
export const KINDS=T;

/* (L8 number 2: the floor between the lamps was dark in two buildings: 0.12 in Seattle's strip before the camera, 0.15 in Anaheim's; his stadiums read 0.18 to 0.29. The gain on the floor and the track's own light, per building.) */
export function floorGain(look){ const id=kindOf(look).id; return id==="seattle"?1.6:(id==="angel"||id==="anaheim80")?1.4:1; }
