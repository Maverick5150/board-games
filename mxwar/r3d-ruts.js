/* MOTOCROSS WAR 3D - RUTS THAT REMEMBER (number 20, brief 81; the CEO, 2026-12-23: "have the track throughout the race create ruts in the track, memory of where each bike went in the track"; 2026-10-19: "the track should be perfect,
   but the ruts get deeper and deeper as the night goes on"). VIEW ONLY: where a rider is along the track, his time, his place and every result stay the model's. Pure maths, no three.js, no DOM (r3d-track.js owns the mesh and the texture).
   THE MEMORY  N(row, cell): how many wheels have gone over that place, weighted by how hard they dig (speed, a corner, the take-off lip, a braking zone). Fed by the riders' own drawn positions (st.s, st.lat: where the tyres really are), every
   metre or half metre they cover, spread over the width of a tyre and its wander (sigma 0.2 m). Nothing is random: the same ride gives the same table, whatever the frame rate (a rider that moves 0.7 m a frame is stamped on every row he crosses).
   THE DEPTH   D = Dmax x (1 - exp(-N / n0)); Dmax is 6 cm on a straight and 26 cm in a corner (a take-off lip 9 cm, the whoops keep their own scour), the dirt dug out is pushed up beside the trench (a lip, 45% of the volume, spread over 0.55 m).
   THE NIGHT   the heats, the LCQ and the Main of one round on one track add to the same table: a race that starts where the last one ended (the laps the night has run = its base) keeps its memory, the crew grooms it first (15% off, 25% before the Main);
               a table that is not there (a saved race, a replay, a restarted TV) is rebuilt from the night's own progress as the old fixed ruts were (the racing line, deeper as the night goes on): a prior, never a jump.
   WHAT IT GIVES r3d-track.js: hf (the height of every cell, m: trench and lips), tex (RGBA8 in track space for the shader: slope along, slope across, wetness / packing, cavity), and the changed rows to put on the mesh (the wheels follow the mesh).
   THE LINES (part 8, the art director: "at tier high the ruts look like wax noodles": the grooves were drawn by a formula beside the racing line, smooth, evenly spaced, nobody had ridden them). Every row keeps the lines the
               tyres really took (GK of them): a pass within 12 cm of a line rides in it (a deep rut pulls a wheel in from 18 cm) and moves it by a third of its share, a pass beside every line starts a new one (or takes the place
               of the faintest), so the ruts are where the riders went, braid where they cross and deepen lap by lap. gtex (RGBA8, the same rows and cells as tex): in each 12.5 cm cell the line whose middle lies in it (r = where,
               g = how worn: 1 - exp(-passes / GN)); a cell without one keeps the place of the line beside it in the row before or after, so a line that crosses into the next cell fades over from one to the other, never jumps. */
const now=()=>(typeof performance!=="undefined"?performance.now():Date.now());
const clamp=(x,a,b)=>x<a?a:x>b?b:x;
const sstep=(a,b,x)=>{ const t=clamp((x-a)/(b-a),0,1); return t*t*(3-2*t); };
const SIG=0.2, N0=12, LIP=0.7, LIPS=0.42, KEEP_HEAT=0.85, KEEP_MAIN=0.75, DL=0.125;
const GK=16, GCAP=0.125, GPULL=0.35, GN=3.2, GMIN=0.3;   /* (part 8, the lines: GK a row; a pass within GCAP (+10 cm for a deep rut: it pulls the wheel in) rides in a line; GN passes make a groove 63 % worn; under GMIN passes' worth a line is not drawn) */   /* (N0 16: a Main's twenty riders dig a corner to most of its depth in ten laps; DL: a cell is 12.5 cm, a rut wall is four cells) */
/* WHAT THE SOIL DOES (look.soil from layouts.js; a venue's name can refine it): dk the depth that a wheel can dig, nk how many passes it takes (higher = harder ground), lip how much of the dug dirt piles up, pol how fast the used line polishes
   (hard clay shines blue-black), wav the washboard waves of loose ground, bump the braking bumps, ink how dark the ruts are drawn (sand keeps its colour, it is shape there), gain how steep the light and shade of the walls. Sand (Southwick) digs deep and wavy, hard clay hardly digs and polishes, loam sits between, a stadium's watered clay is firm and shiny. */
const SOIL={sand:{dk:1.5,nk:0.7,lip:0.65,pol:0.15,wav:1,bump:1.3,ink:0.5,gain:1.25},hardpack:{dk:0.5,nk:1.7,lip:0.3,pol:1,wav:0,bump:0.5,ink:1,gain:1.1},loam:{dk:1,nk:1,lip:0.5,pol:0.6,wav:0.3,bump:1,ink:0.85,gain:1},"stadium-dirt":{dk:1,nk:1,lip:0.5,pol:0.8,wav:0,bump:1,ink:1,gain:1}};
const VENUE=[[/southwick|wick|daytona/i,{dk:1.15,wav:1.3}],[/high.?point|budds|red.?bud|unadilla|washougal/i,{dk:1.1,nk:0.9,wav:0.5}],[/glen.?helen|pala|hangtown|fox|carlsbad/i,{dk:0.9,pol:1.1}],[/thunder|ironman|spring.?creek/i,{dk:1.05,nk:0.9}]];
export function soilOf(look,id){ const b=SOIL[look&&look.soil]||SOIL[look&&look.around&&String(look.around).indexOf("stadium")===0?"stadium-dirt":"loam"], o=Object.assign({},b); for(let i=0;i<VENUE.length;i++) if(VENUE[i][0].test(id||"")){ const v=VENUE[i][1]; for(const k in v) o[k]=b[k]!=null&&k!=="wav"?b[k]*v[k]:v[k]; break; } return o; }
const STORE=new Map();   /* the night's memory per track, kept while the page lives: {N, end (the laps the night had run when the last race left it), ns, nv} */
export const nightM=p=>0.12+1.08*Math.pow(clamp(p,0,1),1.25);   /* r3d-track.js nightLevels' m, the old fixed ruts' depth over the night */

export function createRuts(R,o){
  o=o||{}; const SO=soilOf(o.look,R.C&&R.C.id);
  const ns=R.ns, ds=R.ds, L=R.L, LATR=R.LATR, rows=R.rows, nv=clamp(Math.round(2*LATR/DL),32,128), dl=2*LATR/nv, nt=ns;
  const key=(R.C&&R.C.id||"")+"|"+ns+"|"+nv+"|"+Math.round(L*10);
  let st=STORE.get(key); if(!st||st.N.length!==ns*nv){ st={N:new Float32Array(ns*nv),B:new Float32Array(ns*nv),gl:new Float32Array(ns*GK),gw:new Float32Array(ns*GK),end:0,key:key}; STORE.delete(key); STORE.set(key,st); while(STORE.size>2) STORE.delete(STORE.keys().next().value); }   /* (the night of this track and the last one: a page that runs a whole season does not keep them all) */
  const N=st.N, BM=st.B, N0s=new Float32Array(ns*nv), B0s=new Float32Array(ns*nv), Hf=new Float32Array(ns*nv), Hm=new Float32Array(ns*nv), D=new Float32Array(nv), TMP=new Float32Array(96);
  const GL=st.gl, GW=st.gw, GL0=new Float32Array(ns*GK), GW0=new Float32Array(ns*GK), gdata=new Uint8Array(nt*nv*4), CO=[new Float32Array(nv),new Float32Array(nv),new Float32Array(nv)], CS=[new Float32Array(nv),new Float32Array(nv),new Float32Array(nv)];   /* (the lines; their state at the gate; the lines' texture; three rows' cells: where, how worn) */
  /* the texture is laid across-fast (width nv, one image row per track row): a run of rows is one contiguous piece of it (r3d-track.js sends only the runs that changed) */
  const data=new Uint8Array(nt*nv*4), dirty=new Uint8Array(ns), list=new Int32Array(ns), prow=new Uint8Array(ns);   /* dirty: rows to recompute; prow: rows whose texture and mesh must be sent */
  let nList=0, nPub=0; const pub=new Int32Array(ns);
  /* the facts of every row: how much a wheel digs there, how deep the dirt can go, where the washboard waves lie */
  const WROW=new Float32Array(ns), DMAX=new Float32Array(ns), EDGE=new Float32Array(ns), WAV=new Float32Array(ns), OUT=new Int8Array(ns), BRK=new Float32Array(ns), BAMP=new Float32Array(ns), LAM=Math.max(1.6,3.2*ds), LAMW=Math.max(3.2,6.4*ds);
  for(let i=0;i<ns;i++){
    const A=clamp(rows.A[i]||0,0,1), lip=clamp(rows.lipw[i]||0,0,1), brk=clamp(rows.brake[i]||0,0,1), wh=rows.whoop[i]>0?1:0, sand=clamp(rows.sand[i]||0,0,1), acc=clamp(rows.accel[i]||0,0,1);
    WROW[i]=(0.35+0.65*A)*(1+0.9*lip)*(1+0.5*brk)*(1+0.4*acc)*(wh?0.35:1)*(1+0.5*sand);
    DMAX[i]=Math.min(0.34,(0.06+0.22*A)*(1+0.5*sand)*SO.dk)*(wh?0.3:1); if(lip>0.2) DMAX[i]=Math.max(DMAX[i],0.10*lip*SO.dk);
    EDGE[i]=Math.max(0.05,(rows.hw[i]||LATR)-0.4);
    WAV[i]=1+0.32*SO.wav*A*Math.sin(6.2832*i*ds/LAMW);   /* (loose ground in a corner washes into waves along the rut) */
    OUT[i]=rows.side[i]>0?-1:rows.side[i]<0?1:0;   /* the outside of a corner: where the roost throws the loose dirt */
    BRK[i]=brk; BAMP[i]=0.09*SO.bump*(wh?0:1)*(1-0.5*lip); }
  const latOf=j=>-LATR+(j+0.5)*dl, colOf=lat=>(lat+LATR)/dl-0.5;
  /* the previous drawn place of every rider (loop s, lateral): a rider is stamped on every row he has crossed since the last frame */
  let ps=new Float64Array(64), pl=new Float64Array(64), pv=new Uint8Array(64), laps=0, base=0, total=2, len=1, nStamps=0, enabled=o.enabled!==false, saved=false;
  function mark(i){ if(!dirty[i]){ dirty[i]=1; list[nList++]=i; } }
  function spread(arr,i,lat,w,sig){
    if(Math.abs(lat)>EDGE[i]) return false;
    const x=colOf(lat), r=Math.ceil(3*sig/dl); let j0=Math.max(0,Math.floor(x)-r), j1=Math.min(nv-1,Math.floor(x)+r+1), sum=0;
    for(let j=j0;j<=j1;j++){ const d=(j-x)*dl/sig, g=Math.exp(-0.5*d*d); TMP[j-j0]=g; sum+=g; }
    if(sum<=0) return false; const k=w/sum, b=i*nv; for(let j=j0;j<=j1;j++) arr[b+j]+=TMP[j-j0]*k; return true; }
  function stampRow(i,lat,w,bw){ if(!spread(N,i,lat,w,SIG)) return; if(bw>0) spread(BM,i,lat,bw,0.5); line(i,lat,w); mark(i); nStamps++; }
  /* a tyre's pass over row i at lat: it rides in the nearest line if that is near enough (a deep one pulls from further), else it starts a line of its own, in a free place or in the faintest one's if that is fainter than this pass */
  function line(i,lat,w){
    const b=i*GK; let k0=-1, d0=1e9, kw=-1, ww=1e9, kf=-1;
    for(let k=0;k<GK;k++){ const g=GW[b+k]; if(!(g>0)){ if(kf<0) kf=k; continue; } const d=Math.abs(GL[b+k]-lat); if(d<d0){ d0=d; k0=k; } if(g<ww){ ww=g; kw=k; } }
    if(k0>=0&&d0<GCAP+0.10*(1-Math.exp(-GW[b+k0]/(2*GN)))){ const g=GW[b+k0], x=GL[b+k0]+(lat-GL[b+k0])*GPULL*w/(g+w); GW[b+k0]=g+w; GL[b+k0]=x;
      for(let k=0;k<GK;k++){ const g2=GW[b+k]; if(k===k0||!(g2>0)||Math.abs(GL[b+k]-x)>0.8*GCAP) continue; GL[b+k0]=(x*GW[b+k0]+GL[b+k]*g2)/(GW[b+k0]+g2); GW[b+k0]+=g2; GW[b+k]=0; break; } }   /* (two lines that a pass has drawn together are one) */
    else if(kf>=0){ GL[b+kf]=lat; GW[b+kf]=w; }
    else if(kw>=0&&ww<w){ GL[b+kw]=lat; GW[b+kw]=w; } }
  /* every frame: the riders' tyres. st = the per-rider state (race3d.js RST) */
  function frame(RST,dt){
    if(!enabled||!RST) return;
    if(ps.length<RST.length){ ps=new Float64Array(RST.length+8); pl=new Float64Array(RST.length+8); pv=new Uint8Array(RST.length+8); }
    let Dm=0;
    for(let k=0;k<RST.length;k++){ const q=RST[k];
      if(!q||q.visible===false||typeof q.s!=="number"){ pv[k]=0; continue; }
      if(typeof q.D==="number"&&q.D>Dm) Dm=q.D;
      if(q.onStart||q.gate||q.air||q.fallen||q.crash||q.rem){ pv[k]=0; continue; }   /* (a bike in the air or on the ground leaves no groove; the start strip is the crew's) */
      const s=q.s, lat=q.lat;
      if(pv[k]){ let d=s-ps[k]; if(d<-L/2) d+=L; else if(d>L/2) d-=L;
        if(d>0.001&&d<24){ const i0=Math.floor(ps[k]/ds), i1=Math.floor(s/ds), n=((i1-i0)%ns+ns)%ns;
          if(n>0&&n<48){ const v=q.v||0, sp=clamp(0.5+v/20,0.5,1.45), bs=clamp(v/14,0.3,1.2);
            for(let t=1;t<=n;t++){ const i=(i0+t)%ns, f=clamp(((i0+t)*ds-ps[k])/d,0,1), lt=pl[k]+(lat-pl[k])*f; stampRow(i,lt,sp*WROW[i],BRK[i]>0.15?BRK[i]*bs:0); } } } }
      ps[k]=s; pl[k]=lat; pv[k]=1; }
    laps=Dm/L; const e=base+Math.min(len,laps); if(e>st.end) st.end=e;
    if(!saved&&laps>=len-0.02&&len>0){ saved=true; persist(); }
  }
  /* one dirty row: the depth of its cells, the height (trench, lip, braking bumps) */
  function heightRow(i){
    const b=i*nv, dm=DMAX[i]*WAV[i], n0=N0*SO.nk, out=OUT[i], A=clamp(rows.A[i]||0,0,1), off=Math.round(out*0.32*A/dl), ls=LIPS, lipk=LIP*SO.lip, s=i*ds;
    for(let j=0;j<nv;j++){ const f=1-Math.exp(-N[b+j]/n0); D[j]=dm*f*Math.sqrt(f); }   /* (a power above 1: the used lines stand out of the wash of lighter use) */
    const r=Math.ceil(2.4*ls/dl); let wsum=0; for(let q=-r;q<=r;q++){ const d=q*dl/ls, g=Math.exp(-0.5*d*d); TMP[q+r]=g; wsum+=g; } for(let q=0;q<=2*r;q++) TMP[q]/=wsum;
    const ba=BAMP[i], bw=ba>0?Math.sin(6.2832*s/LAM):0;
    for(let j=0;j<nv;j++){ let acc=0; for(let q=-r;q<=r;q++){ const jj=j+q-off; if(jj>=0&&jj<nv) acc+=TMP[q+r]*D[jj]; }
      let h=-D[j]+lipk*acc; Hm[b+j]=h;   /* (Hm: the ground without the braking ripples: the mesh rows are 0.5-1 m apart, a ripple of 1.6 m would alias into waves the wheels follow; the ripples are the texture's) */
      if(ba>0){ const bn=BM[b+j]; if(bn>0.05) h+=ba*(1-Math.exp(-bn/1.6))*Math.sin(6.2832*s/LAM+0.9*(j-nv/2)*dl); }
      Hf[b+j]=h; } }
  function texRow(i){
    const ip=((i+1)%ns)*nv, im=((i-1+ns)%ns)*nv, ic=i*nv, inv2s=1/(2*ds), inv2l=1/(2*dl), n0=N0*SO.nk, pk=SO.pol;
    for(let j=0;j<nv;j++){ const jp=Math.min(nv-1,j+1), jm=Math.max(0,j-1), gs=(Hf[ip+j]-Hf[im+j])*inv2s, gl=(Hf[ic+jp]-Hf[ic+jm])*inv2l/((jp-jm)/2||1), p=(ic+j)*4, n=N[ic+j], h=Hf[ic+j];
      data[p]=Math.round(clamp(0.5+gs*0.5,0,1)*255); data[p+1]=Math.round(clamp(0.5+gl*0.5,0,1)*255);
      data[p+2]=Math.round(clamp(1-Math.exp(-n/(1.6*n0)),0,1)*255);   /* use: how much the place has been ridden (the soil decides how much of it polishes) */
      data[p+3]=Math.round(clamp(0.5+h*1.25,0,1)*255); } }   /* the signed height: 0.5 = the groomed level, below = trench (0.4 m = 0), above = lip */
  /* the lines of row i in its cells: o[j] = where in cell j its line lies (0..1), w[j] = how worn (0 = none) */
  function cellsOf(i,o,w){ i=(i+ns)%ns; o.fill(0.5); w.fill(0); const b=i*GK; let gm=GMIN;
    for(let k=0;k<GK;k++) if(GW[b+k]>gm) gm=GW[b+k];
    for(let k=0;k<GK;k++){ const g=GW[b+k]; if(!(g>=GMIN)) continue; const x=(GL[b+k]+LATR)/dl, j=Math.floor(x); if(j<0||j>=nv) continue; const v=(1-Math.exp(-g/GN))*(0.35+0.65*Math.sqrt(g/gm)); if(v<=w[j]) continue; w[j]=v; o[j]=x-j; } }   /* (how worn: by the passes, and against the row's main line: the line most of them take is the deep one, the others fainter beside it, not a comb of equal grooves) */
  function grvRow(i){
    cellsOf(i-1,CO[0],CS[0]); cellsOf(i,CO[1],CS[1]); cellsOf(i+1,CO[2],CS[2]); const p0=i*nv*4;
    for(let j=0;j<nv;j++){ let o=CO[1][j]; const v=CS[1][j];
      if(!(v>0)){ const a=CS[0][j], c=CS[2][j]; if(a>0||c>0) o=c>=a?CO[2][j]:CO[0][j]; }   /* (a cell without a line keeps the place of the line in it before or after: it fades in and out where it is) */
      const p=p0+j*4; gdata[p]=Math.round(clamp(o,0,1)*255); gdata[p+1]=Math.round(clamp(v,0,1)*255); gdata[p+2]=0; gdata[p+3]=255; } }
  /* up to `max` dirty rows a frame (or until ms is spent): the rows that changed are queued for the mesh (pub) */
  function process(max,ms){
    let done=0; const t0=ms>0?now():0; if(job) stepJob(ms>0?ms*0.5:1e9);
    while(nList>0&&done<max){ const i=list[--nList]; dirty[i]=0; heightRow(i); done++;
      for(let q=-1;q<=1;q++){ const t=(i+q+ns)%ns; if(!prow[t]){ prow[t]=1; pub[nPub++]=t; } }
      if(ms>0&&(done&7)===0&&now()-t0>ms) break; }
    return done; }
  /* the texture rows of the queued rows: call once before sending (their neighbours' heights are final now); cb(i) per row, band(i0,i1) per run of neighbours */
  function publish(cb,band){ let n=0; for(let q=0;q<nPub;q++){ const i=pub[q]; texRow(i); grvRow(i); if(cb) cb(i); n++; }
    if(band){ let a=-1; for(let i=0;i<=ns;i++){ const on=i<ns&&prow[i]; if(on&&a<0) a=i; else if(!on&&a>=0){ band(a,i-1); a=-1; } } }
    for(let q=0;q<nPub;q++) prow[pub[q]]=0; nPub=0; return n; }
  /* the lateral height at row i, cell position lat, low-passed over a window of +-w (m): what the mesh's vertices carry */
  function heightAt(i,lat,w){
    const b=((i%ns)+ns)%ns*nv; let acc=0;
    for(let q=-1;q<=1;q++){ const x=colOf(lat+q*w), j0=clamp(Math.floor(x),0,nv-1), j1=Math.min(nv-1,j0+1), f=clamp(x-j0,0,1), v=Hm[b+j0]+(Hm[b+j1]-Hm[b+j0])*f; acc+=v*(q===0?0.5:0.25); }
    return acc; }
  /* the memory's height at loop distance s, lateral lat (m): between the rows and the cells (the lit tiers' wheels: their mesh takes the same heights from the texture) */
  function yAt(s,lat){ s%=L; if(s<0) s+=L; const x=s/ds, i0=Math.floor(x)%ns, i1=(i0+1)%ns, u=x-Math.floor(x), c=clamp(colOf(lat),0,nv-1.001), j=Math.floor(c), f=c-j, a=i0*nv+j, b=i1*nv+j;
    return (Hf[a]*(1-f)+Hf[a+1]*f)*(1-u)+(Hf[b]*(1-f)+Hf[b+1]*f)*u; }
  /* how deep the trench is at loop distance s, lateral lat (m, 0 = fresh dirt): the deepest cell within 0.35 m (what a rider reads ahead of him) */
  function depthAt(s,lat){ s%=L; if(s<0) s+=L; const i=Math.round(s/ds)%ns, b=i*nv, j0=clamp(Math.floor(colOf(lat-0.35)),0,nv-1), j1=clamp(Math.ceil(colOf(lat+0.35)),0,nv-1); let m=0; for(let j=j0;j<=j1;j++){ const d=-Hm[b+j]; if(d>m) m=d; } return m; }
  /* every row again, over the next frames (not at once: process() does a few at a time, the picture never waits for a whole lap of them) */
  function all(){ for(let i=ns-1;i>=0;i--) mark(i); }
  function fresh(){ all(); }
  /* the night: base = the laps the night ran before this race, total = the night's laps in all, len = this race's laps.
     The table is made over the next frames (a JOB: a few rows at a time, the picture never waits for a lap of them): zero = a new night, keep = the same night one race on (the crew grooms it first), merge = races of the night nobody watched
     are filled in from the racing line's share, prior = a table that is not there at all, text = a saved night is read back first */
  let job=null;
  function setNight(n){
    n=n||{}; base=Math.max(0,+n.base||0); total=Math.max(1e-6,+n.total||2); len=Math.max(1,+n.len||1); laps=0; saved=false; pv.fill(0); nList=0; dirty.fill(0);
    const k=R.C&&R.C.kind==='outdoor'?0.96:base+len>=total-0.01?KEEP_MAIN:KEEP_HEAT; let txt=null;   /* (a stadium's crew drags and waters the track between races; outdoors the second moto starts on the first one's ruts) */
    if(base<0.05){ N.fill(0); BM.fill(0); GW.fill(0); for(let i=0;i<ns;i++) seedRow(i,nightM(0),false); job={mode:"zero",i:0}; }   /* (part 8: a new night has the practice's faint lines along the way they ride) */
    else{ if(!(st.end>0)) txt=saved0(base);   /* a saved night: the table the page wrote when its last race ended */
      const e=txt?txt.end:st.end;
      job={mode:e>0&&Math.abs(e-base)<0.75?"keep":e>0&&e<base?"merge":"prior",i:0,k:k,p:base/total,txt:txt,at:0,n:0,z:0}; }
    st.end=base; if(job.mode==="zero"){ finishJob(); all(); } }
  function finishJob(){ job=null; N0s.set(N); B0s.set(BM); GL0.set(GL); GW0.set(GW); }
  /* the lines a night that nobody watched has left (practice, races of the program that were not shown, a saved race): along the racing line and beside it, each wandering on a path of its own (at most 7 cm in 5 m),
     as worn as the night is old (m: nightM); mg = add them to the lines that are there (the strongest of the two counts) */
  const SEED=[0,-0.34,0.31,-0.72,0.66,-1.12,1.05];
  function seedRow(i,m,mg){ const b=i*GK, line0=rows.line[i]||0, A=clamp(rows.A[i]||0,0,1), s=i*ds, sp=1+0.6*A;
    if(!mg) for(let k=0;k<GK;k++) GW[b+k]=0;
    for(let q=0;q<SEED.length;q++){ const lat=line0+SEED[q]*sp+0.07*Math.sin(s*(0.11+0.03*q)+q*1.7)+0.05*Math.sin(s*(0.043+0.011*q)+q*4.1), w=m*(q===0?6:Math.max(1,4.6-0.55*q))*(0.6+0.8*A);
      if(Math.abs(lat)>EDGE[i]||w<0.05) continue;
      let k0=-1, d0=GCAP, kf=-1; for(let k=0;k<GK;k++){ if(!(GW[b+k]>0)){ if(kf<0) kf=k; continue; } const d=Math.abs(GL[b+k]-lat); if(d<d0){ d0=d; k0=k; } }
      if(k0>=0) GW[b+k0]=Math.max(GW[b+k0],w); else if(kf>=0){ GL[b+kf]=lat; GW[b+kf]=w; } } }
  /* the lines of a row read back from its passes (a saved night keeps N, not the lines): where N has a crest, a line as worn as half the passes under it (a crest of N is a quarter of a pass a cell) */
  function linesFromN(i){ const b=i*nv, g=i*GK; let n=0; for(let k=0;k<GK;k++) GW[g+k]=0;
    for(let j=1;j<nv-1&&n<GK;j++){ const v=N[b+j]; if(!(v>0.4&&v>N[b+j-1]&&v>=N[b+j+1])) continue; const a=N[b+j-1], c=N[b+j+1], d=a-2*v+c, f=d<0?clamp(0.5*(a-c)/d,-0.5,0.5):0;
      GL[g+n]=latOf(j+f); GW[g+n]=2*v; n++; } }
  function stepJob(ms){
    const t0=now(); let J=job; if(!J) return;
    if(J.txt){ const T=J.txt; if(!J.st){ if(!decode(T,J,N,"n")) return; J.st=1; } if(!decode(T,J,BM,"b")) return; J.txt=null; J.fromN=true; }   /* (resumable: a few thousand bytes a call; the lines are read back from N) */
    const m=nightM(J.p), n0=N0*SO.nk;
    while(J.i<ns){ const i=J.i++, b=i*nv;
      if(J.mode==="keep"){ for(let j=0;j<nv;j++){ N[b+j]*=J.k; BM[b+j]*=J.k; } if(J.fromN) linesFromN(i); else for(let k=0;k<GK;k++) GW[i*GK+k]*=J.k; }
      else{ const dm=DMAX[i], A=clamp(rows.A[i]||0,0,1), line=rows.line[i]||0, base0=0.2*A*m, st0=0.3*(1-A)*sstep(0,0.5,m), brk=BRK[i], mg=J.mode==="merge";
        for(let j=0;j<nv;j++){ const lat=latOf(j); let t=0, u=0;
          if(Math.abs(lat)<=EDGE[i]){ const g=Math.exp(-0.5*Math.pow((lat-line)/0.4,2)), w1=Math.exp(-0.5*Math.pow((lat-line-Math.sign(line||1)*0.6)/0.3,2)), g0=0.04*st0*(Math.exp(-0.5*Math.pow((lat+0.62)/0.3,2))+Math.exp(-0.5*Math.pow((lat-0.62)/0.3,2))),
              d=Math.min(0.93*dm,base0*(g+0.35*w1)+g0); t=d>0&&dm>0?-n0*Math.log(1-d/dm):0; u=brk>0.15?brk*m*3*Math.exp(-0.5*Math.pow((lat-line)/0.9,2)):0; }
          if(mg){ N[b+j]=Math.max(N[b+j]*J.k,t); BM[b+j]=Math.max(BM[b+j]*J.k,u); } else{ N[b+j]=t; BM[b+j]=u; } }
        if(mg&&J.fromN) linesFromN(i); if(mg) for(let k=0;k<GK;k++) GW[i*GK+k]*=J.k; seedRow(i,m,mg); }
      mark(i); if((J.i&15)===0&&now()-t0>ms) break; }
    if(J.i>=ns) finishJob(); }
  /* the same night again from its start (the gate of a race that is run over) */
  function restart(){ if(job) return; N.set(N0s); BM.set(B0s); GL.set(GL0); GW.set(GW0); st.end=base; laps=0; saved=false; pv.fill(0); nList=0; dirty.fill(0); all(); }
  /* a fall: a gouge where the bike went down (a few passes' worth, at once) */
  function gouge(s,lat,w){ const i=Math.round(s/ds)%ns; stampRow(i,lat,w||4,0); stampRow((i+1)%ns,lat,(w||4)*0.7,0); stampRow((i+ns-1)%ns,lat,(w||4)*0.7,0); }
  /* THE SAVE: the night's table is written when a race ends (and when the page is left), and read back by setNight when this page has no table of it (a season saved between two races, a restarted TV).
     One slot, the last night: two bytes per cell at most (companded, runs of zeros as a count), as text */
  const SLOT="bg_mxwar_ruts1";
  function pack(a){ const out=[]; let z=0; for(let i=0;i<a.length;i++){ const q=Math.min(255,Math.round(Math.sqrt(a[i])*12)); if(q===0){ z++; if(z===255){ out.push(0,255); z=0; } } else{ if(z){ out.push(0,z); z=0; } out.push(q); } } if(z) out.push(0,z);
    let s=""; for(let i=0;i<out.length;i+=4096) s+=String.fromCharCode.apply(null,out.slice(i,i+4096)); return btoa(s); }
  /* resumable: reads up to 30000 bytes into a (J.s = the text, J.at = where it stands, J.n the cell, J.z), true when the array is whole */
  function decode(T,J,a,w){ if(J.w!==w){ J.w=w; J.s=atob(T[w]); J.at=0; J.n=0; a.fill(0); } const s=J.s, end=Math.min(s.length,J.at+30000);
    while(J.at<end&&J.n<a.length){ const c=s.charCodeAt(J.at++); if(c===0){ J.n+=s.charCodeAt(J.at++)||0; } else{ const v=c/12; a[J.n++]=v*v; } }
    if(J.at>=s.length||J.n>=a.length){ J.w=null; return true; } return false; }
  function persist(){ try{ if(!(st.end>0)||typeof localStorage==="undefined") return false; localStorage.setItem(SLOT,JSON.stringify({k:key,end:+st.end.toFixed(3),n:pack(N),b:pack(BM)})); return true; }catch(e){ return false; } }
  function saved0(b){ try{ if(typeof localStorage==="undefined") return null; const j=JSON.parse(localStorage.getItem(SLOT)||"null"); if(!j||j.k!==key||!(j.end>0)||!(Math.abs(j.end-b)<0.75||j.end<b)) return null; return j; }catch(e){ return null; } }
  function stats(){ let mx=0, bm=0, cnt=0, ln=0, lw=0, lm=0; for(let i=0;i<Hf.length;i++){ const h=-Hf[i]; if(h>mx) mx=h; } for(let i=0;i<N.length;i++){ if(N[i]>0.5) cnt++; if(BM[i]>bm) bm=BM[i]; }
    for(let i=0;i<GW.length;i++){ const g=GW[i]; if(g>=GMIN){ ln++; lw+=g; if(g>lm) lm=g; } }
    return {maxDepth:+mx.toFixed(3),cells:cnt,bump:+bm.toFixed(1),stamps:nStamps,nt:nt,nv:nv,bytes:data.length+gdata.length,end:+st.end.toFixed(2),soil:SO.dk+"/"+SO.nk,lines:+(ln/ns).toFixed(2),lineW:ln?+(lw/ln).toFixed(2):0,lineMax:+lm.toFixed(1)}; }
  return {nt:nt,nv:nv,ns:ns,ds:ds,dl:dl,LATR:LATR,N:N,BM:BM,hf:Hf,data:data,gdata:gdata,GL:GL,GW:GW,GK:GK,frame:frame,process:process,publish:publish,heightAt:heightAt,yAt:yAt,depthAt:depthAt,setNight:setNight,restart:restart,gouge:gouge,stats:stats,all:all,persist:persist,
    pending:()=>nList+nPub,busy:()=>nList>0||!!job,jobOn:()=>!!job,setEnabled:v=>{ enabled=!!v; },state:()=>st,edge:EDGE,soil:SO};
}
export function clearStore(){ STORE.clear(); }
