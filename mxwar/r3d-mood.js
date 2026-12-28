/* MOTOCROSS WAR 3D - THE MOOD OF A ROUND (light and air team). The same models become a photograph when the hour and the weather are right, and they are not the same every day:
   this file decides, from the real calendar and the place of a round, which of a handful of hand-tuned days it is (a dry afternoon in California, humid haze in Florida, heavy summer clouds and a low
   sun at Unadilla, rain in the north-west now and then, dusk with the lamps on or full night in an open stadium). Pure data and arithmetic: no three.js, no DOM, nothing random (the numbers
   come from a hash of the date and the place, so a round looks the same on every screen and every visit).
   moodOf(look) -> the mood (cached on look.mood; also sets look.wet, 0..1: how wet the ground is, for the other teams: dirt, puddles, mist, spray)
   moodKey(look) -> a short text that makes a world new when the day differs (race3d.js adds it to its world key)
   A mood: {name, night, dusk, stadium, elDeg, azDeg (the sun's height and its turn from the old fixed direction, degrees), sunC, key, hemi (multiples of the venue's own light), top, hor (sky colours, sRGB hex),
            haze 0..1, pano ("cu" | "gold" | "dusk" | "grey": the cloud picture, art/sky-*.webp), cov (how much of it shows), tint [r,g,b] (the clouds' gain), wet, dirtK (the soil's darkening), landK (the grass's), exp (exposure), fogW}
   look needs: night, around, year, date ("YYYY-MM-DD"), venue, city, state. */
import {kindOf,isClosed} from "./r3d-stadium-kinds.js";   /* (the stadiums' kinds: which buildings have a shut roof) */
const GROUPS={dry:"CA AZ NV UT NM",mtn:"CO WY MT ID",pnw:"WA OR",se:"FL GA AL SC NC LA MS TN",tx:"TX OK AR",mid:"IN OH MI IL MN WI IA MO KS KY NE"};
function groupOf(st){ st=String(st||"").toUpperCase().trim(); for(const k in GROUPS) if((" "+GROUPS[k]+" ").indexOf(" "+st+" ")>=0) return k; return "east"; }
function hash(s){ let h=2166136261; s=String(s); for(let i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,16777619); } h^=h>>>13; h=Math.imul(h,0x85ebca6b); h^=h>>>16; return h>>>0; }
const unit=(h,k)=>{ let x=(h^Math.imul(k+1,0x9e3779b1))>>>0; x=Math.imul(x^(x>>>15),0x2c1b3c6d)>>>0; x=Math.imul(x^(x>>>12),0x297a2d39)>>>0; x^=x>>>15; return (x>>>0)/4294967296; };

/* the days outdoors (the key light of a place stands 20 to 35 degrees over the horizon, fixed for the whole race: r3d-key.js; tuned by looking at the picture): el = the sun's height in degrees [from, to], az = how far it is turned from the old fixed direction [from, to];
   key / hemi multiply the venue's own light; cov = how much of the cloud picture shows; dirtK darkens the soil
   (sky team, third round: under a low sun the horizon is golden, not peach, and the blue above leans to cyan: peach mixed into a violet blue was lavender all over the sun's side;
   a hazy day's air is thicker (fogK) and glows more toward the sun and cooler away from it (airK, r3d-look.js mxAir): the far trees were as sharp as on a clear day) */
export const DAYS={
  noon:{skyMix:0.8,el:[27,34],az:[-26,26],sunC:"#fff3e0",key:1.04,hemi:0.80,top:"#5b7085",hor:"#718b9e",haze:0.18,pano:"torn",deck:"cumulus",cov:1.0,tint:[0.93,0.93,0.945],wet:0,landK:0.62,dirtK:1.0,exp:1.0,fogK:1.0,rays:0,disc:1,fogMix:0.55,tair:[260,0.24]},
  cu:  {skyMix:0.75,el:[24,31],az:[-30,30],sunC:"#ffefd4",key:1.06,hemi:0.78,top:"#557190",hor:"#799abb",haze:0.30,pano:"heap",deck:"towers",cov:1.0,tint:[1,1,1],wet:0,landK:0.78,dirtK:0.98,exp:1.0,fogK:1.0,rays:0.07,disc:1,fogMix:0.55,tair:[260,0.26],farCs:0.45},
  gold:{el:[20,25],az:[-38,38],sunC:"#ffb066",key:1.70,hemi:1.10,top:"#26508f",hor:"#e6bf8e",haze:0.50,pano:"eve",deck:"golden",cov:1.0,tint:[1,1,1],wet:0,landK:0.88,dirtK:1.0,exp:1.16,fogK:0.8,rays:0.32,disc:1,fogMix:0.6,tair:[230,0.34]},
  hazy:{skyMix:0.8,el:[28,35],az:[-30,30],sunC:"#fff0d6",key:0.86,hemi:0.98,top:"#6c8199",hor:"#9aa9a5",haze:0.78,pano:"torn",deck:"humid",cov:1.0,tint:[1.05,1.04,1.02,0.65,0.14],wet:0,landK:0.74,dirtK:0.98,exp:1.0,fogK:0.62,fogY:0.64,airK:1.5,rays:0.1,disc:0.6,fogMix:0.74,tair:[200,0.46]},
  over:{skyMix:1,pud:0.1,el:[24,30],az:[-20,20],sunC:"#e6ebf2",key:0.55,hemi:1.45,top:"#66727f",hor:"#a2aab3",haze:0.55,pano:"grey",deck:"deck",cov:1.0,tint:[0.92,0.94,0.97],wet:0.28,landK:0.85,dirtK:0.95,exp:1.08,fogK:0.7,fogY:0.60,rays:0,disc:0,fogMix:0.6,tair:[220,0.34]},
  rain:{skyMix:1,el:[21,26],az:[-20,20],sunC:"#c6ced9",key:0.32,hemi:1.75,top:"#5b6776",hor:"#8a939d",haze:0.80,pano:"storm",deck:"nimbus",cov:1.0,tint:[1,1,1],wet:0.9,rain:1,pud:1,landK:0.66,dirtK:0.88,exp:1.12,fogK:0.5,fogY:0.52,rays:0,disc:0,fogMix:0.7,tair:[100,0.66,20]},
  after:{pud:0.3,el:[20,26],az:[-30,30],sunC:"#ffc486",key:1.25,hemi:1.02,top:"#2c5590",hor:"#d8bb98",haze:0.55,pano:"eve",deck:"break",cov:0.95,tint:[0.9,0.9,0.95],wet:0.5,landK:0.72,dirtK:0.98,exp:1.14,fogK:0.7,rays:0.25,disc:0.6,fogMix:0.55,tair:[260,0.26]}   /* after the rain: a low sun under heavy clouds, the ground still dark and shining */
};
/* the weather's odds by climate: [name, share]; a hash of the round picks one; the real places named below choose for themselves */
const ODDS={
  dry: [["noon",.52],["cu",.14],["gold",.28],["over",.03],["rain",.03]],
  mtn: [["cu",.52],["noon",.20],["gold",.16],["after",.06],["rain",.06]],
  pnw: [["over",.34],["rain",.16],["cu",.12],["gold",.20],["after",.18]],
  se:  [["hazy",.50],["cu",.18],["gold",.10],["after",.08],["rain",.14]],
  tx:  [["hazy",.26],["noon",.30],["cu",.20],["gold",.20],["rain",.04]],
  mid: [["cu",.36],["gold",.22],["hazy",.12],["noon",.10],["over",.10],["after",.05],["rain",.05]],
  east:[["cu",.36],["gold",.22],["hazy",.12],["noon",.08],["over",.10],["after",.06],["rain",.06]]
};
/* a stadium or a speedway in the evening: "dusk" = the lamps are on and the sky still glows, "night" = full dark; a dome has its roof shut */
const STAD={
  night:{el:[0,0],sunC:"#fff2e2",key:1.0,hemi:1.0,top:"#04060e",hor:"#26253f",skyTop:"#151b27",skyHor:"#323641",haze:0.45,pano:null,deck:"citynight",cov:0,tint:[1,1,1],wet:0,dirtK:1,exp:1.0,hemiC:"#5a76c8",fogC:"#1a2131",fogD:1.25},
  dusk: {el:[3,8],sunC:"#ffd9b0",key:0.92,hemi:1.34,top:"#0b2a5c",hor:"#e08a58",haze:0.70,pano:"dusk",deck:"afterglow",cov:0.70,tint:[0.55,0.62,0.95],wet:0,dirtK:1,exp:1.04,hemiC:"#7388c9",fogC:"#2a3558",fogD:0.80},
  dome: {el:[0,0],sunC:"#fff0dc",key:1.0,hemi:1.0,top:"#040508",hor:"#15161d",haze:0.55,pano:null,cov:0,tint:[1,1,1],wet:0,dirtK:1,exp:1.0,hemiC:"#6a7ab0",fogC:"#1c2030",fogD:1.3}
};

export function moodOf(look){
  if(look.mood) return look.mood;
  const date=String(look.date||""), month=+(date.slice(5,7))||7, h=hash([look.year||"",date,look.venue||"",look.city||""].join("|")), u=unit(h,1);
  const place=(String(look.venue||"")+" "+String(look.city||"")).toLowerCase(), grp=groupOf(look.state), around=String(look.around||"");
  let M, name;
  if(look.night||/^stadium|^beach/.test(around)){
    const dome=/beach/.test(around)?false:isClosed(kindOf(look));
    name=dome?"dome":(u<(grp==="se"||grp==="dry"?0.55:0.42)?"dusk":"night");
    { const F=typeof globalThis!=="undefined"&&globalThis.__mxMoodForce; if(F&&STAD[F]) name=F; }   /* (the test bench forces a night) */
    const base=STAD[name]; M=Object.assign({name:name,night:name!=="dusk",dusk:name==="dusk",stadium:true},base);
    /* the weather over an open stadium: now and then it rains in the north-west and the south-east (a dome keeps it out) */
    const rainP=dome?0:(grp==="pnw"?0.20:grp==="se"?0.10:(grp==="east"||grp==="mid")?0.06:0.02);
    M.wet=unit(h,5)<rainP?0.6:0; if(typeof globalThis!=="undefined"&&globalThis.__mxWetForce!=null) M.wet=+globalThis.__mxWetForce; M.dirtK=M.wet?0.85:1;
    M.azDeg=-30+60*unit(h,3); M.elDeg=base.el[0]+(base.el[1]-base.el[0])*unit(h,4);
  } else {
    const odds=ODDS[grp]||ODDS.east; let a=0; name=odds[odds.length-1][0]; for(let i=0;i<odds.length;i++){ a+=odds[i][1]; if(u<a){ name=odds[i][0]; break; } }
    if(/unadilla|new berlin/.test(place)) name=u<0.12?"after":"gold";                                                       /* heavy summer clouds, a low sun */
    else if(/pala|glen helen|prairie city|hangtown|fox raceway|lake elsinore|carlsbad|rancho cordova/.test(place)) name=u<0.1?"cu":"noon";   /* early afternoon in California */
    else if(grp==="se"&&u>0.18) name="hazy";                                                                                  /* haze in Florida and the south-east */
    if(month>=7&&name==="over"&&grp!=="pnw") name="cu";
    { const F=typeof globalThis!=="undefined"&&globalThis.__mxMoodForce; if(F&&DAYS[F]) name=F; }   /* (the test bench forces a day) */
    const D=DAYS[name];
    M=Object.assign({name:name,night:false,dusk:false,stadium:false},D);
    M.elDeg=D.el[0]+(D.el[1]-D.el[0])*unit(h,2); M.azDeg=D.az[0]+(D.az[1]-D.az[0])*unit(h,3);
  }
  /* where the key light stands, for everything that bakes its shade when the track is built (r3d-track.js reads look.sunDir): a stadium's nearest lamp (45 degrees, r3d-key.js), outdoors the sun of the round */
  { const PI=Math.PI; if(M.stadium) look.sunDir=[-78,Math.tan(45*PI/180)*85.9,36]; else { const e=M.elDeg*PI/180, a=M.azDeg*PI/180; look.sunDir=[-160*Math.cos(a)-90*Math.sin(a),Math.tan(e)*183.6,90*Math.cos(a)-160*Math.sin(a)]; } }
  if(M.stadium){ M.rain=M.wet>0?0.7:0; M.pud=M.wet>0?0.3:0; }   /* (weather team: the rain's streaks and the puddles' share of the ground) */
  look.mood=M; look.wet=M.wet; look.puddles=M.pud||0; return M;
}
export function moodKey(look){ try{ const M=moodOf(look); return "|"+M.name+(M.wet?"w":"")+(M.elDeg|0)+"_"+(M.azDeg|0)+(look.around==="hills-trees"?"":"|"+kindOf(look).id); }catch(e){ return ""; } }
