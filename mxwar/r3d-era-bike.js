/* MOTOCROSS WAR 3D - THE BIKES OF THEIR TIME (1974 to 2009). The bike of today is r3d-bike-model.js; this file builds the whole bike of an older season from its own tables with the same helpers (K, handed over by that file), the same moving
   parts (body, steer, fork, swing, shock, wheelF, wheelR) and the same places a rider holds, sits and stands on, so every pose and every animation fits. Original shapes of their time, no maker's copy, no logo:
     1974-76  steel tubes, upright twin shocks, a small round tank and a long flat seat, a black pipe under the engine, short curved fenders high over spoked wheels with drum hubs, oval number plates
     1977-79  long travel: the shocks lean forward, a chrome belly pipe beside the frame, long flat plastic fenders, gold rims come in
     1980-81  the last air-cooled ones: square plates, a longer tank; 1981 a single shock and a box swing arm
     1982-85  water cooling: square radiator shrouds, big flat side panels, straight fenders, the first front disc (1983)
     1986-91  one smooth line of shroud, seat and panel, the seat climbs the tank, a rear disc (1987), thick conventional forks with plastic guards, upside-down forks from 1990
     1992-99  slimmer and rounder, upside-down forks with long guards, a fat nickel pipe and a short silencer, aluminium beams from 1997
     2000-09  sharper plastics; from 2005 the four-stroke with its thick header and one long oval silencer
   LEVELS: 3 close, 2 middle, 1 the TV's middle, 0 far (all parts in their rest place as one mesh). Never more triangles than today's bike of the same level.
   Material records carry, above today's codes, ctl 8 the frame's paint, 9 the seat, 10 the rims, 11 the engine, 12 the fenders (their colour comes per bike: r3d-era.js PAL, r3d-bike.js), 13 = a plastic with its own true roundness. */
import {period} from "./r3d-era.js";
const PI=Math.PI, TAU=PI*2, clamp=(x,a,b)=>x<a?a:x>b?b:x;

/* ---------------- the facts of a year ---------------- */
const FAM=y=>y<=1976?"A":y<=1979?"B":y<=1981?"C":y<=1985?"D":y<=1991?"E":y<=1999?"F":"G";
/* 2026-12-27 (K2): the engine of the race's field, drawn: a race whose riders mostly ride four-strokes gets the four-stroke's thick header and long oval silencer, one that mostly rides two-strokes (the 125s, the 250 two-strokes, the 500s) the fat expansion chamber and the short stinger silencer, whatever the year says;
   null = the year's own rule (four-stroke from 2005), as before. One shape for the whole race: a second shape in the same race would be a second set of meshes and draw calls. */
let FOUR=null; export function setFour(v){ FOUR=v===true||v===false?v:null; }
export function bikeFacts(y){ y=y|0; const p=period(y); if(p>4) return null;
  return {y:y,p:p,fam:FAM(y),twin:y<=1980,air:y<=1981,low:y<=1976,discF:y>=1983,discR:y>=1987,usd:y>=1990,beam:y>=1997,four:FOUR===null?y>=2005:FOUR,guard:y>=1985,pad:y>=1980}; }
/* the name of the shape in the geometry caches */
export function bikeTag(y){ const f=bikeFacts(y); return f?"~"+f.fam+(f.twin?(y<=1975?"u":y<=1977?"v":"w"):"m")+(f.discF?1:0)+(f.discR?1:0)+(f.usd?1:0)+(f.beam?1:0)+(f.four?1:0)+(f.guard?1:0):""; }
/* where the shocks sit (race3d.js setEra): the twin shocks of a year between the swing arm and the seat rail, B.TWIN = their lower eye in the swing arm's frame (r3d-bike.js poseBike lets it ride with the arm); false = one shock, today's place */
export function shockPlace(y,B){
  const f=bikeFacts(y), t=f&&f.twin?(y<=1975?[-0.545,0.866,-0.700,0.388]:y<=1977?[-0.470,0.866,-0.655,0.394]:[-0.400,0.870,-0.618,0.400]):null;
  if(!t){ B.TWIN=null; return false; }
  B.SHOCK_TOP.set(t[0],t[1],0); B.SHOCK_BOT.set(t[2],t[3],0); B.SHOCK_STROKE=0.08;
  const a=Math.atan2(B.RA.y-B.PIVOT.y,B.RA.x-B.PIVOT.x)-PI, dx=t[2]-B.PIVOT.x, dy=t[3]-B.PIVOT.y, c=Math.cos(-a), s=Math.sin(-a); B.TWIN=B.SHOCK_BOT.clone().set(dx*c-dy*s,dx*s+dy*c,0); return true;
}

/* ---------------- the tables (x forward, y up, z right; metres; rows from front to back) ----------------
   SEAT: x, top, the side's lower edge, half width at the shoulder, half width below. RF / FF fenders: x, crown, half width, how far the side turns down. TANK: x, top, bottom, half width.
   SHR shrouds / PNL side panels: rows from front to back, each from the top edge down [x, y, z]. PLATE the side number plates' outline [x, y] and z. DEC / BL: r3d-era.js sideOf reads them for the shader. */
const TB={
A:{ SEAT:[[0.030,0.972,0.955,0.045,0.055],[-0.020,0.961,0.896,0.082,0.092],[-0.130,0.953,0.866,0.100,0.108],[-0.300,0.951,0.860,0.110,0.116],[-0.470,0.955,0.862,0.112,0.117],[-0.600,0.966,0.876,0.108,0.112],[-0.690,0.980,0.904,0.098,0.102],[-0.715,0.976,0.940,0.084,0.088]],
    RF:[[-0.560,0.880,0.084,0.022],[-0.660,0.914,0.092,0.026],[-0.780,0.925,0.094,0.026],[-0.900,0.910,0.093,0.024],[-1.000,0.868,0.089,0.020],[-1.075,0.805,0.080,0.014],[-1.096,0.780,0.058,0.008]],
    FF:[[0.345,0.868,0.050,0.014],[0.430,0.906,0.066,0.020],[0.550,0.932,0.078,0.025],[0.680,0.938,0.083,0.026],[0.800,0.920,0.082,0.024],[0.905,0.874,0.076,0.018],[0.975,0.820,0.065,0.012],[0.995,0.800,0.046,0.007]],
    TANK:[[0.382,1.030,0.968,0.044],[0.338,1.066,0.932,0.086],[0.258,1.086,0.912,0.116],[0.162,1.076,0.904,0.122],[0.072,1.038,0.903,0.106],[0.004,0.998,0.905,0.090],[-0.034,0.970,0.908,0.078]] },
B:{ SEAT:[[0.045,0.980,0.962,0.045,0.055],[-0.010,0.966,0.898,0.082,0.092],[-0.120,0.956,0.868,0.100,0.108],[-0.300,0.953,0.862,0.110,0.116],[-0.480,0.958,0.866,0.112,0.117],[-0.610,0.972,0.882,0.108,0.112],[-0.705,0.990,0.914,0.098,0.102],[-0.732,0.986,0.950,0.084,0.088]],
    RF:[[-0.600,0.918,0.090,0.030],[-0.720,0.956,0.100,0.036],[-0.850,0.976,0.104,0.034],[-0.980,0.976,0.102,0.030],[-1.090,0.956,0.096,0.024],[-1.160,0.926,0.086,0.016],[-1.180,0.912,0.062,0.009]],
    FF:[[0.345,0.884,0.050,0.014],[0.430,0.922,0.068,0.022],[0.540,0.944,0.082,0.028],[0.670,0.950,0.092,0.030],[0.800,0.936,0.094,0.028],[0.920,0.904,0.090,0.022],[1.010,0.866,0.078,0.014],[1.040,0.850,0.056,0.008]],
    TANK:[[0.392,1.042,0.958,0.046],[0.345,1.080,0.922,0.090],[0.262,1.100,0.900,0.120],[0.165,1.090,0.892,0.126],[0.072,1.052,0.892,0.110],[-0.006,1.006,0.896,0.094],[-0.046,0.975,0.902,0.084]] },
C:{ SEAT:[[0.060,0.988,0.970,0.045,0.055],[0.005,0.972,0.900,0.082,0.094],[-0.110,0.958,0.868,0.102,0.112],[-0.300,0.954,0.862,0.112,0.118],[-0.490,0.960,0.868,0.113,0.118],[-0.630,0.977,0.890,0.108,0.112],[-0.715,0.994,0.926,0.098,0.102],[-0.740,0.990,0.958,0.084,0.088]],
    RF:[[-0.590,0.930,0.096,0.042],[-0.710,0.968,0.108,0.048],[-0.850,0.992,0.110,0.042],[-0.990,1.002,0.106,0.034],[-1.100,0.996,0.098,0.026],[-1.170,0.982,0.088,0.017],[-1.190,0.974,0.064,0.010]],
    FF:[[0.340,0.890,0.052,0.016],[0.420,0.930,0.072,0.028],[0.530,0.954,0.090,0.036],[0.660,0.962,0.099,0.038],[0.800,0.950,0.100,0.034],[0.930,0.920,0.094,0.026],[1.020,0.884,0.080,0.016],[1.052,0.868,0.056,0.009]],
    TANK:[[0.392,1.050,0.948,0.050],[0.345,1.082,0.908,0.096],[0.255,1.094,0.884,0.124],[0.150,1.078,0.880,0.126],[0.052,1.036,0.886,0.112],[-0.018,1.000,0.894,0.098],[-0.055,0.974,0.900,0.090]] },
D:{ SEAT:[[0.135,1.018,1.002,0.044,0.052],[0.085,1.008,0.968,0.064,0.080],[-0.010,0.980,0.906,0.086,0.102],[-0.130,0.960,0.872,0.102,0.114],[-0.310,0.955,0.866,0.110,0.118],[-0.490,0.963,0.878,0.110,0.116],[-0.630,0.982,0.910,0.104,0.108],[-0.700,0.996,0.946,0.092,0.096]],
    RF:[[-0.560,0.940,0.102,0.052],[-0.690,0.974,0.114,0.058],[-0.830,0.998,0.114,0.050],[-0.970,1.014,0.108,0.038],[-1.090,1.022,0.100,0.026],[-1.165,1.020,0.090,0.017],[-1.186,1.016,0.066,0.010]],
    FF:[[0.336,0.892,0.054,0.018],[0.410,0.934,0.076,0.032],[0.520,0.960,0.095,0.044],[0.650,0.970,0.105,0.048],[0.790,0.960,0.106,0.042],[0.920,0.930,0.098,0.030],[1.020,0.892,0.083,0.018],[1.055,0.874,0.058,0.010]],
    TANK:[[0.385,1.040,0.955,0.046],[0.332,1.064,0.915,0.082],[0.250,1.070,0.893,0.100],[0.158,1.052,0.890,0.100],[0.070,1.020,0.892,0.092]],
    SHR:[[[0.438,0.962,0.150],[0.418,0.868,0.180],[0.380,0.762,0.174]],[[0.300,0.990,0.128],[0.288,0.878,0.172],[0.262,0.758,0.164]],[[0.160,0.978,0.122],[0.152,0.888,0.152],[0.140,0.800,0.146]],[[0.020,0.932,0.112],[0.016,0.890,0.126],[0.010,0.846,0.124]]],
    /* the big flat side panel: a number plate as large as it could be */
    PNL:[[[-0.150,0.905,0.116],[-0.160,0.838,0.130],[-0.176,0.770,0.128]],[[-0.300,0.890,0.124],[-0.312,0.800,0.140],[-0.330,0.708,0.134]],[[-0.470,0.892,0.124],[-0.484,0.804,0.140],[-0.504,0.716,0.134]],[[-0.632,0.928,0.112],[-0.646,0.856,0.122],[-0.664,0.786,0.118]]] },
E:{ SEAT:[[0.212,1.036,1.022,0.036,0.042],[0.155,1.028,0.992,0.052,0.068],[0.060,1.002,0.940,0.072,0.090],[-0.050,0.974,0.898,0.088,0.106],[-0.190,0.959,0.880,0.101,0.114],[-0.340,0.958,0.882,0.107,0.116],[-0.490,0.968,0.902,0.106,0.112],[-0.600,0.984,0.934,0.100,0.104],[-0.656,0.994,0.960,0.090,0.094]],
    RF:[[-0.525,0.944,0.104,0.054],[-0.650,0.976,0.113,0.060],[-0.790,1.006,0.112,0.048],[-0.930,1.032,0.104,0.034],[-1.050,1.050,0.095,0.023],[-1.120,1.056,0.086,0.015],[-1.140,1.056,0.062,0.009]],
    FF:[[0.334,0.888,0.054,0.018],[0.400,0.930,0.072,0.030],[0.480,0.960,0.088,0.042],[0.600,0.978,0.104,0.052],[0.740,0.974,0.110,0.050],[0.870,0.946,0.103,0.038],[0.970,0.904,0.086,0.024],[1.030,0.868,0.056,0.011]],
    TANK:[[0.380,1.020,0.945,0.040],[0.330,1.046,0.915,0.066],[0.262,1.052,0.900,0.076],[0.195,1.036,0.895,0.074]],
    SHR:[[[0.446,0.952,0.150],[0.410,0.850,0.190],[0.350,0.722,0.180]],[[0.315,1.000,0.124],[0.290,0.872,0.180],[0.252,0.728,0.170]],[[0.175,1.004,0.106],[0.160,0.886,0.158],[0.138,0.760,0.150]],[[0.030,0.966,0.104],[0.022,0.888,0.136],[0.008,0.802,0.132]],[[-0.110,0.920,0.108],[-0.116,0.878,0.122],[-0.124,0.834,0.120]]],
    PNL:[[[-0.128,0.918,0.110],[-0.140,0.868,0.123],[-0.154,0.818,0.121]],[[-0.270,0.904,0.118],[-0.284,0.822,0.134],[-0.302,0.738,0.129]],[[-0.415,0.914,0.120],[-0.432,0.822,0.136],[-0.454,0.724,0.130]],[[-0.555,0.940,0.112],[-0.570,0.856,0.126],[-0.590,0.768,0.121]],[[-0.672,0.970,0.102],[-0.682,0.912,0.112],[-0.695,0.850,0.107]]] },
F:{ SEAT:[[0.165,1.026,1.014,0.032,0.038],[0.110,1.014,0.978,0.048,0.062],[0.010,0.985,0.928,0.064,0.084],[-0.100,0.965,0.888,0.080,0.100],[-0.220,0.957,0.872,0.092,0.111],[-0.360,0.960,0.884,0.100,0.114],[-0.480,0.971,0.914,0.100,0.109],[-0.580,0.985,0.948,0.095,0.100],[-0.632,0.992,0.968,0.087,0.090]],
    RF:[[-0.510,0.954,0.100,0.052],[-0.620,0.976,0.107,0.062],[-0.740,0.999,0.103,0.048],[-0.860,1.018,0.095,0.034],[-0.970,1.033,0.086,0.023],[-1.052,1.040,0.076,0.014],[-1.068,1.041,0.055,0.009]],
    FF:[[0.335,0.882,0.052,0.016],[0.392,0.924,0.066,0.027],[0.462,0.957,0.077,0.040],[0.555,0.977,0.096,0.054],[0.670,0.983,0.108,0.060],[0.790,0.962,0.107,0.054],[0.890,0.920,0.094,0.041],[0.970,0.866,0.070,0.024],[1.010,0.832,0.042,0.011]],
    TANK:[[0.375,0.998,0.935,0.036],[0.322,1.032,0.905,0.060],[0.245,1.044,0.888,0.078],[0.165,1.030,0.886,0.080],[0.085,1.002,0.888,0.074]],
    SHR:[[[0.440,0.936,0.146],[0.402,0.850,0.188],[0.338,0.728,0.188],[0.284,0.640,0.170]],[[0.325,0.978,0.116],[0.300,0.880,0.174],[0.258,0.758,0.176],[0.220,0.672,0.162]],[[0.195,0.998,0.092],[0.184,0.905,0.150],[0.166,0.798,0.152],[0.150,0.728,0.144]],[[0.060,0.980,0.082],[0.054,0.922,0.126],[0.044,0.852,0.132],[0.034,0.798,0.130]],[[-0.075,0.930,0.096],[-0.078,0.904,0.112],[-0.084,0.868,0.118],[-0.090,0.836,0.118]]],
    PNL:[[[-0.092,0.906,0.103],[-0.106,0.880,0.112],[-0.120,0.852,0.113]],[[-0.235,0.892,0.114],[-0.248,0.840,0.125],[-0.264,0.782,0.123]],[[-0.370,0.912,0.118],[-0.390,0.828,0.131],[-0.414,0.738,0.125]],[[-0.515,0.945,0.111],[-0.528,0.866,0.124],[-0.546,0.786,0.118]],[[-0.655,0.982,0.099],[-0.664,0.932,0.108],[-0.676,0.882,0.103]]] },
G:{ SEAT:[[0.120,1.012,1.000,0.032,0.038],[0.075,1.003,0.964,0.050,0.063],[-0.010,0.980,0.918,0.064,0.085],[-0.105,0.963,0.882,0.079,0.101],[-0.205,0.956,0.868,0.091,0.112],[-0.325,0.960,0.884,0.100,0.117],[-0.440,0.969,0.914,0.104,0.115],[-0.545,0.982,0.946,0.100,0.107],[-0.622,0.990,0.970,0.092,0.096]],
    RF:[[-0.505,0.958,0.101,0.052],[-0.610,0.975,0.109,0.066],[-0.720,0.996,0.106,0.052],[-0.830,1.013,0.098,0.036],[-0.940,1.028,0.089,0.025],[-1.028,1.038,0.079,0.015],[-1.046,1.040,0.058,0.009]],
    FF:[[0.335,0.880,0.052,0.016],[0.390,0.922,0.064,0.026],[0.455,0.957,0.072,0.040],[0.535,0.978,0.091,0.058],[0.640,0.986,0.106,0.068],[0.750,0.970,0.109,0.062],[0.850,0.930,0.099,0.048],[0.930,0.876,0.078,0.030],[0.990,0.826,0.044,0.013]],
    TANK:[[0.372,0.990,0.930,0.034],[0.320,1.026,0.900,0.058],[0.240,1.040,0.885,0.080],[0.160,1.030,0.885,0.084],[0.080,1.004,0.885,0.076]],
    SHR:[[[0.452,0.945,0.146],[0.404,0.852,0.190],[0.330,0.726,0.192],[0.262,0.632,0.170]],[[0.335,0.980,0.112],[0.306,0.882,0.174],[0.262,0.768,0.182],[0.216,0.672,0.163]],[[0.215,1.002,0.088],[0.202,0.918,0.146],[0.182,0.824,0.156],[0.160,0.750,0.146]],[[0.085,0.996,0.075],[0.078,0.936,0.120],[0.068,0.872,0.133],[0.056,0.820,0.131]],[[-0.050,0.945,0.088],[-0.053,0.912,0.110],[-0.058,0.876,0.119],[-0.065,0.842,0.121]]],
    PNL:[[[-0.095,0.903,0.103],[-0.108,0.888,0.109],[-0.122,0.872,0.110]],[[-0.232,0.890,0.113],[-0.243,0.850,0.123],[-0.256,0.806,0.122]],[[-0.365,0.913,0.118],[-0.387,0.836,0.131],[-0.414,0.746,0.125]],[[-0.505,0.945,0.112],[-0.518,0.870,0.126],[-0.536,0.788,0.120]],[[-0.650,0.980,0.100],[-0.660,0.932,0.109],[-0.674,0.880,0.104]]] }
};
/* the outline of the seventies' and early eighties' side plates [x, y] round a middle, and how far out they stand */
const OVAL={c:[-0.405,0.764],a:0.132,b:0.104,e:2.35,z:0.157}, SQUARE={c:[-0.405,0.775],a:0.142,b:0.106,e:4.6,z:0.152};

/* where the shader paints the side number (DEC: from x0 a box w wide, its foot at y0, h high, rising by k toward the tail; z = how much of the cell's width one, two, three figures take) and the printed graphics (BL: from X0 a box XW long, from Y1 down YH) */
export const SIDE_NOW={dec:[-0.545,0.240,0.819,0.120],k:0.20,z:[1,1,1],bl:[-0.68,1.14,1.02,0.40]};
const SIDES={A:{dec:[-0.545,0.280,0.652,0.224],k:0,z:[0.62,0.64,0.80],bl:[-0.68,1.14,1.09,0.40]},B:{dec:[-0.545,0.280,0.652,0.224],k:0,z:[0.62,0.64,0.80],bl:[-0.68,1.14,1.10,0.40]},C:{dec:[-0.555,0.300,0.662,0.226],k:0,z:[0.64,0.66,0.84],bl:[-0.68,1.14,1.09,0.40]},
  D:{dec:[-0.660,0.500,0.700,0.215],k:0.04,z:[1,1,1],bl:[-0.68,1.14,1.06,0.40]},E:{dec:[-0.622,0.320,0.760,0.150],k:0.14,z:[1,1,1],bl:[-0.68,1.14,1.05,0.40]},F:{dec:[-0.575,0.262,0.806,0.128],k:0.18,z:[1,1,1],bl:[-0.68,1.14,1.03,0.42]},G:{dec:[-0.560,0.250,0.812,0.124],k:0.19,z:[1,1,1],bl:[-0.68,1.14,1.02,0.42]}};
export function sideOf(y){ const f=bikeFacts(y); return f?SIDES[f.fam]:SIDE_NOW; }

/* ---------------- the material records of this file ---------------- */
let MT=null;
function mats(K){ if(MT) return MT; const r=K.rec, one=(mt,rg,ctl,o)=>Object.assign({c:[1,1,1],mt:mt,rg:rg,tint:0,ao:1,kind:0,ctl:ctl,ctlL:ctl},o||{});   /* (ctlL: the mirrored left part keeps the code) */
  return (MT={ frame:one(0.0,0.32,8), seat:one(0.0,0.80,9,{kind:5}), rim:one(0.92,0.30,10), eng:one(0.72,0.50,11), fend:one(0.0,0.24,12,{tint:1,kind:3}), body:one(0.0,0.20,13,{tint:1}),
    alloy:r("#9b9ea4",0.88,0.42), alloyB:r("#b9bcc2",0.92,0.32), chrome:r("#cfd2d7",0.95,0.20), pipeC:r("#b3aea6",0.93,0.24), pipeN:r("#a39e95",0.92,0.28), pipeB:r("#1b1b1d",0.30,0.46), heat:r("#6d5a52",0.88,0.32), blackP:r("#17181b",0.10,0.42), dark:r("#121214",0.0,0.80), can:r("#a6a8ad",0.86,0.36), canB:r("#1d1d20",0.35,0.44),
    fin:r("#8b8e93",0.72,0.52), finB:r("#25262a",0.45,0.55), sprA:r("#9a9da3",0.86,0.42), sprg:r("#c5c8cd",0.88,0.28), sprW:r("#8d2f2a",0.10,0.40), hose:r("#0f0f11",0.0,0.58), plateB:r("#1a1a1e",0.0,0.5), rad:r("#4a4d55",0.75,0.5), usdO:r("#8b7442",0.82,0.38), usdD:r("#4a4c51",0.80,0.36), hub:r("#8f9298",0.86,0.44), hubB:r("#2a2b2f",0.60,0.50), drum:r("#a4a7ac",0.88,0.40), brush:r("#6f6f6c",0.85,0.55) }); }

/* ---------------- the body: frame, engine, exhaust, bodywork ---------------- */
function body(K,L,S){
  const {THREE,Builder,V,withMat,MAT,sheet,sweep,lathe,rod,blob,loft,superSec,Tm,cyl,across,seatRow,fendTop,fendLow,axisPt,beam,KICK,CTL}=K, B=new Builder(), M=mats(K), T=TB[S.fam], s4=(a,b,c,e)=>L>=3?a:L===2?b:L===1?c:e, v=p=>V(p[0],p[1],p[2]);
  const tube=(pts,r,mat,ao)=>B.addM(sweep(pts.map(v),r,s4(7,5,3,3),{per:s4(3,2,1,1),caps:false}),withMat(mat,{ao:ao}));
  /* ---- the frame ---- */
  B.add(rod(axisPt(0.712),axisPt(0.876),0.031,0.033,s4(14,8,6,5)),withMat(M.frame,{ao:0.9}));
  if(S.beam){ B.addM(beam(L>=1?K.SPAR:K.pick(K.SPAR,[0,2,4,5,7,8]),0.030,s4(10,6,4,4),s4(3,1,1,1)),withMat(M.frame,{ao:0.95}));
    tube(L>=1?K.CRDL:K.pick(K.CRDL,[0,2,4,6]),0.0145,M.frame,0.7); }
  else { const twinD=S.p>=2;   /* one tube down the front, two under the engine; two from the head on the late eighties' bikes */
    const cr=[[0.336,0.960,twinD?0.026:0.006],[0.292,0.780,twinD?0.044:0.006],[0.246,0.575,twinD?0.060:0.014],[0.212,0.438,0.060],[0.140,0.366,0.084],[-0.030,0.354,0.090],[-0.150,0.384,0.096],[-0.186,0.470,0.099],[-0.166,0.640,0.095],[-0.115,0.800,0.083],[-0.055,0.905,0.060]];
    tube(L>=2?cr:L===1?K.pick(cr,[0,2,3,4,6,7,8,10]):K.pick(cr,[0,2,4,6,8,10]),0.0150,M.frame,0.85);
    if(L>=1) B.add(rod(V(0.330,1.030,0),V(-0.020,0.925,0),0.019,0.017,s4(8,6,4)),withMat(M.frame,{ao:0.6})); }
  { const old=S.p===0||S.fam==="C", rail=old?[[0.010,0.930,0.045],[-0.120,0.866,0.088],[-0.360,0.852,0.100],[-0.600,0.868,0.096],[-0.735,0.905,0.070]]:[[0.000,0.915,0.050],[-0.130,0.852,0.086],[-0.360,0.852,0.092],[-0.620,0.920,0.080]],
      brace=old?[[-0.184,0.480,0.101],[-0.330,0.660,0.105],[-0.475,0.850,0.101]]:[[-0.176,0.560,0.100],[-0.350,0.710,0.101],[-0.560,0.890,0.088]];
    tube(L>=2?rail:K.pick(rail,old?[0,1,3,4]:[0,1,3]),0.0125,M.frame,0.7); if(L>=1||S.twin) tube(L>=2?brace:K.pick(brace,[0,2]),0.0115,M.frame,0.75); }
  B.add(rod(V(-0.17,0.44,-0.118),V(-0.17,0.44,0.118),0.0155,0.0155,s4(8,6,4,3)),withMat(MAT.steel,{ao:0.8}));
  if(S.p>=1&&L>=1) B.add(blob(0.150,0.018,0.088,4,s4(6,4,3),s4(14,8,6)),withMat(MAT.skid,{m:Tm(0.050,0.350,0,0,0,0.05),ao:0.85}));
  /* ---- the engine ---- */
  B.add(blob(0.166,0.112,0.094,3,s4(10,5,4,3),s4(16,8,6,6)),withMat(M.eng,{m:Tm(0.012,0.462,0),ao:0.85}));
  if(L>=3) B.add(blob(0.100,0.085,0.088,3,6,12),withMat(M.eng,{m:Tm(-0.095,0.448,0),ao:0.8}));
  if(L>=1){ B.add(lathe(L===1?[[0.080,0],[0.080,0.028],[0.066,0.038],[0.001,0.038]]:[[0.001,0],[0.079,0],[0.081,0.006],[0.081,0.028],[0.069,0.038],[0.001,0.038]],s4(24,16,10)),withMat(M.eng,{m:Tm(0.000,0.466,0.088,PI/2,0,0),uv:"none",ao:1}));
    B.add(lathe(L===1?[[0.068,0],[0.068,0.024],[0.054,0.034],[0.001,0.034]]:[[0.001,0],[0.066,0],[0.069,0.006],[0.069,0.022],[0.057,0.034],[0.001,0.034]],s4(22,16,10)),withMat(M.eng,{m:Tm(0.055,0.472,-0.086,-PI/2,0,0),uv:"none",ao:1})); }
  else { B.add(new THREE.CircleGeometry(0.078,8),withMat(M.eng,{m:Tm(0.000,0.466,0.124),uv:"none"})); B.add(new THREE.CircleGeometry(0.066,8),withMat(M.eng,{m:Tm(0.055,0.472,-0.118,0,PI,0),uv:"none"})); }
  if(L>=3){ for(let k=0;k<7;k++){ const a=k/7*TAU+0.2; B.add(cyl(0.0060,0.0060,0.010,6),withMat(MAT.bolt,{m:Tm(Math.cos(a)*0.071,0.466+Math.sin(a)*0.071,0.119,PI/2,0,0),uv:"none"})); }
    B.add(blob(0.070,0.060,0.028,3,5,10),withMat(M.eng,{m:Tm(-0.105,0.440,-0.098)})); }
  const la=S.air?0.17:0.13, ax=V(Math.sin(la),Math.cos(la),0), cb=V(0.070,0.540,0), at=t=>cb.clone().addScaledVector(ax,t);
  if(S.air){ /* the air-cooled cylinder: cooling fins from the cases to the head, the head's a little wider, square with round corners */
    const nf=s4(8,6,4,1), nj=s4(16,10,8,6), secs=[], N=V(Math.cos(la),-Math.sin(la),0), ring=(t,a,b)=>{ const c=at(t), s=[]; for(let j=0;j<nj;j++){ const q=(j+0.5)/nj*TAU, cq=Math.cos(q), sq=Math.sin(q), f=x=>Math.sign(x)*Math.pow(Math.abs(x),0.5); s.push(c.clone().addScaledVector(N,a*f(cq)).add(V(0,0,b*f(sq)))); } return s; };
    if(L<1) secs.push(ring(0.02,0.076,0.084),ring(0.275,0.084,0.090));
    else { const T0=0.018, H=0.262, st=H/nf; for(let k=0;k<nf;k++){ const t=T0+k*st, hd=k>=nf-Math.max(1,Math.round(nf*0.3)), a=hd?0.086:0.078, b=hd?0.094:0.086; if(L>=2){ secs.push(ring(t,0.056,0.060),ring(t+st*0.10,a,b),ring(t+st*0.52,a,b),ring(t+st*0.62,0.056,0.060)); } else secs.push(ring(t,0.056,0.062),ring(t+st*0.50,a,b)); } secs.push(ring(T0+H,0.040,0.044)); }
    B.add(loft(secs,{caps:true}),withMat(S.y<=1979?M.fin:M.finB,{ao:0.95,uv:"none"}));
    if(L>=2) B.add(cyl(0.012,0.010,0.036,8),withMat(MAT.steel,{m:Tm(at(0.295).x,at(0.295).y,0,0,0,-la),uv:"none"})); }
  else if(S.four){ const up=(t,x)=>Tm(at(t).x+(x||0),at(t).y,0,0,0,-la);
    B.add(blob(0.108,0.076,0.074,4,s4(6,4,3,3),s4(14,8,6,4)),withMat(M.eng,{m:Tm(at(0.095).x,at(0.095).y,0,0,0,PI/2-la),ao:0.8}));
    B.add(blob(0.084,0.046,0.086,3.4,s4(5,4,3,3),s4(12,8,6,4)),withMat(MAT.head,{m:up(0.212),ao:0.85})); if(L>=1) B.add(blob(0.072,0.030,0.080,3.6,s4(4,3,3),s4(10,8,6)),withMat(M.eng,{m:up(0.272,0.002),ao:0.8})); }
  else { /* the water-cooled two-stroke: a smooth barrel, a low head with its plug */
    B.add(blob(0.096,0.068,0.070,4,s4(6,4,3,3),s4(14,8,6,4)),withMat(M.eng,{m:Tm(at(0.090).x,at(0.090).y,0,0,0,PI/2-la),ao:0.85}));
    if(L>=1){ B.add(blob(0.066,0.026,0.070,3.4,s4(5,4,3),s4(12,8,6)),withMat(MAT.head,{m:Tm(at(0.196).x,at(0.196).y,0,0,0,-la),ao:0.85})); if(L>=2) B.add(cyl(0.011,0.010,0.034,8),withMat(MAT.steel,{m:Tm(at(0.232).x,at(0.232).y,0,0,0,-la),uv:"none"})); } }
  if(L>=1){ B.add(rod(V(0.030,0.690,0),V(-0.075,0.722,0),0.026,0.030,s4(8,6,5)),withMat(M.alloy,{ao:0.7})); B.add(rod(V(-0.070,0.720,0),V(-0.190,0.762,0),0.034,0.050,s4(8,6,5)),withMat(M.dark,{ao:0.7})); }   /* the carburettor and its boot */
  if(!S.air){ B.addM(new THREE.BoxGeometry(0.030,s4(0.240,0.240,0.240,0.220),0.088),withMat(M.rad,{m:Tm(0.300,0.812,0.104,0,0,-0.42),ao:0.7}));
    if(L>=3) for(let k=0;k<9;k++){ const q=(k-4)*0.026; B.addM(new THREE.BoxGeometry(0.004,0.004,0.086),withMat(MAT.aluD,{m:Tm(0.300+Math.sin(0.42)*q+0.0155*Math.cos(0.42),0.812+Math.cos(0.42)*q-0.0155*Math.sin(0.42),0.104,0,0,-0.42),uv:"none",ao:0.8})); }
    if(L>=2) B.add(sweep([V(0.258,0.710,0.090),V(0.228,0.640,0.106),V(0.180,0.580,0.112),V(0.120,0.535,0.104)],0.0115,s4(7,5,4),{per:s4(3,1,1),caps:true}),withMat(M.hose,{ao:0.75})); }
  /* ---- the airbox under the seat (dark) ---- */
  { const n=s4(10,8,6,4), low=S.p===0||S.fam==="C"; B.add(loft(low?[superSec(-0.175,0,0.782,0.074,0.066,3.5,n),superSec(-0.330,0,0.768,0.086,0.086,3.5,n),superSec(-0.480,0,0.800,0.080,0.052,3.5,n)]:[superSec(-0.110,0,0.800,0.082,0.080,3.5,n),superSec(-0.360,0,0.828,0.096,0.084,3.5,n),superSec(-0.600,0,0.940,0.092,0.024,3.5,n)],{}),withMat(M.dark,{ao:0.8})); }
  /* ---- the exhaust ---- */
  exhaust(K,B,L,S,M);
  /* ---- the bodywork ---- */
  plastics(K,B,L,S,M,T);
  /* ---- the kick lever, pegs, pedals: the same places as today's (the riders' feet are there) ---- */
  { const KK=KICK, a0=KK.TH0, tip=V(KK.PX+KK.ARM*Math.cos(a0),KK.PY+KK.ARM*Math.sin(a0),KK.ZA), ms=s4(8,6,5,3);
    if(L>=1){ if(L>=2) B.add(cyl(0.016,0.016,0.075,ms),withMat(MAT.lever,{kind:7,tint:0,m:Tm(KK.PX,KK.PY,0.1355,PI/2,0,0),uv:"none",ao:0.9}));
      B.add(rod(V(KK.PX,KK.PY,KK.ZA),tip,0.0125,0.0095,ms),withMat(MAT.lever,{kind:7,tint:0,uv:"none",ao:0.95}));
      if(L>=2) B.add(cyl(0.0130,0.0130,0.0255,ms),withMat(MAT.lever,{kind:7,tint:0,m:Tm(tip.x,tip.y,0.1728,PI/2,0,0),uv:"none",ao:0.95}));
      B.add(cyl(KK.BAR,KK.BAR,KK.ZE-KK.ZB,ms),withMat(MAT.steel,{kind:7,tint:0,m:Tm(tip.x,tip.y,(KK.ZB+KK.ZE)/2,PI/2,0,0),uv:"none",ao:0.95})); }
    if(L>=1){ B.addM(new THREE.BoxGeometry(S.p<=1?0.070:0.10,0.016,S.p<=1?0.030:0.036),withMat(MAT.steel,{m:Tm(-0.075,0.419,0.205),ao:0.9})); B.addM(rod(V(-0.075,0.422,0.110),V(-0.075,0.424,0.222),0.0105,0.0105,s4(6,4,3)),withMat(M.brush));
      B.add(rod(V(CTL.BP[0],CTL.BP[1],0.152),V(0.004,0.418,0.206),0.0085,0.007,s4(5,5,4)),withMat(MAT.steel,{ctl:4})); B.add(new THREE.BoxGeometry(0.038,0.010,0.036),withMat(MAT.steel,{ctl:4,m:Tm(0.014,0.423,0.212)})); }
    if(L>=3){ for(const ex of [-0.030,0.030]) for(let k=0;k<5;k++) B.addM(cyl(0.0034,0.0006,0.0075,4),withMat(MAT.steel,{m:Tm(-0.075+ex,0.4295,0.190+k*0.0075),uv:"none",ao:0.9}));
      B.add(rod(V(CTL.GS[0],CTL.GS[1],-0.126),V(0.034,0.449,-0.186),0.0075,0.0070,5),withMat(MAT.steel,{ctl:5})); B.add(rod(V(0.036,0.450,-0.180),V(0.036,0.450,-0.218),0.0085,0.0085,5),withMat(MAT.rubber,{ctl:5})); } }
  return B;
}
/* the exhaust of the time: a path [x, y, z], how fat the belly gets and where, the silencer (from, along, length, radius) */
const UP=[[0.150,0.704,0.010],[0.212,0.704,0.028],[0.266,0.664,0.056],[0.288,0.596,0.084],[0.276,0.526,0.110],[0.232,0.480,0.133],[0.168,0.478,0.149],[0.092,0.530,0.156],[-0.015,0.612,0.150],[-0.140,0.668,0.139],[-0.270,0.700,0.132],[-0.400,0.716,0.134]];
const UPI=UP.map((p,i)=>i<8?p:[p[0],p[1]-(i-7)*0.0035,p[2]-(i-7)*0.0062]);   /* the seventies': it slips in behind the number plate */
const LOWP=[[0.150,0.690,0.000],[0.240,0.664,0.018],[0.280,0.545,0.030],[0.232,0.395,0.036],[0.095,0.316,0.044],[-0.080,0.312,0.074],[-0.230,0.374,0.130],[-0.360,0.474,0.162],[-0.480,0.556,0.168]];
const EXH={A:{path:LOWP,r0:0.017,r1:0.034,mid:0.50,w:0.72,mat:"pipeB",can:[[-0.470,0.549,0.168],[-0.940,0.340,0.0],0.34,0.0215,"canB"]},
  B:{path:UPI,r0:0.018,r1:0.041,mid:0.40,w:0.66,mat:"pipeC",can:[[-0.390,0.702,0.112],[-0.970,0.240,0.03],0.36,0.0270,"canB"]},
  C:{path:UPI,r0:0.018,r1:0.043,mid:0.40,w:0.66,mat:"pipeB",can:[[-0.390,0.702,0.112],[-0.955,0.295,0.03],0.36,0.0310,"can"]},
  D:{path:UP,r0:0.018,r1:0.046,mid:0.40,w:0.68,mat:"pipeB",can:[[-0.385,0.713,0.133],[-0.930,0.365,0.01],0.31,0.0385,"can"]},
  E:{path:UP,r0:0.019,r1:0.048,mid:0.38,w:0.70,mat:"pipeN",can:[[-0.380,0.712,0.132],[-0.920,0.390,0.01],0.31,0.0430,"can"]},
  F:{path:UP,r0:0.019,r1:0.050,mid:0.37,w:0.70,mat:"pipeN",can:[[-0.375,0.710,0.130],[-0.910,0.412,0.01],0.275,0.0440,"can"]},
  G:{path:UP,r0:0.019,r1:0.050,mid:0.37,w:0.70,mat:"pipeN",can:[[-0.375,0.710,0.130],[-0.905,0.424,0.01],0.275,0.0440,"can"]}};
function exhaust(K,B,L,S,M){
  const {THREE,V,withMat,MAT,sweep,lathe,HDR}=K, s4=(a,b,c,e)=>L>=3?a:L===2?b:L===1?c:e, v=p=>V(p[0],p[1],p[2]), E=EXH[S.fam]; let can=E.can;
  if(S.four){ const h=(L>=1?HDR:K.pick(HDR,[0,2,4,6,9])).map(v); B.add(sweep(h,t=>0.0225-0.002*t,s4(10,6,5,4),{per:s4(3,1,1,1),caps:false}),withMat(MAT.exh,{ao:0.95})); if(L>=1) B.add(sweep(HDR.slice(0,3).map(v),0.0232,s4(10,6,5),{per:s4(3,1,1),caps:false}),withMat(MAT.heat,{ao:0.95}));
    can=[[-0.335,0.690,0.124],[-0.925,0.380,0.012],0.50,0.0560,"can"]; }
  else { const pts=L>=1?E.path:K.pick(E.path,E.path.length>9?[0,2,4,5,7,9,11]:[0,2,3,5,6,8]), rad=t=>{ const q=clamp((t-E.mid)/(E.w*0.5),-1,1); return E.r0+E.r1*Math.pow(0.5+0.5*Math.cos(q*PI),0.85); };
    B.add(sweep(pts.map(v),rad,s4(12,8,6,4),{per:s4(4,2,1,1),caps:false}),withMat(M[E.mat],{ao:0.98}));
    if(L>=2&&E.mat!=="pipeB") B.add(sweep(E.path.slice(0,3).map(v),t=>rad(t*0.13)+0.0006,s4(12,8,6),{per:s4(3,2,1),caps:false}),withMat(M.heat,{ao:0.95})); }
  const D=v(can[1]).normalize(), P=v(can[0]), Q=new THREE.Quaternion().setFromUnitVectors(V(0,1,0),D), len=can[2], r=can[3], sx=S.four?1.10:1, m=new THREE.Matrix4().compose(P,Q,V(sx,1,S.four?0.92:1));
  B.add(lathe(L>=2?[[r*0.42,0],[r*0.96,0.030],[r,0.045],[r,len-0.045],[r*0.94,len-0.030],[r*0.62,len],[0.001,len]]:[[r*0.42,0],[r,0.036],[r,len-0.030],[r*0.60,len],[0.001,len]],s4(20,10,7,5)),withMat(M[can[4]],{m:m,uv:"none",ao:1}));
  if(L>=1){ const e=P.clone().addScaledVector(D,len), me=new THREE.Matrix4().compose(e,Q,V(1,1,1)), ro=S.four?0.021:Math.min(0.0135,r*0.55); B.add(lathe([[ro,-0.004],[ro,S.four?0.012:0.030],[ro*0.80,S.four?0.012:0.030],[0.001,0.004]],s4(12,8,6)),withMat(MAT.cap,{m:me,uv:"none"})); }
}
/* the bodywork: seat, tank, shrouds, panels or plates, the rear fender */
function plastics(K,B,L,S,M,T){
  const {V,withMat,MAT,sheet,lathe,rod,blob,Tm,across,seatRow,fendTop,fendLow,pickv,pick}=K, s4=(a,b,c,e)=>L>=3?a:L===2?b:L===1?c:e, P=withMat(M.body,{ao:1});
  /* the seat */
  const n=T.SEAT.length, sr=L>=1?T.SEAT:pick(T.SEAT,[0,1,2,4,n-2,n-1]);
  B.add(sheet(sr.map(r=>seatRow(r,s4(7,4,4,3))),[0,1,0],{su:s4(2,1,1,1)}),withMat(M.seat,{ao:1}));
  { const r=T.SEAT[n-1]; B.add(sheet([across(r[0],[[0,r[1]],[r[3],r[1]-0.004],[r[4],r[2]]]),across(r[0]+0.012,[[0,r[2]-0.014],[r[3]*0.9,r[2]-0.016],[r[4]*0.94,r[2]-0.018]])],[-1,0,0]),withMat(M.seat,{ao:0.7})); }
  /* the fuel tank: round and in the team's colour before the shrouds took over */
  if(T.TANK){ const h=t=>t[1]-t[2], fr=L>=3?[[0,1],[0.40,0.985],[0.74,0.90],[0.95,0.72],[1.0,0.48],[0.96,0.20],[0.86,0]]:L>=1?[[0,1],[0.62,0.94],[0.97,0.68],[0.98,0.28],[0.84,0]]:[[0,1],[0.90,0.76],[0.90,0]], tk=L>=1?T.TANK:pick(T.TANK,T.TANK.length>6?[0,1,2,4,6]:[0,1,2,T.TANK.length-1]);
    const box=S.p>=1?0.45:0;   /* (the eighties' tanks are flatter on top and at the sides) */
    B.add(sheet(tk.map(t=>across(t[0],fr.map(q=>{ const z=q[0], y=q[1]; return [t[3]*(z+(z>0.3&&z<0.99?box*0.10:0)),t[2]+h(t)*(y+(y<1&&y>0.6?box*0.10*(1-y)*3:0))]; }))),[0,1,0],{su:s4(3,1,1,1)}),P);
    if(L>=1){ const c=S.p<=1?[0.215,T.TANK[2][1]-0.001]:[0.262,T.TANK[2][1]-0.004]; B.add(lathe([[0.031,0],[0.031,0.013],[0.025,0.019],[0.001,0.019]],s4(14,8,6)),withMat(S.p===0?M.chrome:MAT.cap,{m:Tm(c[0],c[1],0,0,0,-0.08),uv:"none"})); }
    if(S.p===0&&L>=2) B.addM(blob(0.070,0.045,0.012,2.5,s4(4,3),s4(10,8)),withMat(MAT.rubber,{m:Tm(0.095,0.965,0.104,0,-0.16,-0.18),uv:"none"})); }   /* the knee rubbers */
  /* the shrouds round the radiators */
  if(T.SHR){ const V4=T.SHR[0].length>3, k=T.SHR.length, hu=L>=2?T.SHR.map((r,i)=>i):k>4?[0,1,2,4]:[0,1,3], su=s4(3,1,1,1), roll=L>=1?[-0.008,0.006,-0.024]:null;
    B.addM(sheet(pickv(T.SHR,hu,[0,1]),[0,0,1],{su:su,roll:roll,e:1}),P); B.addM(sheet(pickv(T.SHR,hu,V4?(L>=2?[1,2,3]:[1,3]):[1,2]),[0,0,1],{su:su,roll:roll,e:3}),P);
    if(L>=1) B.addM(sheet(pickv(T.SHR,L>=2?[0,1,2]:[0,1],[0,1,V4?3:2]).map(r=>r.map(p=>[p[0]-0.012,p[1]+0.004,p[2]-0.013])),[0,0,-1]),withMat(MAT.side,{ao:0.7})); }
  /* the side panels, or the plates of the older ones */
  if(T.PNL){ const k=T.PNL.length, pk=L>=1?T.PNL.map((r,i)=>i):k>4?[0,2,4]:[0,1,3], su=s4(3,1,1,1), roll=L>=1?[0.004,0.004,-0.016]:null;
    B.addM(sheet(pickv(T.PNL,pk,[0,1]),[0,0,1],{su:su,roll:roll,e:4}),P); B.addM(sheet(pickv(T.PNL,pk,[1,2]),[0,0,1],{su:su,roll:roll,e:6}),P);
    if(L>=1) B.addM(sheet(pickv(T.PNL,k>4?[2,3,4]:[1,2,3],[0,2]).map(r=>r.map(p=>[p[0]+0.004,p[1]+0.004,p[2]-0.015])),[0,0,-1]),withMat(MAT.side,{ao:0.6}));
    /* the black cover in the corner behind the engine */
    const cv=[[[-0.070,0.880,0.092],[-0.150,0.765,0.104],[-0.206,0.660,0.100]],[[-0.200,0.850,0.102],[-0.250,0.745,0.113],[-0.300,0.650,0.106]],[[-0.340,0.800,0.108],[-0.370,0.740,0.114],[-0.400,0.690,0.108]]]; B.addM(sheet(L>=1?cv:pickv(cv,[0,2],[0,2]),[0,0,1],{su:su}),withMat(MAT.tank,{ao:0.85})); }
  else { const O=S.p===0?OVAL:SQUARE, ns=s4(28,18,14,9), f=x=>Math.sign(x)*Math.pow(Math.abs(x),2/O.e), pt=(a,k,dz)=>[O.c[0]+O.a*k*f(Math.cos(a)),O.c[1]+O.b*k*f(Math.sin(a)),O.z+dz-0.018*Math.abs(k*f(Math.cos(a)))*0.6], Pq=[], I=[];
    /* a dished plate: a middle point, the outline, a turned-in rim */
    Pq.push(O.c[0],O.c[1],O.z+0.004); for(let j=0;j<ns;j++){ const a=j/ns*TAU, q=pt(a,1,0); Pq.push(q[0],q[1],q[2]); } for(let j=0;j<ns;j++) I.push(0,1+j,1+(j+1)%ns);
    B.addM(K.makeGeo(Pq,I),withMat(M.body,{ao:1})); if(L>=1) B.addM(K.makeGeo(Pq.map((x,i)=>i%3===2?x-0.010:x),I.map((x,i)=>i%3===1?I[i+1]:i%3===2?I[i-1]:x)),withMat(M.plateB,{ao:0.7}));
    if(L>=2) B.addM(rod(V(-0.30,0.850,0.100),V(-0.35,0.820,0.150),0.006,0.006,4),withMat(MAT.steel,{ao:0.7})); }
  /* the rear fender: a thin sheet; the seventies' one stands on a wire loop */
  const m=T.RF.length, fr=L>=1?T.RF:pick(T.RF,[0,1,3,m-2,m-1]);
  B.add(sheet(fr.map(r=>fendTop(r,s4(7,4,4,3))),[0,1,0],{su:s4(2,1,1,1)}),withMat(M.fend,{ao:1}));
  B.add(sheet((L>=2?fr:pick(T.RF,L===1?[0,2,4,m-1]:[0,3,m-1])).map((r,i,a)=>fendLow(r,3,i===a.length-1)),[0,-1,0]),withMat(M.fend,{ao:0.62}));
  if(S.p===0&&L>=2) B.addM(K.sweep([V(-0.560,0.862,0.092),V(-0.700,0.880,0.098),V(-0.820,T.RF[3][1]-0.040,0.088)],0.0058,s4(6,4),{per:s4(3,1),caps:false}),withMat(MAT.steel,{ao:0.7}));
}

/* ---------------- the steered front ---------------- */
const PLT={A:[0.272,0.236,"o"],B:[0.278,0.240,"o"],C:[0.262,0.236,"s"],D:[0.252,0.250,"s"],E:[0.244,0.272,"t"],F:[0.232,0.268,"m"],G:[0.228,0.264,"m"]};
function plateGeo(K,S,nx,ny,side){
  const k=PLT[S.fam][2], w=k==="o"?v=>Math.sqrt(Math.max(0.03,1-Math.pow(Math.abs(2*v),2.5))):k==="s"?v=>1-0.42*Math.pow(Math.abs(2*v),7):k==="t"?v=>v>0?1-0.24*Math.pow(2*v,6):1-0.30*Math.pow(-2*v,1.6):v=>v>0.30?1-0.34*(v-0.30)/0.20:v>-0.10?1:1-0.40*Math.pow((-0.10-v)/0.40,1.3), rows=[];
  for(let i=0;i<=ny;i++){ const u=0.5-i/ny, v=k==="o"||k==="s"?0.5*Math.sin(u*PI):u, ww=w(v), r=[]; for(let j=0;j<=nx;j++){ const x=(j/nx-0.5)*ww; r.push([x,v,-0.020*4*x*x-(side<0?0.0045:0)]); } rows.push(r); }
  return K.sheet(rows,[0,0,side]);
}
function steer(K,L,S){
  const {THREE,Builder,V,withMat,MAT,sheet,sweep,rod,blob,cyl,Tm,fendTop,fendLow,axisPt,forkPt,UA,NF,FRK,RAKE,BARS,PLATE}=K, B=new Builder(), M=mats(K), T=TB[S.fam], s4=(a,b,c,e)=>L>=3?a:L===2?b:L===1?c:e, zf=0.105, sg=s4(12,8,6,4), E=new THREE.Euler(0,0,RAKE), Q=new THREE.Quaternion().setFromEuler(E), one=V(1,1,1);
  /* the fork's fixed half: the upside-down fork's fat outer tubes, or the slim chrome tubes of a conventional one */
  for(const sd of [-1,1]){
    if(S.usd){ B.add(rod(forkPt(FRK.UP0).setZ(sd*zf),forkPt(FRK.UP1).setZ(sd*zf),0.0265,0.0285,sg,L<3),withMat(S.y>=2003?M.usdO:M.usdD,{ao:1})); if(L>=1) B.add(rod(forkPt(FRK.UP0-0.016).setZ(sd*zf),forkPt(FRK.UP0+0.010).setZ(sd*zf),0.0290,0.0290,sg),withMat(MAT.black,{ao:0.85})); }
    else { const r=S.p===0?0.0195:S.p===1?0.0212:0.0228; B.add(rod(forkPt(0.300).setZ(sd*zf),forkPt(FRK.UP1).setZ(sd*zf),r,r,sg,L<3),withMat(M.chrome,{ao:1})); }
    if(L>=3) B.add(rod(forkPt(FRK.LO-0.020).setZ(sd*zf),forkPt(FRK.LO+0.022).setZ(sd*zf),0.0335,0.0335,sg),withMat(M.alloy,{ao:0.9}));
    if(L>=1){ const t=forkPt(FRK.UP1).setZ(sd*zf); B.add(cyl(S.usd?0.0285:0.0225,S.usd?0.0285:0.0225,0.014,s4(12,8,5)),withMat(S.usd?MAT.gold:M.alloyB,{m:new THREE.Matrix4().compose(t.addScaledVector(UA,0.007),Q,one)})); } }
  /* the front fender */
  { const m=T.FF.length, fr=L>=1?T.FF:pickE(T.FF,[0,1,3,4,m-2,m-1]);
    B.add(sheet(fr.map(r=>fendTop(r,s4(7,4,4,3))),[0,1,0],{su:s4(2,1,1,1)}),withMat(M.fend,{ao:1}));
    B.add(sheet((L>=2?fr:pickE(T.FF,L===1?[0,2,4,m-2,m-1]:[0,3,m-1])).map((r,i,a)=>fendLow(r,3,i===a.length-1)),[0,-1,0]),withMat(M.fend,{ao:0.62})); }
  /* the clamps */
  const fa=(s,off)=>axisPt(s).addScaledVector(NF,off), cl=S.p<=2?M.alloy:MAT.anod;
  B.add(blob(0.036,0.015,0.134,3.2,s4(6,4,3,2),s4(14,10,8,6)),withMat(cl,{m:new THREE.Matrix4().compose(fa(FRK.HI,0.012),Q,one),ao:0.9}));
  B.add(blob(0.042,0.020,0.138,3.2,s4(6,4,3,2),s4(14,10,8,6)),withMat(cl,{m:new THREE.Matrix4().compose(fa(FRK.LO,0.010),Q,one),ao:0.8}));
  /* the bars: a braced steel bar; a foam roll round the brace from 1980 on */
  if(L>=1) for(const sd of [-1,1]) B.add(rod(V(0.322,1.140,sd*0.045),V(0.313,1.172,sd*0.045),0.018,0.016,s4(8,6,4)),withMat(cl,{ao:0.9}));
  const bar=[V(0.310,1.178,0.0),V(0.310,1.179,0.060),V(0.304,1.190,0.110),V(0.280,1.211,0.180),V(0.246,1.2195,0.250),V(0.222,1.220,0.310),V(0.220,1.220,0.410)], bm=S.p===0?M.chrome:S.p<=2?MAT.black:S.y>=2003?MAT.anodG:M.alloy;
  B.addM(sweep(L>=1?bar:[bar[0],bar[2],bar[4],bar[6]],0.0112,s4(10,5,4,3),{per:s4(3,1,1,1),caps:L>=3}),withMat(bm,{ao:1}));
  if(L>=1){ B.add(rod(V(0.286,1.236,-0.122),V(0.286,1.236,0.122),0.0072,0.0072,s4(8,5,4)),withMat(bm)); B.addM(rod(V(0.286,1.236,0.122),V(0.284,1.207,0.170),0.0072,0.0072,s4(6,4,3)),withMat(bm)); }
  if(S.pad) B.add(S.p>=3?blob(0.028,0.028,0.092,5,s4(4,3,3,2),s4(12,8,6,6)):cyl(0.026,0.026,0.150,s4(12,8,6,5)),withMat(MAT.accent,{m:S.p>=3?Tm(0.292,1.226,0,0,0,0.35):Tm(0.286,1.236,0,PI/2,0,0),ao:0.95,rg:S.p>=3?0.40:0.70}));
  /* grips, levers (their places and codes are today's: the hands hold them) */
  if(L<1) B.addM(cyl(0.0185,0.0185,0.125,4),withMat(MAT.grip,{m:Tm(0.220,1.220,0.362,PI/2,0,0)}));
  else { const g0=B.P.length;
    B.addM(cyl(0.0182,0.0188,0.125,s4(12,7,5)),withMat(MAT.grip,{m:Tm(0.400,1.120,0.362,PI/2,0,0),ao:1,ctl:3}));
    if(L>=3){ B.addM(cyl(0.0205,0.0205,0.034,10),withMat(MAT.black,{m:Tm(0.400,1.120,0.282,PI/2,0,0),ctl:3})); for(let k=0;k<6;k++) B.add(cyl(0.0191,0.0191,0.0042,12),withMat(MAT.rubber,{m:Tm(0.400,1.120,-0.31-k*0.0175,PI/2,0,0)}));
      for(let k=0;k<5;k++){ const a=k/5*TAU+0.3; B.add(new THREE.BoxGeometry(0.0042,0.0030,0.112),withMat(MAT.rubber,{ctl:3,m:Tm(0.400+Math.cos(a)*0.0188,1.120+Math.sin(a)*0.0188,0.362,0,0,a+PI/2)})); }
      B.addM(blob(0.034,0.018,0.021,3,4,8),withMat(M.alloy,{m:Tm(0.414,1.100,0.262),ao:0.9})); }
    B.addM(sweep([V(0.420,1.101,0.262),V(0.440,1.097,0.290),V(0.452,1.091,0.345),V(0.452,1.087,0.392),V(0.444,1.084,0.418)],t=>[0.0046-0.0010*t,0.0088-0.0016*t],s4(7,4,3),{per:s4(3,1,1),caps:true}),withMat(S.p<=2?M.alloyB:MAT.lever,{ao:1,ctl:1,ctlL:2}));
    B.shift(g0,BARS.x,BARS.y); }
  /* cables: throttle, clutch, the front brake's cable or line */
  if(L>=1){ const cs=s4(6,4,3), cp={per:s4(3,2,1),caps:false}, dn=S.discF?-1:1;
    B.add(sweep([V(0.238,1.222,0.248),V(0.285,1.226,0.225),V(0.360,1.180,0.186),forkPt(0.82).setZ(0.150).addScaledVector(NF,0.050),forkPt(0.725).setZ(dn<0?0.060:0.142).addScaledVector(NF,0.040),forkPt(0.62).setZ(dn*0.138).addScaledVector(NF,0.036),forkPt(0.46).setZ(dn*0.139).addScaledVector(NF,0.030)],0.0042,cs,cp),withMat(M.hose,{ao:0.9}));
    B.add(sweep([V(0.240,1.204,-0.262),V(0.290,1.212,-0.238),V(0.365,1.165,-0.186),V(0.388,1.095,-0.120),V(0.376,1.030,-0.064),V(0.348,0.985,-0.036)],0.0040,cs,cp),withMat(MAT.cable,{ao:0.9}));
    if(L>=2) B.add(sweep([V(0.226,1.204,0.276),V(0.262,1.196,0.245),V(0.330,1.140,0.172),V(0.354,1.080,0.112),V(0.350,1.020,0.070),V(0.328,0.975,0.052)],0.0034,cs,cp),withMat(MAT.cable,{ao:0.9}));
    if(L>=3&&S.discF) B.add(blob(0.026,0.020,0.019,3,4,8),withMat(MAT.anod,{m:Tm(0.226,1.228,0.255),ao:0.9})); }
  /* the front number plate of its time (its face is kind 6: the shader paints the number on it) */
  { const q=PLT[S.fam], m=new THREE.Matrix4().compose(V(PLATE.X+(S.p===0?0.012:0.004),PLATE.Y-(S.p===0?0.004:0),0),new THREE.Quaternion().setFromEuler(new THREE.Euler(0,PI/2,RAKE,"ZYX")),V(q[0],q[1],1)), nx=s4(10,6,4,1), ny=S.p<=1?s4(10,8,6,4):s4(8,5,4,3);
    B.add(plateGeo(K,S,nx,ny,1),withMat(MAT.plateF,{m:m,uv:"none",ao:1})); if(L>=1) B.add(plateGeo(K,S,L===1?2:nx,ny,-1),withMat(M.plateB,{m:m,uv:"none",ao:0.9,ctl:6}));
    if(L>=2) B.addM(rod(V(0.312,1.198,0.070),V(0.366,1.168,0.070),0.006,0.006,4),withMat(MAT.black)); }
  return B;
}
const pickE=(t,ks)=>ks.map(k=>t[k]);

/* ---------------- the fork's moving half ---------------- */
function fork(K,L,S){
  const {THREE,Builder,V,withMat,MAT,sweep,rod,blob,Tm,forkPt,NF,FA,FRK,RAKE,guardSheet}=K, B=new Builder(), M=mats(K), s4=(a,b,c,e)=>L>=3?a:L===2?b:L===1?c:e, zf=0.105, sg=s4(14,8,6,4), Q=new THREE.Quaternion().setFromEuler(new THREE.Euler(0,0,RAKE)), one=V(1,1,1);
  for(const sd of [-1,1]){
    if(S.usd) B.add(rod(forkPt(0.0).setZ(sd*zf),forkPt(FRK.UP0+(L>=1?0.12:0.02)).setZ(sd*zf),0.0225,0.0225,s4(14,6,4,3),true),withMat(MAT.upper,{ao:0.95}));
    else { /* the sliders of a conventional fork: thick cast legs from the axle to half way up, a rubber lip on top; they rise over the chrome tubes with the wheel */
      const top=S.p===0?0.390:S.p===1?0.405:0.415, r=S.p===0?0.0270:S.p===1?0.0290:0.0305; B.add(rod(forkPt(-0.022).setZ(sd*zf),forkPt(top).setZ(sd*zf),r+0.0020,r,sg,L<3),withMat(S.p===2?M.alloy:M.alloyB,{ao:1}));
      if(L>=1) B.add(rod(forkPt(top-0.006).setZ(sd*zf),forkPt(top+0.022).setZ(sd*zf),r+0.0022,r-0.0030,s4(14,8,5),true),withMat(MAT.rubber,{ao:0.9})); }
    if(L>=1) B.add(blob(0.034,0.040,0.021,3,s4(4,3,3),s4(8,6,4)),withMat(S.usd?MAT.anodG:M.alloyB,{m:new THREE.Matrix4().compose(FA.clone().setZ(sd*(zf-0.012)),Q,one),ao:0.9}));
    if(L>=3) B.add(rod(FA.clone().setZ(sd*0.062),FA.clone().setZ(sd*0.122),0.0105,0.0105,8),withMat(MAT.steel,{ao:0.9}));
    if(S.usd) B.add(guardSheet(sd,zf,s4(8,5,4,3),s4([0,1,2,3,4],[0,2,4],[0,2,4],[0,1,4])),withMat(M.fend,{ao:1}));
    else if(S.guard&&L>=1) B.add(guardSheet(sd,zf+0.002,s4(6,4,3),L>=3?[1,2,3,4]:[1,4]),withMat(M.fend,{ao:1})); }
  if(L>=1){
    if(S.discF){ B.add(blob(0.034,0.040,0.020,3,s4(4,3,3),s4(8,5,4)),withMat(MAT.anodG,{m:Tm(FA.x-0.092,FA.y+0.070,-0.060,0,0,0.65),ao:0.9})); }
    else { /* the drum's torque arm and the cable's end on the right leg */
      B.add(rod(V(FA.x-0.012,FA.y+0.072,0.074),forkPt(0.235).setZ(0.090),0.0075,0.0075,s4(6,4,3)),withMat(M.alloyB,{ao:0.95})); }
    if(L>=2) B.add(sweep([forkPt(0.47).setZ(S.discF?-0.139:0.139),forkPt(0.36).setZ(S.discF?-0.142:0.142),forkPt(0.22).setZ(S.discF?-0.142:0.140),V(0.655,0.470,S.discF?-0.098:0.090)],0.0042,s4(6,4),{per:s4(3,2),caps:false}),withMat(M.hose,{ao:0.85})); }
  return B;
}

/* ---------------- the swing arm with the chain (in the pivot's frame, the arm along -X) ---------------- */
function swing(K,L,S){
  const {THREE,Builder,V,withMat,MAT,rod,blob,boxLoft,Tm,box3,BIKE,PIVOT,RA,ARM}=K, B=new Builder(), M=mats(K), s4=(a,b,c,e)=>L>=3?a:L===2?b:L===1?c:e, R=ARM;
  const am=S.p===0?(S.y<=1976?M.frame:M.alloy):S.p<=1?M.alloyB:M.alloy;
  for(const sd of [-1,1]){
    if(S.p===0&&S.y<=1976) B.add(rod(V(0,0,sd*0.090),V(-R-0.010,0,sd*0.090),0.0190,0.0155,s4(10,6,4,3),L<3),withMat(am,{ao:0.95,uv:"none"}));
    else { const h=S.p===0?0.036:S.p===1?0.044:0.052, st=S.p<=1?[[0.0,h*1.15],[0.30,h],[R+0.014,h*0.92]]:[[0.0,h*1.55],[0.14,h*1.35],[0.34,h*1.02],[R-0.03,h],[R+0.014,h*0.95]]; B.add(boxLoft((L>=1?st:[st[0],st[st.length-1]]).map(p=>[-p[0],sd*0.089,0,S.p===0?0.0130:0.0160,p[1]/2])),withMat(am,{ao:0.95,uv:"none"})); }
    if(L>=1) B.add(blob(0.032,0.026,0.010,3,s4(4,3,3),s4(8,5,4)),withMat(M.alloyB,{m:Tm(-R,0,sd*0.102),ao:0.9,uv:"none"}));
    if(L>=3) B.add(rod(V(-R-0.008,0,sd*0.095),V(-R-0.008,0,sd*0.12),0.0105,0.0105,8),withMat(MAT.steel,{uv:"none"})); }
  if(L>=1) B.add(rod(V(-0.065,0,-0.09),V(-0.065,0,0.09),0.016,0.016,s4(8,6,5)),withMat(am,{ao:0.8,uv:"none"}));
  if(L>=3) B.add(rod(V(-R,0,-0.12),V(-R,0,0.12),0.0105,0.0105,8),withMat(MAT.steel,{uv:"none"}));
  { const fsx=BIKE.CHAIN_SPROCKET.x-PIVOT.x, fsy=BIKE.CHAIN_SPROCKET.y-PIVOT.y, rot=Math.atan2(RA.y-PIVOT.y,RA.x-PIVOT.x)-PI, c=Math.cos(-rot), s=Math.sin(-rot), fx=fsx*c-fsy*s, fy=fsx*s+fsy*c, rs=0.1170, fr=0.030, a1=V(fx,fy+fr,-0.058), a2=V(-R,rs,-0.058), b1=V(fx,fy-fr,-0.058), b2=V(-R,-rs,-0.058);
    if(L>=1){ B.add(box3(a1,a2,0.011,0.0075),withMat(MAT.chain,{ao:0.7,uv:"none"})); B.add(box3(b1,b2,0.011,0.0075),withMat(MAT.chain,{ao:0.7,uv:"none"})); }
    if(L>=3) for(const [p0,p1] of [[a1,a2],[b1,b2]]){ const len=p0.distanceTo(p1), nL=Math.floor(len/0.0159), ang=Math.atan2(p1.y-p0.y,p1.x-p0.x); for(let k=0;k<nL;k++){ const p=p0.clone().lerp(p1,(k+0.5)/nL), o=k%2===0, dz=o?0.0063:0.0048; for(const sz of [-1,1]) B.add(new THREE.BoxGeometry(0.0180,o?0.0112:0.0096,0.0013),withMat(o?MAT.link:MAT.linkD,{m:Tm(p.x,p.y,p.z+sz*dz,0,0,ang),uv:"none",ao:0.8})); } }
    /* the chain guide by the sprocket; the late eighties cover the chain's side with plastic */
    if(L>=1){ B.add(new THREE.BoxGeometry(0.070,0.060,0.020),withMat(MAT.black,{m:Tm(-R+0.165,-0.062,-0.060),uv:"none",ao:0.8})); if(S.p===2) B.add(new THREE.BoxGeometry(0.150,0.052,0.006),withMat(M.fend,{m:Tm(-0.115,0.040,-0.112,0,0,-0.06),uv:"none",ao:0.9})); } }
  if(S.discR){ if(L>=1) B.add(blob(0.038,0.030,0.020,3,s4(4,3,3),s4(8,5,4)),withMat(MAT.anodG,{m:Tm(-R+0.034,-0.088,0.074,0,0,-0.3),ao:0.9,uv:"none"})); }
  else if(L>=1) B.add(rod(V(-R+0.020,-0.066,0.082),V(-0.300,-0.022,0.094),0.0075,0.0075,s4(6,4,3)),withMat(M.alloyB,{uv:"none"}));   /* the drum's torque arm */
  return B;
}

/* ---------------- the shocks: a bone of unit length along +Y (the lower eye at 0) ---------------- */
function shock(K,L,S){
  if(!S.twin) return null;
  const {THREE,Builder,withMat,MAT,cyl,lathe,sweep,V,Tm,BIKE}=K, B=new Builder(), M=mats(K), len=BIKE.SHOCK_TOP.distanceTo(BIKE.SHOCK_BOT), sq=new THREE.Matrix4().makeScale(1,1/len,1), s4=(a,b,c,e)=>L>=3?a:L===2?b:L===1?c:e;
  const put=(g,mat,m)=>B.add(g,withMat(mat,{m:m?sq.clone().multiply(m):sq.clone(),uv:"none",noGrad:true})), body=S.y<=1976?MAT.shockB:M.alloyB, spr=S.y<=1976?M.sprg:M.sprW;
  for(const z of [-0.113,0.113]){
    if(L<1){ put(cyl(0.030,0.030,len-0.05,4,true),spr,Tm(0,len*0.5,z)); continue; }
    put(cyl(0.0190,0.0190,len*0.44,s4(12,8,5),L<3),body,Tm(0,len*0.24,z)); if(L>=2) put(cyl(0.0085,0.0085,len*0.40,6),MAT.steel,Tm(0,len*0.70,z));
    put(cyl(0.0165,0.0165,0.030,s4(10,6,4)),MAT.steel,Tm(0,0,z,PI/2)); if(L>=2) put(cyl(0.0165,0.0165,0.030,s4(10,6,4)),MAT.steel,Tm(0,len-0.006,z,PI/2));
    const y0=len*0.20, y1=len-0.040;
    if(L>=3){ const turns=11, per=10, pts=[]; for(let k=0;k<=turns*per;k++){ const f=k/(turns*per), a=f*turns*TAU; pts.push(V(Math.cos(a)*0.0290,y0+(y1-y0)*f,z+Math.sin(a)*0.0290)); } B.add(sweep(pts,0.0042,4,{ns:turns*per,per:1}),withMat(spr,{m:sq.clone(),uv:"none",noGrad:true})); put(cyl(0.031,0.031,0.010,14),MAT.steel,Tm(0,y0-0.004,z)); put(cyl(0.031,0.031,0.010,14),MAT.steel,Tm(0,y1+0.004,z)); }
    else { const nr=s4(0,15,9), rb=[]; for(let k=0;k<=nr;k++) rb.push([k%2?0.0325:0.0235,y0+(y1-y0)*k/nr]); put(lathe(rb,s4(0,8,5)),spr,Tm(0,0,z)); } }
  return B;
}

/* ---------------- the wheels ---------------- */
function wheel(K,L,S,rear){
  const {THREE,Builder,V,withMat,MAT,lathe,rod,Tm,Zaxis,tyreGeo,addKnobs,TYRE_F,TYRE_R,strip2}=K, B=new Builder(), M=mats(K), s4=(a,b,c,e)=>L>=3?a:L===2?b:L===1?c:e, ty=rear?TYRE_R:TYRE_F, nm={uv:"none",noGrad:true}, drum=rear?!S.discR:!S.discF, z3=g=>{ g.applyMatrix4(Zaxis); return g; };
  const rb=rear?0.2413:0.2667, ri=rb-0.012, rl=rear?0.2535:0.2755, rw=rear?0.0273:0.0203, seg=s4(36,28,28,14);
  if(L<1){ const w=ty.w, ex=rear?0.0247:0; B.add(z3(lathe([[ri-0.004,-w*0.86],[rb+0.066+ex,-w*0.92],[rb+0.066+ex,w*0.92],[ri-0.004,w*0.86]],seg)),withMat(MAT.tread,nm)); B.add(z3(lathe([[ri-0.002,w*0.80],[ri-0.002,-w*0.80]],seg)),withMat(M.rim,nm)); }
  else { B.add(tyreGeo(ty,seg,L>=3?2:1),withMat(MAT.tread,nm));
    if(L>=3){ const zs=rear?[0.0185,0.039]:[0.0135,0.030]; addKnobs(B,ty,rear?24:26,[[0,0,0],[zs[0],0.5,0.12],[-zs[0],0.5,-0.12],[zs[1],0.0,0.45],[-zs[1],0.0,-0.45]],MAT.tread,rear?0.0155:0.014,rear?0.0105:0.0095); }
    else if(L===1) addKnobs(B,ty,15,[[0,0,0],[rear?0.036:0.027,0.5,0],[rear?-0.036:-0.027,0.5,0]],MAT.tread,rear?0.0195:0.0190,rear?0.0135:0.0105,true); else addKnobs(B,ty,rear?18:20,[[0,0,0],[rear?0.030:0.024,0.5,0.25],[rear?-0.030:-0.024,0.5,-0.25]],MAT.tread,rear?0.019:0.017,rear?0.0135:0.0125,true);
    B.add(z3(lathe(L>=3?[[rl,rw-0.004],[rl,rw],[ri+0.004,rw],[ri,rw-0.005],[ri-0.004,0],[ri,-rw+0.005],[ri+0.004,-rw],[rl,-rw],[rl,-rw+0.004]]:L===1?[[rl,rw],[ri-0.002,0],[rl,-rw]]:[[rl,rw],[ri,rw*0.80],[ri,-rw*0.80],[rl,-rw]],seg)),withMat(M.rim,nm)); }
  /* the hub: the seventies' and eighties' cone with the drum brake in its wide side, or the slim hub of a disc wheel */
  const hw=rear?0.052:0.044, R=rear?0.084:0.078, h0=drum?0.066:0.040;
  if(drum){ B.add(z3(lathe(L>=2?[[0.014,-hw-0.012],[0.038,-hw-0.006],[0.044,-hw+0.004],[0.046,-hw+0.012],[R-0.014,hw-0.034],[R,hw-0.026],[R,hw-0.004],[R-0.006,hw],[R-0.008,hw]]:L===1?[[0.014,-hw-0.012],[0.044,-hw+0.004],[R,hw-0.026],[R,hw]]:[[0.012,-hw],[R,hw*0.5]],s4(24,14,9,5))),withMat(M.drum,nm));
    B.add(z3(lathe(L>=2?[[R-0.008,hw-0.001],[R-0.012,hw+0.006],[0.034,hw+0.012],[0.026,hw+0.020],[0.012,hw+0.020]]:[[R-0.004,hw],[0.014,hw+0.014]],s4(24,14,9,5))),withMat(rear?M.hubB:M.hub,nm)); }
  else B.add(z3(lathe(L>=3?[[0.012,-hw-0.016],[0.026,-hw-0.016],[0.026,-hw],[0.040,-hw],[0.040,-hw+0.007],[0.030,-hw+0.012],[0.030,hw-0.012],[0.040,hw-0.007],[0.040,hw],[0.026,hw],[0.026,hw+0.016],[0.012,hw+0.016]]:L<1?[[0.012,-0.044],[0.040,0],[0.012,0.044]]:[[0.012,-hw-0.016],[0.040,-hw],[0.040,hw],[0.012,hw+0.016]],s4(16,8,8,4))),withMat(S.p<=3?M.hub:MAT.hub,nm));
  /* the spokes */
  const nsp=s4(18,9,8,3); for(let k=0;k<nsp;k++) for(const sd of [-1,1]){ const th=k/nsp*TAU+(sd>0?PI/nsp:0), a0=drum&&sd>0?R-0.004:0.042, a=V(Math.cos(th)*a0,Math.sin(th)*a0,sd*hw*(drum&&sd>0?0.55:0.9)), t2=th+(sd>0?1:-1)*(L<1?0.30:0.31), b=V(Math.cos(t2)*(ri-0.003),Math.sin(t2)*(ri-0.003),sd*rw*0.35);
    B.add(L<=1?strip2(a,b,L<1?0.0026:0.0030):rod(a,b,0.0028,0.0028,3,true),withMat(MAT.spoke,nm)); }
  /* the disc of the first years is small and nearly plain; later the drilled one of today */
  if(!drum){ const Rd=rear?0.112:S.p===1?0.116:0.126, zd=rear?0.052:-0.047, zs=Math.sign(zd), rIn=Rd-(S.p===1?0.040:0.030), nw=s4(40,24,14,10);
    if(L<1){ if(!rear) B.add(new THREE.RingGeometry(rIn,Rd,nw,1),withMat(MAT.disc,Object.assign({m:Tm(0,0,zd-0.002,0,PI,0),ctl:7},nm))); }
    else { const P=[], I=[]; for(let i=0;i<nw;i++){ const t=i/nw*TAU, c=Math.cos(t), s=Math.sin(t); P.push(c*Rd,s*Rd,zd+0.0025,c*rIn,s*rIn,zd+0.0025,c*Rd,s*Rd,zd-0.0025,c*rIn,s*rIn,zd-0.0025); }
      for(let i=0;i<nw;i++){ const j=(i+1)%nw, a=i*4, b=j*4; I.push(a,b,a+1,b,b+1,a+1,a+2,a+3,b+2,b+2,a+3,b+3); if(L>=3) I.push(a,a+2,b,b,a+2,b+2,a+1,b+1,a+3,b+1,b+3,a+3); } K.orient(P,I); B.add(K.makeGeo(P,I),withMat(MAT.disc,Object.assign({ctl:7},nm)));
      if(L>=2){ const nh=s4(20,12), HP=[], HI=[], r0=Rd-0.0225, r1=Rd-0.0125; for(const sz of (L>=3?[-1,1]:[zs])) for(let i=0;i<nh;i++){ const t0=(i+0.18)/nh*TAU, t1=(i+0.52)/nh*TAU, b=HP.length/3, z=zd+sz*0.0027; HP.push(Math.cos(t0)*r0,Math.sin(t0)*r0,z,Math.cos(t1)*r0,Math.sin(t1)*r0,z,Math.cos(t1)*r1,Math.sin(t1)*r1,z,Math.cos(t0)*r1,Math.sin(t0)*r1,z); if(sz>0) HI.push(b,b+2,b+1,b,b+3,b+2); else HI.push(b,b+1,b+2,b,b+2,b+3); } B.add(K.makeGeo(HP,HI),withMat(MAT.discD,nm)); }
      const na=5, a0=0.038, a1=rIn+0.004, al=a1-a0; for(let k=0;k<na;k++){ const t=(k+0.25)/na*TAU, c=Math.cos(t), s=Math.sin(t), q=[-s*0.0085,c*0.0085], z=zd+zs*0.0030, AP=[c*a0+q[0],s*a0+q[1],z,c*a1+q[0],s*a1+q[1],z,c*a1-q[0],s*a1-q[1],z,c*a0-q[0],s*a0-q[1],z]; if(L>=3) B.add(new THREE.BoxGeometry(al,0.017,0.0052),withMat(MAT.discD,Object.assign({m:Tm(c*(a0+al/2),s*(a0+al/2),zd,0,0,t)},nm))); else B.add(K.makeGeo(AP,zs>0?[0,2,1,0,3,2]:[0,1,2,0,2,3]),withMat(MAT.discD,nm)); } } }
  /* the rear sprocket on the left: bright alloy until the nineties */
  if(rear&&L>=1){ const nt=s4(46,22,14), ro=0.1200, r2=0.1145, zS=-0.056, rI=0.080, P=[], I=[], nn=nt*2; for(const sz of [1,-1]){ const o=P.length/3; for(let i=0;i<nn;i++){ const t=i/nn*TAU, r=i%2?r2:ro; P.push(Math.cos(t)*r,Math.sin(t)*r,zS+sz*0.0030); } for(let k=0;k<nt;k++){ const t=k/nt*TAU; P.push(Math.cos(t)*rI,Math.sin(t)*rI,zS+sz*0.0030); }
      const ix=i=>o+(i%nn), iy=k=>o+nn+(k%nt); for(let k=0;k<nt;k++) I.push(iy(k),ix(2*k),ix(2*k+1),iy(k),ix(2*k+1),ix(2*k+2),iy(k),ix(2*k+2),iy(k+1)); } K.orient(P,I); B.add(K.makeGeo(P,I),withMat(S.p<=3?M.sprA:MAT.sprk,nm));
    if(L>=2) for(let k=0;k<6;k++){ const t=(k+0.5)/6*TAU; B.add(new THREE.BoxGeometry(0.052,0.016,0.0055),withMat(S.p<=3?M.sprA:MAT.sprk,Object.assign({m:Tm(Math.cos(t)*0.060,Math.sin(t)*0.060,zS,0,0,t)},nm))); } }
  return B;
}

/* ---------------- the public builders ---------------- */
/* the seven moving parts of the bike of year y at the detail d (2 close, 1 middle; tv = the TV's middle), or null for a year that rides today's model */
export function eraBike(K,d,tv,y){ const S=bikeFacts(y); if(!S) return null; const L=d>=2?3:tv?1:2, sh=shock(K,L,S);
  return {body:body(K,L,S).geometry(),steer:steer(K,L,S).geometry(),fork:fork(K,L,S).geometry(),swing:swing(K,L,S).geometry(),shock:sh?sh.geometry():K.shockNow(d),wheelF:wheel(K,L,S,false).geometry(),wheelR:wheel(K,L,S,true).geometry()}; }
/* the far bike: the same parts at level 0 put into their rest places, one mesh */
export function eraFar(K,y){ const S=bikeFacts(y); if(!S) return null; const {THREE,V,Builder,BIKE,PIVOT,RA,FA,ARM}=K, B=body(K,0,S), I=new THREE.Matrix4();
  const put=(b,m)=>{ const base=B.P.length/3, v=V(0,0,0), n=V(0,0,0), nm=new THREE.Matrix3().getNormalMatrix(m); for(let i=0;i<b.P.length;i+=3){ v.set(b.P[i],b.P[i+1],b.P[i+2]).applyMatrix4(m); n.set(b.N[i],b.N[i+1],b.N[i+2]).applyMatrix3(nm).normalize(); B.P.push(v.x,v.y,v.z); B.N.push(n.x,n.y,n.z); } for(const k of ["C","U","A"]) for(const x of b[k]) B[k].push(x); for(const x of b.I) B.I.push(x+base); };
  put(steer(K,0,S),I); put(fork(K,0,S),I);
  put(swing(K,0,S),new THREE.Matrix4().compose(PIVOT,new THREE.Quaternion().setFromAxisAngle(V(0,0,1),Math.atan2(RA.y-PIVOT.y,RA.x-PIVOT.x)-PI),V(1,1,1)));
  put(wheel(K,0,S,false),new THREE.Matrix4().makeTranslation(FA.x,FA.y,0)); put(wheel(K,0,S,true),new THREE.Matrix4().makeTranslation(RA.x,RA.y,0));
  const sh=shock(K,0,S); if(sh){ const a=BIKE.SHOCK_BOT, d=BIKE.SHOCK_TOP.clone().sub(a), l=d.length(); put(sh,new THREE.Matrix4().compose(a,new THREE.Quaternion().setFromUnitVectors(V(0,1,0),d.normalize()),V(1,l,1))); }
  return B.geometry(); }
