/* MOTOCROSS WAR 3D - THE LOOKS OF A YEAR, the small things (owner: era looks). What the walls and the crowd show of a season that the bikes' tables (r3d-era.js, r3d-era-bike.js,
   r3d-era-livery.js) and the old-days table (r3d-olddays.js) do not carry:
     clothWords(year)  the words on the cloths hung on the stadium wall (r3d-stadium-bake.js wallTex): no slang before its time ("full send" is of the 2010s), never a war word
     phonesUp(year)    whether a fan may hold up a phone (from 2008, as the stands do: r3d-people.js)
   Pure data: no THREE, nothing random, nothing the race model sees. */
export function clothWords(year){ const y=year|0; return y>0&&y<2012?["FLAT OUT","BIG AIR","HOLESHOT","WHOOPS","SUPERCROSS","MAIN EVENT","RACE DAY","GATE DROP"]:["FULL SEND","BIG AIR","HOLESHOT","WHOOPS","GATE DROP","FLAT OUT","RACE DAY","MAIN EVENT"]; }
export const phonesUp=year=>!(year>0)||year>=2008;
/* the boards' slang: "full send" only from 2012 */
export const sendWord=year=>year>0&&year<2012?"FLAT OUT":"FULL SEND";
