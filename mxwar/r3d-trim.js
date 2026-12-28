/* MOTOCROSS WAR 3D - THE FIRE TV'S TRIANGLE TRIM (owner: the graphics join). The TV tiers (lo) may draw 282k triangles in their worst picture outdoors (40 riders) and 226k
   in a stadium. The pictures over it were the long lenses low at a berm or behind a banner: the whole field inside the frame, most of it hidden, and every one of the nearest
   with the detailed bike and the full rider (352k to 382k measured at the first turn, the live version 144). Two things here, both for the lo tiers only:
   1. THE CUT DISTANCES FROM THE CAMERA AS DRAWN: r3d-bike.js gives the detailed bike to the K.nearMax nearest, the cut distance read from the distances of the last pass. On a
      camera cut those were the last camera's: the first picture of a long lens gave 28 bikes the detailed model instead of 11. trimFrame writes this camera's distances
      first (the same depth rule as relod in r3d-riders.js), so the cut is this picture's own.
   2. THE TRIM: the last picture's own count (renderer.info, read before the next one is drawn) less what its riders and bikes cost is what the rest of the world costs; what
      is left of the budget goes to the riders and bikes inside the frame: each starts as the far bike and the thin rider, and as many as fit get the detailed bike and the
      full rider, the biggest in the picture first (the order r3d-bike.js and r3d-riders.js already use). A picture under the budget is drawn as before; the three biggest
      are never thinned (the TV never shows its biggest rider thin). Down at once, up again only with half a pair to spare (no popping at the edge); on a camera cut the
      heaviest world of the last seconds stands in for the new picture's (its own is known one picture later), outdoors never less than a long lens that sees the whole lap
      (145k to 154k measured: the course, the land, the lumps, the fences, the crowd).
   Nothing is allocated per frame; nothing of the race changes (pictures only). */
const AIM_OUT=268000, AIM_IN=212000, MIN_K=3, CUT_OUT=150000;   /* (a margin under 282k / 226k: the world's own count moves a little from one picture to the next) */
function tri(m){ const g=m&&m.geometry; if(!g) return 0; const n=g.index?g.index.count:(g.attributes.position?g.attributes.position.count:0); return n/3; }
function setUp(R){
  const K=R.M.bk, S=R.S, mid=K.sets[0], far=K.sets[K.sets.length-1], T={r:null,last:0,rb:0,restMax:0,k:99,
    nm0:K.nearMax, hm0:Math.max(R.nHi,R.nHiMax|0), aim:R.n>24?AIM_OUT:AIM_IN, floor:R.n>24?CUT_OUT:0,
    cHi:tri(S.hiBody)+tri(S.hiHelmet), cLo:tri(S.loBody), cMid:0, cFar:far&&far.far?tri(far.far):0};
  if(mid&&!mid.far){ for(const m of mid.meshes) if(m.layers.mask&1) T.cMid+=tri(m); if(mid.blur) T.cMid+=2*tri(mid.blur); }
  T.cP=Math.max(1,T.cHi-T.cLo+T.cMid-T.cFar);   /* (one rider and his bike from the cheap models to the detailed ones) */
  /* the renderer: the first time a rider is drawn (its count of the last picture is read before the next is drawn: LOOK.render resets it) */
  for(const m of [S.hiBody,S.loBody]){ const ob=m.onBeforeRender; m.onBeforeRender=function(r){ T.r=r; return ob.apply(this,arguments); }; }
  return T;
}
/* in relod (r3d-riders.js), once the camera is final, before the bikes are posed again: CF = the picture's frustum (null: culling off), cpad = the bikes' culling pad */
export function trimFrame(R,cam,CF,cpad,sphereOut,cut){
  const K=R.M.bk; if(!K||!K.lo||!R.pb) return;
  const T=R.trim||(R.trim=setUp(R)), mi=cam.matrixWorldInverse.elements, cp=cam.position, th2=Math.tan(cam.fov*Math.PI/360), asp=cam.aspect, n=R.n, pb=R.pb, PB=pb.length/n, D=K.dist;
  let nIn=0;
  for(let i=0;i<n;i++){
    if(!R.vis[i]){ D[i]=1e9; continue; }
    const o=i*PB; if(Math.abs(pb[o+12]-R.pos[i*3])+Math.abs(pb[o+14]-R.pos[i*3+2])>0.02) continue;   /* (the instant replay poses that bike itself: as relod) */
    const x=pb[o+12], y=pb[o+13]+0.6, z=pb[o+14], vx=mi[0]*x+mi[4]*y+mi[8]*z+mi[12], vy=mi[1]*x+mi[5]*y+mi[9]*z+mi[13], dz=-(mi[2]*x+mi[6]*y+mi[10]*z+mi[14]), dd=Math.sqrt((x-cp.x)*(x-cp.x)+(y-cp.y)*(y-cp.y)+(z-cp.z)*(z-cp.z));
    const off=dz<-1||Math.abs(vx)>th2*asp*dz+4||Math.abs(vy)>th2*dz+4;
    D[i]=R.force===i?0:(dz>0.5?Math.min(dd,dz*1.02):dd)*(th2/0.577)*(off?2.6:1);
    if(!(CF&&R.force!==i&&sphereOut(CF,x,y,z,1.5+cpad))) nIn++;
  }
  if(!T.r) return;
  const last=T.r.info.render.triangles; let rest=Math.max(0,last-T.rb); T.restMax=Math.max(rest,T.restMax*0.995); if(cut) rest=Math.max(T.restMax,T.floor);
  const f=(T.aim-rest-nIn*(T.cLo+T.cFar))/T.cP;   /* (how many pairs fit) */
  let k=T.k; if(f<k) k=Math.floor(f); else if(f>=k+1.5) k=Math.floor(f-0.5);
  k=Math.max(MIN_K,Math.min(T.hm0,k)); T.k=k;
  K.nearMax=Math.min(T.nm0,k); R.nHiMax=Math.min(T.hm0,k);
}
/* at the end of commit (r3d-riders.js): what the riders and bikes of this picture cost */
export function trimDone(R,nh,nl){
  const T=R.trim, K=R.M.bk; if(!T) return; const s=K.sets;
  T.rb=nh*T.cHi+nl*T.cLo+(s.length>1?s[0].cnt*T.cMid+s[s.length-1].cnt*T.cFar:0);
}
