/* MOTOCROSS WAR 3D - RUTS THAT REMEMBER (number 20, brief 81; the CEO, 2026-12-23: "have the track throughout the race create ruts in the track, memory of where each bike went in the track"; 2026-10-19: "the track should be perfect,
   but the ruts get deeper and deeper as the night goes on"). VIEW ONLY: where a rider is along the track, his time, his place and every result stay the model's. Pure maths, no three.js, no DOM (r3d-track.js owns the mesh and the texture).
   THE MEMORY  N(row, cell): how many wheels have gone over that place, weighted by how hard they dig (speed, a corner, the take-off lip, a braking zone). Fed by the riders' own drawn positions (st.s, st.lat: where the tyres really are), every
   metre or half metre they cover, spread over the width of a tyre and its wander (sigma 0.2 m). Nothing is random: the same ride gives the same table, whatever the frame rate (a rider that moves 0.7 m a frame is stamped on every row he crosses).
   THE DEPTH   D = Dmax x (1 - exp(-N / n0)); Dmax is 6 cm on a straight and 26 cm in a corner (a take-off lip 9 cm, the whoops keep their own scour), the dirt dug out is pushed up beside the trench (a lip, 45% of the volume, spread over 0.55 m).
   THE NIGHT   the heats, the LCQ and the Main of one round on one track add to the same table: a race that starts where the last one ended (the laps the night has run = its base) keeps its memory, the crew grooms it first (15% off, 25% before the Main);
               a table that is not there (a saved race, a replay, a restarted TV) is rebuilt from the night's own progress as the old fixed ruts were (the racing line, deeper as the night goes on): a prior, never a jump.
   WHAT IT GIVES r3d-track.js: hf (the height of every cell, m: trench and lips), tex (RGBA8 in track space for the shader: slope along, slope across, wetness / packing, cavity), and the changed rows to put on the mesh (the wheels follow the mesh). */
const clamp=(x,a,b)=>x<a?a:x>b?b:x;
const sstep=(a,b,x)=>{ const t=clamp((x-a)/(b-a),0,1); return t*t*(3-2*t); };
const SIG=0.2, N0=45, LIP=0.45, LIPS=0.55, KEEP_HEAT=0.85, KEEP_MAIN=0.75;
const STORE=new Map();   /* the night's memory per track, kept while the page lives: {N, end (the laps the night had run when the last race left it), ns, nv} */
export const nightM=p=>0.12+1.08*Math.pow(clamp(p,0,1),1.25);   /* r3d-track.js nightLevels' m, the old fixed ruts' depth over the night */

export function createRuts(R,o){
  o=o||{};
  const ns=R.ns, ds=R.ds, L=R.L, LATR=R.LATR, rows=R.rows, nv=clamp(Math.round(2*LATR/0.2),24,96), dl=2*LATR/nv, nt=ns;
  const key=(R.C&&R.C.id||"")+"|"+ns+"|"+nv+"|"+Math.round(L*10);
  let st=STORE.get(key); if(!st||st.N.length!==ns*nv){ st={N:new Float32Array(ns*nv),end:0,key:key}; STORE.set(key,st); }
  const N=st.N, N0s=new Float32Array(ns*nv), Hf=new Float32Array(ns*nv), D=new Float32Array(nv), TMP=new Float32Array(32);
  const data=new Uint8Array(nt*nv*4), dirty=new Uint8Array(ns), list=new Int32Array(ns), prow=new Uint8Array(ns);   /* dirty: rows to recompute; prow: rows whose texture and mesh must be sent */
  let nList=0, nPub=0; const pub=new Int32Array(ns);
  /* the facts of every row: how much a wheel digs there and how deep the dirt can go */
  const WROW=new Float32Array(ns), DMAX=new Float32Array(ns), EDGE=new Float32Array(ns);
  for(let i=0;i<ns;i++){
    const A=clamp(rows.A[i]||0,0,1), lip=clamp(rows.lipw[i]||0,0,1), brk=clamp(rows.brake[i]||0,0,1), wh=rows.whoop[i]>0?1:0, sand=clamp(rows.sand[i]||0,0,1), acc=clamp(rows.accel[i]||0,0,1);
    WROW[i]=(0.35+0.65*A)*(1+0.9*lip)*(1+0.5*brk)*(1+0.4*acc)*(wh?0.35:1)*(1+0.5*sand);
    DMAX[i]=Math.min(0.30,(0.06+0.20*A)*(1+0.5*sand))*(wh?0.3:1); if(lip>0.2) DMAX[i]=Math.max(DMAX[i],0.09*lip);
    EDGE[i]=Math.max(0.05,(rows.hw[i]||LATR)-0.4); }
  const latOf=j=>-LATR+(j+0.5)*dl, colOf=lat=>(lat+LATR)/dl-0.5;
  /* the previous drawn place of every rider (loop s, lateral): a rider is stamped on every row he has crossed since the last frame */
  let ps=new Float64Array(64), pl=new Float64Array(64), pv=new Uint8Array(64), laps=0, base=0, total=2, len=1, nStamps=0, enabled=o.enabled!==false;
  function mark(i){ if(!dirty[i]){ dirty[i]=1; list[nList++]=i; } }
  function stampRow(i,lat,w){
    if(Math.abs(lat)>EDGE[i]) return;
    const x=colOf(lat), r=Math.ceil(3*SIG/dl); let j0=Math.max(0,Math.floor(x)-r), j1=Math.min(nv-1,Math.floor(x)+r+1), sum=0;
    for(let j=j0;j<=j1;j++){ const d=(j-x)*dl/SIG, g=Math.exp(-0.5*d*d); TMP[j-j0]=g; sum+=g; }
    if(sum<=0) return; const k=w/sum, b=i*nv; for(let j=j0;j<=j1;j++) N[b+j]+=TMP[j-j0]*k;
    mark(i); nStamps++; }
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
        if(d>0.001&&d<6){ const i0=Math.floor(ps[k]/ds), i1=Math.floor(s/ds), n=((i1-i0)%ns+ns)%ns;
          if(n>0&&n<10){ const sp=clamp(0.5+(q.v||0)/20,0.5,1.45);
            for(let t=1;t<=n;t++){ const i=(i0+t)%ns, f=clamp(((i0+t)*ds-ps[k])/d,0,1), lt=pl[k]+(lat-pl[k])*f; stampRow(i,lt,sp*WROW[i]); } } } }
      ps[k]=s; pl[k]=lat; pv[k]=1; }
    laps=Dm/L; if(base+Math.min(len,laps)>st.end) st.end=base+Math.min(len,laps);
  }
  /* one dirty row: the depth of its cells, the height (trench and lip), then the texture rows around it */
  function heightRow(i){
    const b=i*nv, dm=DMAX[i]; for(let j=0;j<nv;j++) D[j]=dm*(1-Math.exp(-N[b+j]/N0));
    const r=Math.ceil(2.4*LIPS/dl); let wsum=0; for(let q=-r;q<=r;q++){ const d=q*dl/LIPS, g=Math.exp(-0.5*d*d); TMP[q+r]=g; wsum+=g; } for(let q=0;q<=2*r;q++) TMP[q]/=wsum;
    for(let j=0;j<nv;j++){ let acc=0; for(let q=-r;q<=r;q++){ const jj=j+q; if(jj>=0&&jj<nv) acc+=TMP[q+r]*D[jj]; } Hf[b+j]=-D[j]+LIP*acc; } }
  function texRow(i){
    const ip=((i+1)%ns)*nv, im=((i-1+ns)%ns)*nv, ic=i*nv, inv2s=1/(2*ds), inv2l=1/(2*dl), dm=DMAX[i];
    for(let j=0;j<nv;j++){ const jp=Math.min(nv-1,j+1), jm=Math.max(0,j-1), gs=(Hf[ip+j]-Hf[im+j])*inv2s, gl=(Hf[ic+jp]-Hf[ic+jm])*inv2l/((jp-jm)/2||1), p=(j*nt+i)*4, n=N[ic+j], dep=dm*(1-Math.exp(-n/N0));
      data[p]=Math.round(clamp(0.5+gs*0.5,0,1)*255); data[p+1]=Math.round(clamp(0.5+gl*0.5,0,1)*255);
      data[p+2]=Math.round(clamp(Math.max(dep/0.15,0.8*(1-Math.exp(-n/12))),0,1)*255); data[p+3]=Math.round(clamp(dep/0.2,0,1)*0.85*255); } }
  /* up to `max` dirty rows a frame: the rows that changed are queued for the mesh (pub) */
  function process(max){
    let done=0;
    while(nList>0&&done<max){ const i=list[--nList]; dirty[i]=0; heightRow(i); done++;
      for(let q=-1;q<=1;q++){ const t=(i+q+ns)%ns; if(!prow[t]){ prow[t]=1; pub[nPub++]=t; } } }
    return done; }
  /* the texture rows of the queued rows: call once before sending (their neighbours' heights are final now) */
  function publish(cb){ let n=0; for(let q=0;q<nPub;q++){ const i=pub[q]; prow[i]=0; texRow(i); if(cb) cb(i); n++; } nPub=0; return n; }
  /* the lateral height at row i, cell position lat, low-passed over a window of +-w (m): what the mesh's vertices carry */
  function heightAt(i,lat,w){
    const b=((i%ns)+ns)%ns*nv; let acc=0;
    for(let q=-1;q<=1;q++){ const x=colOf(lat+q*w), j0=clamp(Math.floor(x),0,nv-1), j1=Math.min(nv-1,j0+1), f=clamp(x-j0,0,1), v=Hf[b+j0]+(Hf[b+j1]-Hf[b+j0])*f; acc+=v*(q===0?0.5:0.25); }
    return acc; }
  /* how deep the trench is at loop distance s, lateral lat (m, 0 = fresh dirt): the deepest cell within 0.35 m (what a rider reads ahead of him) */
  function depthAt(s,lat){ s%=L; if(s<0) s+=L; const i=Math.round(s/ds)%ns, b=i*nv, j0=clamp(Math.floor(colOf(lat-0.35)),0,nv-1), j1=clamp(Math.ceil(colOf(lat+0.35)),0,nv-1); let m=0; for(let j=j0;j<=j1;j++){ const d=-Hf[b+j]; if(d>m) m=d; } return m; }
  function all(){ for(let i=0;i<ns;i++) heightRow(i); }
  /* the night: base = the laps the night ran before this race, total = the night's laps in all, len = this race's laps */
  function setNight(n){
    n=n||{}; base=Math.max(0,+n.base||0); total=Math.max(1e-6,+n.total||2); len=Math.max(1,+n.len||1); laps=0;
    if(base<0.05){ N.fill(0); st.end=0; }
    else if(st.end>0&&Math.abs(st.end-base)<0.75){ const k=base+len>=total-0.01?KEEP_MAIN:KEEP_HEAT; for(let i=0;i<N.length;i++) N[i]*=k; }
    else prior(base/total);
    st.end=base; N0s.set(N); pv.fill(0); all(); fresh(); }
  /* the same night again from its start (the gate of a race that is run over) */
  function restart(){ N.set(N0s); st.end=base; laps=0; pv.fill(0); all(); fresh(); }
  function fresh(){ for(let i=0;i<ns;i++) if(!prow[i]){ prow[i]=1; pub[nPub++]=i; } nList=0; dirty.fill(0); }
  /* a table that is not there: what the night's p has dug where the racing line runs (the old fixed ruts' place and depth), as a memory */
  function prior(p){
    const m=nightM(p);
    for(let i=0;i<ns;i++){ const A=clamp(rows.A[i]||0,0,1), line=rows.line[i]||0, b=i*nv, dm=DMAX[i], base0=0.2*A*m, st0=0.3*(1-A)*sstep(0,0.5,m);
      for(let j=0;j<nv;j++){ const lat=latOf(j); if(Math.abs(lat)>EDGE[i]){ N[b+j]=0; continue; }
        const g=Math.exp(-0.5*Math.pow((lat-line)/0.4,2)), w1=Math.exp(-0.5*Math.pow((lat-line-Math.sign(line||1)*0.6)/0.3,2)), g0=0.04*st0*(Math.exp(-0.5*Math.pow((lat+0.62)/0.3,2))+Math.exp(-0.5*Math.pow((lat-0.62)/0.3,2))),
          t=Math.min(0.93*dm,base0*(g+0.35*w1)+g0); N[b+j]=t>0&&dm>0?-N0*Math.log(1-t/dm):0; } } }
  /* a fall: a gouge where the bike went down (a few passes' worth, at once) */
  function gouge(s,lat,w){ const i=Math.round(s/ds)%ns; stampRow(i,lat,w||4); stampRow((i+1)%ns,lat,(w||4)*0.7); stampRow((i+ns-1)%ns,lat,(w||4)*0.7); }
  function stats(){ let mx=0, sum=0, cnt=0; for(let i=0;i<Hf.length;i++){ const h=-Hf[i]; if(h>mx) mx=h; } for(let i=0;i<N.length;i++){ if(N[i]>0.5){ sum+=N[i]; cnt++; } } return {maxDepth:+mx.toFixed(3),cells:cnt,stamps:nStamps,nt:nt,nv:nv,bytes:data.length,end:+st.end.toFixed(2)}; }
  return {nt:nt,nv:nv,ns:ns,ds:ds,dl:dl,LATR:LATR,N:N,hf:Hf,data:data,frame:frame,process:process,publish:publish,heightAt:heightAt,depthAt:depthAt,setNight:setNight,restart:restart,gouge:gouge,stats:stats,all:all,
    pending:()=>nList+nPub,setEnabled:v=>{ enabled=!!v; },state:()=>st,edge:EDGE};
}
export function clearStore(){ STORE.clear(); }
