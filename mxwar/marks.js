/* MOTOCROSS WAR 3D - THE MARKS OF THE PLACES (number 29, the CEO 2026-12-25: "Do research on the culture of each track"): one row per real place and the things that stand there, with the years they stand.
   Pure data (an ES module; r3d-marks.js draws it into the outdoor world). Every row is a published fact from BG_audit/games/mxwar/culture/tracks (sure 3, or sure 2 checked a second time); the pictures
   are our own: plain boards, flags, bales, tyres, a silo. No company, no logo. Names are only the places' own names.
   A mark: { t: kind, from, to (years it stands), at: where on the lap, d: metres along from there, off: metres outside the fence, r: the board's picture on the sheet, ... }
   at: "fin" (the finish line, d metres along the lap; negative = before it) | "share" (n = the share of the lap, as places.js says it) | "jump" (the biggest jump of the lap, d from its lip) |
       "whoops" (the middle of the first row of whoops) | "gate" (behind the start gate) | "hall" (the biggest traced building of the real place)
   t: "sign" (a board on two posts) | "bunting" (a string of pennants over the fence, n spans) | "flags" (n small flags; no colour = the stars and stripes) | "tyres" (white painted tyre stacks on the
      inside of the n sharpest corners) | "silo" (beside the traced barns) | "bales" (n round bales in the fields) | "collage" (a big board) | "monster" (the Whoop Monster) | "pole" (a tall flag pole) */
export const MARKS={
  /* RedBud: the national is on the Independence Day weekend (sure 3); LaRocco's Leap is the biggest jump of the lap (sure 3); the long RED BUUUD (sure 2, places.js) */
  redbud:[
    {t:"bunting",from:1978,at:"fin",d:-95,n:7,off:3.2},
    {t:"bunting",from:1978,at:"fin",d:20,n:5,off:3.2,side:-1},
    {t:"flags",from:1978,at:"fin",d:-60,n:9,off:5.5},
    {t:"sign",from:1991,at:"jump",d:-14,off:3.4,r:"leap",w:7.4,h:2.3},
    {t:"sign",from:1985,at:"fin",d:-135,off:4.4,r:"redbud",w:7.4,h:2.2}],
  /* Unadilla: a dairy farm in a valley (sure 2, places.js: "a dairy farm once"): a silo beside the barns and round bales in the fields */
  unadilla:[
    {t:"silo",from:1969},
    {t:"bales",from:1969,n:16}],
  /* Budds Creek: Henry Hill (sure 3); white painted tyres marked the corners in the early years (sure 2) */
  budds:[
    {t:"sign",from:1996,at:"share",n:0.18,off:3.6,r:"henry",w:7.4,h:2.3},
    {t:"tyres",from:1989,to:1995,n:6}],
  /* High Point: the name sign (the plywood letters, sure 2) at the start; from 2021 a big collage behind the gate (sure 2); the fans' green slopes are the ground itself */
  highpoint:[
    {t:"sign",from:1977,at:"gate",d:-26,off:7,r:"hp",w:6.4,h:1.9}],   /* (N7: the 2021 collage board behind the gate is out until it has a sharp picture: it was a blurred board of 19 x 5 m that filled a fifth of the first picture) */
  /* Southwick: the Legion post behind the track (sure 2): its flag pole and its sign at the biggest building */
  southwick:[
    {t:"pole",from:1976,at:"hall"},
    {t:"sign",from:1976,at:"hall",r:"post338",w:5.4,h:1.6}],
  /* Washougal: the climb everybody talks about (places.js) */
  washougal:[
    {t:"sign",from:1980,at:"share",n:0.36,off:3.6,r:"hill",w:7.4,h:2.3}],
  /* Spring Creek: the Whoop Monster at the whoops, 1995 to 2010 (sure 2, a second source: the Star Tribune) */
  springcreek:[
    {t:"monster",from:1995,to:2010,at:"whoops"},
    {t:"sign",from:1995,to:2010,at:"whoops",d:-22,off:3.6,r:"whoop",w:7,h:2.2}]
};
