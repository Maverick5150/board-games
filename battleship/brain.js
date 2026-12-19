/* BATTLESHIP - the computer players' brain. Loaded by engine.js in the browser (or require()d in tests after engine.js).
   Every decision is made from snapshot(G, seat) ONLY: the seat's own fleet, and for the other fleet just the public shot results (miss, hit, sunk ship cells, and
   hit names where the answer rules say so). Nothing hidden is read (BG_audit/games/battleship/brain_test.js proves it: changing the other seat's fleet and the engine's
   RNG never changes a decision; a deliberately cheating brain is caught by the same test).
   Skills differ in KNOWLEDGE and depth (RULES.md):
     easy    random unshot squares; after a hit it sometimes shoots one of the squares around it; places its fleet at random.
     medium  hunt and target: hunts on a checkerboard (every ship covers one square of each colour), after a hit it tries the squares around it and follows a line of
             hits to both ends until the ship is sunk; places its fleet at random.
     hard    probability density: for every ship still afloat it counts every placement that fits (no miss, no sunk ship's square; a placement through an unsunk hit
             counts 20 times as much per hit it covers), adds the counts up and shoots the square with the highest total (random among equals). This is the
             algorithm DataGenetics (N. Berry, 2011) describes; with the announced sinking it is worth about 42 shots a game on a random fleet. Salvo: pick, then
             treat the pick as a miss and count again, until the volley is full. Places its fleet with a mild liking for the edge.
     expert  full consistency, by sampling: it draws many complete enemy fleets that agree with everything it has been told (every unsunk hit covered by an
             unsunk ship, no ship on a miss or a sunk ship, no overlap, no touching when that rule is on, hits named when the rules name them) and shoots the square
             that holds a ship in the largest weighted share of them; the sampler is deterministic from the seat's own RNG and its budget counts samples, never the
             clock. Salvo: the same, a pick at a time, each pick treated as a miss for the next. Places its fleet by a seeded mix of styles (see PLACE).
   Per AI-TASK.md every computer seat has its own brain, plain data in G.ai.b[seat] (saved with the game): a temperament (balanced / bold / reserved: only its
   lines and, for easy, how often it follows a hit), a hunting parity (medium), its own RNG (b.r, an LCG: it never touches the game's G.rs), a per-device table
   in localStorage 'bg_ai_battleship' (versioned, bounded, try/catch: where the humans on this device put their ships; expert leans on it after a few games),
   a sanity filter (never an illegal move) and short lines. */
(function(g){
"use strict";
var BS=g.Battleship, E=BS&&BS.Engine, KEY="bg_ai_battleship", VER=1;
if(!E||BS.Brain) return;
var NOTE="Battleship is hide and seek on a grid. Easy fires at random. Medium hunts on a checkerboard and finishes a ship it has found. Hard counts every way the ships left could still fit and fires at the likeliest square. Expert imagines thousands of fleets that fit what it has been told.";
var SKILL={easy:{label:"Easy"},medium:{label:"Medium"},hard:{label:"Hard"},expert:{label:"Expert"}};
var TEMPER=["balanced","bold","reserved"];
/* S = sampled fleets per decision (a budget, never a clock) */
var TIER={easy:{S:0},medium:{S:0},hard:{S:0},expert:{S:1400}};
var HEAVY=20, HEAVY_MODE="pow";   // the weight of a placement through an unsunk hit: HEAVY^hits (pow) or 1+HEAVY*hits (add); tune() is for the tournament only
var scale=1;
var TIE="random";
function tune(o){ if(o&&(o.tie==="first"||o.tie==="random")) TIE=o.tie; if(o&&+o.heavy>0) HEAVY=+o.heavy; if(o&&(o.mode==="pow"||o.mode==="add")) HEAVY_MODE=o.mode; }
function setScale(f){ f=+f; scale=(isFinite(f)&&f>0)?f:1; }
var stats={calls:0,maxMs:0,totalMs:0,over10:0,over50:0,over250:0,errors:0,lastError:"",fallback:0,trials:0,failed:0,thin:0};
var store=null, storeSet=false;
function getStore(){ if(storeSet) return store; try{ return g.localStorage||null; }catch(e){ return null; } }
function setStore(s){ store=s; storeSet=true; }
function clamp(x,a,b){ return x<a?a:x>b?b:x; }
function now(){ try{ return (g.performance&&g.performance.now)?g.performance.now():Date.now(); }catch(e){ return Date.now(); } }
function hasOwn(o,k){ return Object.prototype.hasOwnProperty.call(o,k); }
function mix(a,b){ var h=Math.imul((a|0)^0x9e3779b9,0x85ebca6b); h^=h>>>13; h=Math.imul(h^(b|0),0xc2b2ae35); h^=h>>>16; h=Math.imul(h,0x27d4eb2f); h^=h>>>15; return h>>>0; }
function hash(str){ var h=2166136261; str=String(str); for(var i=0;i<str.length;i++){ h^=str.charCodeAt(i); h=Math.imul(h,16777619); } return h>>>0; }
function rnd(b){ b.r=(Math.imul(b.r,1664525)+1013904223)>>>0; return b.r/4294967296; }
function rfOf(b){ return function(){ return rnd(b); }; }
function pickOf(b,a){ return a[Math.floor(rnd(b)*a.length)]; }
function isCpu(G,s){ var p=G.players[s]; return !!p&&!p.human; }
function skillOf(G,s){ var k=G.players[s]&&G.players[s].skill; return (k==="easy"||k==="hard"||k==="expert")?k:"medium"; }

/* ---------- the per-device table (cross-game learning): where the humans here put their ships ---------- */
function freshTable(){ var h=[], i; for(i=0;i<100;i++) h.push(0); return {v:VER,games:0,hum:0,cpuGames:0,cpuWins:0,heat:h}; }
function num(x,max){ x=+x; return isFinite(x)&&x>0?Math.min(max,x):0; }
function readTable(){
  var t=freshTable();
  try{
    var s=getStore(), raw=s&&s.getItem(KEY); if(!raw) return t;
    var d=JSON.parse(raw); if(!d||d.v!==VER) return t;
    t.games=Math.floor(num(d.games,1e7)); t.hum=Math.floor(num(d.hum,1e4)); t.cpuGames=Math.floor(num(d.cpuGames,1e7)); t.cpuWins=Math.min(t.cpuGames,Math.floor(num(d.cpuWins,1e7)));
    if(Array.isArray(d.heat)&&d.heat.length===100){ for(var i=0;i<100;i++) t.heat[i]=Math.floor(num(d.heat[i],1e4)); }
  }catch(e){}
  return t;
}
function writeTable(t){ try{ var s=getStore(); if(s) s.setItem(KEY,JSON.stringify(t)); }catch(e){} }
/* a prior over cells from the table: null until a few games were seen */
function priorFromTable(size){
  if(size!==10) return null;
  var t=readTable(); if(t.hum<4) return null;
  var tot=0, i, m, gam=Math.min(0.6,t.hum/40), out=[];
  for(i=0;i<100;i++) tot+=t.heat[i];
  if(tot<40) return null;
  m=tot/100;
  for(i=0;i<100;i++){ var ratio=(t.heat[i]+0.5*m)/(1.5*m); out.push(Math.round(clamp(1+gam*(ratio-1),0.6,1.6)*1000)/1000); }
  return out;
}

/* ---------- the brain's own state ---------- */
function brainOf(G,s){
  if(!G.ai||G.ai.v!==VER||!G.ai.b) G.ai={v:VER,b:{}};
  var b=G.ai.b[s];
  if(!b){
    var sn=E.snapshot(G,s), h=hash(G.players[s].name+"|"+s+"|"+sn.size+"|"+JSON.stringify(sn.o)+"|"+sn.mine.seed);
    b={t:h%3,r:(h^0x9e3779b9)>>>0,par:(h>>>5)&1,said:-9,hp:priorFromTable(sn.size),sty:null};
    G.ai.b[s]=b;
  }
  return b;
}
function timed(f){
  var t=now(), r=null;
  try{ r=f(); }catch(e){ stats.errors++; stats.lastError=String(e&&e.message||e)+" "+String(e&&e.stack||"").split("\n")[1]; r=null; }
  var d=now()-t; stats.calls++; stats.totalMs+=d; if(d>stats.maxMs) stats.maxMs=d; if(d>10) stats.over10++; if(d>50) stats.over50++; if(d>250) stats.over250++;
  return r;
}

/* ---------- what the snapshot tells (the only input): a view of the grid the seat shoots at ---------- */
function viewOf(snap,exact){
  var me=snap.me, foe=1-me, size=snap.size, N=size*size, o=snap.o, side=snap.side[foe], ships=snap.ships, i, left=[], lens=[], gr=new Int8Array(N), nm=new Int8Array(N), plain=o.announce==="plain";
  for(i=0;i<N;i++){ gr[i]=snap.grids[foe][i]; nm[i]=snap.named[foe][i]||0; }
  for(i=0;i<ships.length;i++){ lens.push(ships[i].len); if(plain||side.left.indexOf(ships[i].id)>=0) left.push(i); }
  var v={size:size,N:N,grid:gr,nm:nm,ships:ships,lens:lens,left:left,plain:plain,named:o.announce==="named",noTouch:o.touch==="no",sunk:side.sunk||[]};
  if(plain&&!exact) presume(v);   // expert (exact) keeps every hit open: its sampler covers them with whichever ships fit
  return v;
}
/* plain answers never say "sunk": a straight run of hits shut in at both ends, with no hit beside it, is taken to be a ship of that length (a guess) */
function presume(v){
  var size=v.size, g2=v.grid, d, r, c, dr, dc, x, y, len, i, k, cells, ok, ex1, ex2;
  for(d=0;d<2;d++){
    dr=d===0?0:1; dc=d===0?1:0;
    for(r=0;r<size;r++) for(c=0;c<size;c++){
      if(g2[r*size+c]!==2) continue;
      x=r-dr; y=c-dc; if(x>=0&&y>=0&&g2[x*size+y]===2) continue;
      len=0; cells=[]; x=r; y=c; while(x<size&&y<size&&g2[x*size+y]===2){ cells.push(x*size+y); len++; x+=dr; y+=dc; }
      if(len<2) continue;
      ex1=(r-dr<0||c-dc<0)?1:g2[(r-dr)*size+(c-dc)]; ex2=(x>=size||y>=size)?1:g2[x*size+y];
      if((ex1!==1&&ex1!==3)||(ex2!==1&&ex2!==3)) continue;
      ok=true;
      for(i=0;i<cells.length&&ok;i++){ var cr=Math.floor(cells[i]/size), cc=cells[i]%size, px=cr+dc, py=cc+dr, qx=cr-dc, qy=cc-dr;
        if((px<size&&py<size&&g2[px*size+py]===2)||(qx>=0&&qy>=0&&g2[qx*size+qy]===2)) ok=false; }
      if(!ok) continue;
      for(k=0;k<v.left.length;k++) if(v.lens[v.left[k]]===len) break;
      if(k>=v.left.length) continue;
      v.left.splice(k,1); for(i=0;i<cells.length;i++) g2[cells[i]]=3;
    }
  }
}
/* the placements of every ship still afloat that agree with the shots: valid[i] = [placement index...], P[i] = E.placements(size, len) */
function buildValid(v,extra){
  var size=v.size, N=v.N, block=new Uint8Array(N), i, k, q, c, r, cc, dr, dc, x, y, out={}, P={}, cnt={};
  for(i=0;i<N;i++){ if(v.grid[i]===1||v.grid[i]===3) block[i]=1; }
  if(extra) for(i=0;i<extra.length;i++) block[extra[i]]=1;
  if(v.noTouch&&!v.plain){
    for(i=0;i<N;i++) if(v.grid[i]===3){ r=Math.floor(i/size); cc=i%size;
      for(dr=-1;dr<=1;dr++) for(dc=-1;dc<=1;dc++){ x=r+dr; y=cc+dc; if(x<0||y<0||x>=size||y>=size) continue; if(v.grid[x*size+y]!==3&&v.grid[x*size+y]!==2) block[x*size+y]=1; } }
  }
  for(i=0;i<v.ships.length;i++) cnt[i]=0;
  if(v.named) for(i=0;i<N;i++) if(v.grid[i]===2&&v.nm[i]) cnt[v.nm[i]-1]++;
  v.left.forEach(function(u){
    var L=v.lens[u], pl=E.placements(size,L), list=[], hitsCov, ok;
    for(k=0;k<pl.n;k++){
      ok=true; hitsCov=0;
      for(q=0;q<L;q++){ c=pl.cells[k*L+q]; if(block[c]){ ok=false; break; } if(v.grid[c]===2){ hitsCov++; if(v.named&&v.nm[c]!==u+1){ ok=false; break; } } }
      if(!ok) continue;
      if(v.named&&hitsCov!==cnt[u]) continue;
      list.push(k);
    }
    out[u]=list; P[u]=pl;
  });
  return {valid:out,P:P,block:block};
}

/* ---------- hard: the probability density (DataGenetics) ---------- */
function density(v,picks){
  var B=buildValid(v,picks), dens=new Float64Array(v.N), isPick=null, i, k, q, u, L, pl, list, c, w, h;
  if(picks&&picks.length){ isPick=new Uint8Array(v.N); for(i=0;i<picks.length;i++) isPick[picks[i]]=1; }
  for(i=0;i<v.left.length;i++){
    u=v.left[i]; L=v.lens[u]; pl=B.P[u]; list=B.valid[u];
    for(k=0;k<list.length;k++){
      w=1; h=0;
      for(q=0;q<L;q++) if(v.grid[pl.cells[list[k]*L+q]]===2) h++;
      if(h) w=HEAVY_MODE==="add"?1+HEAVY*h:Math.pow(HEAVY,h);
      for(q=0;q<L;q++){ c=pl.cells[list[k]*L+q]; if(v.grid[c]===0&&!(isPick&&isPick[c])) dens[c]+=w; }
    }
  }
  return dens;
}
function argmax(v,score,rf,exclude){
  var best=-1, bs=-1, ties=0, i, s;
  if(TIE==="first"){ for(i=0;i<v.N;i++){ if(v.grid[i]!==0||(exclude&&exclude[i])) continue; if(score[i]>bs+1e-9*Math.abs(bs)){ bs=score[i]; best=i; } } return best; }
  for(i=0;i<v.N;i++){
    if(v.grid[i]!==0||(exclude&&exclude[i])) continue;
    s=score[i];
    if(s>bs+1e-9*Math.abs(bs)){ bs=s; best=i; ties=1; }
    else if(Math.abs(s-bs)<=1e-9*Math.abs(bs)+1e-12){ ties++; if(rf()*ties<1) best=i; }
  }
  return best;
}
/* any unshot cell if every score is zero (a cramped end game) */
function anyFree(v,rf,exclude){
  var n=0, i, best=-1;
  for(i=0;i<v.N;i++){ if(v.grid[i]!==0||(exclude&&exclude[i])) continue; n++; if(rf()*n<1) best=i; }
  return best;
}

/* ---------- expert: sampled consistent fleets (sequential importance sampling) ---------- */
function sampleDensity(v,T,rf,picks,prior){
  var B=buildValid(v,picks), size=v.size, N=v.N, left=v.left, nl=left.length, noTouch=v.noTouch;
  var occ=new Int32Array(N), nbr=new Int32Array(N), acc=new Float64Array(N), tid=0, hits=[], cover={}, i, k, q, u, L, pl, list, c, hcell;
  for(i=0;i<N;i++) if(v.grid[i]===2) hits.push(i);
  for(i=0;i<nl;i++){ u=left[i]; cover[u]={}; L=v.lens[u]; pl=B.P[u]; list=B.valid[u];
    for(k=0;k<list.length;k++) for(q=0;q<L;q++){ c=pl.cells[list[k]*L+q]; if(v.grid[c]===2){ (cover[u][c]||(cover[u][c]=[])).push(list[k]); } } }
  var used=new Uint8Array(v.ships.length), placedCells=[], good=0;
  function fits(pl2,L2,pk){ var qq, cc; for(qq=0;qq<L2;qq++){ cc=pl2.cells[pk*L2+qq]; if(occ[cc]===tid||(noTouch&&nbr[cc]===tid)) return false; } return true; }
  function put(pl2,L2,pk){
    var qq, cc, r, c2, dr, dc, x, y;
    for(qq=0;qq<L2;qq++){ cc=pl2.cells[pk*L2+qq]; occ[cc]=tid; placedCells.push(cc);
      if(noTouch){ r=Math.floor(cc/size); c2=cc%size; for(dr=-1;dr<=1;dr++) for(dc=-1;dc<=1;dc++){ x=r+dr; y=c2+dc; if(x>=0&&y>=0&&x<size&&y<size) nbr[x*size+y]=tid; } } }
  }
  var t, w, ok, cnt, r2, f, pw, a, ai;
  for(t=0;t<T;t++){
    tid++; placedCells.length=0; w=1; ok=true; for(i=0;i<nl;i++) used[left[i]]=0;
    for(i=0;i<hits.length&&ok;i++){
      hcell=hits[i]; if(occ[hcell]===tid) continue;
      cnt=0;
      for(a=0;a<nl;a++){ u=left[a]; if(used[u]) continue; list=cover[u][hcell]; if(!list) continue; pl=B.P[u]; L=v.lens[u]; for(ai=0;ai<list.length;ai++) if(fits(pl,L,list[ai])) cnt++; }
      if(!cnt){ ok=false; break; }
      r2=Math.floor(rf()*cnt); f=false;
      for(a=0;a<nl&&!f;a++){ u=left[a]; if(used[u]) continue; list=cover[u][hcell]; if(!list) continue; pl=B.P[u]; L=v.lens[u];
        for(ai=0;ai<list.length;ai++) if(fits(pl,L,list[ai])){ if(r2===0){ put(pl,L,list[ai]); used[u]=1; f=true; break; } r2--; } }
      w*=cnt;
    }
    if(!ok){ stats.failed++; continue; }
    for(a=0;a<nl&&ok;a++){
      u=left[a]; if(used[u]) continue; list=B.valid[u]; pl=B.P[u]; L=v.lens[u]; cnt=0;
      for(ai=0;ai<list.length;ai++) if(fits(pl,L,list[ai])) cnt++;
      if(!cnt){ ok=false; break; }
      r2=Math.floor(rf()*cnt);
      for(ai=0;ai<list.length;ai++) if(fits(pl,L,list[ai])){ if(r2===0){ put(pl,L,list[ai]); used[u]=1; break; } r2--; }
      w*=cnt;
    }
    if(!ok){ stats.failed++; continue; }
    if(prior){ pw=1; for(i=0;i<placedCells.length;i++) pw*=prior[placedCells[i]]; w*=pw; }
    for(i=0;i<placedCells.length;i++) acc[placedCells[i]]+=w;
    good++;
  }
  stats.trials+=T;
  return {acc:acc,good:good};
}

/* ---------- medium: hunt and target ---------- */
function targetCells(v,taken,onlyLines){
  var size=v.size, g2=v.grid, ext=[], nb=[], d, r, c, dr, dc, x, y, len, i, seenN={}, seenE={};
  for(r=0;r<size;r++) for(c=0;c<size;c++){
    if(g2[r*size+c]!==2) continue;
    for(d=0;d<2;d++){
      dr=d===0?0:1; dc=d===0?1:0;
      x=r-dr; y=c-dc; if(x>=0&&y>=0&&g2[x*size+y]===2) continue;
      len=1; x=r+dr; y=c+dc; while(x<size&&y<size&&g2[x*size+y]===2){ len++; x+=dr; y+=dc; }
      if(len<2) continue;
      var e1r=r-dr, e1c=c-dc;
      if(e1r>=0&&e1c>=0&&g2[e1r*size+e1c]===0&&!taken[e1r*size+e1c]&&!seenE[e1r*size+e1c]){ seenE[e1r*size+e1c]=1; ext.push(e1r*size+e1c); }
      if(x<size&&y<size&&g2[x*size+y]===0&&!taken[x*size+y]&&!seenE[x*size+y]){ seenE[x*size+y]=1; ext.push(x*size+y); }
    }
  }
  if(ext.length||onlyLines) return {ext:ext,nb:[]};
  for(r=0;r<size;r++) for(c=0;c<size;c++){
    if(g2[r*size+c]!==2) continue;
    var ds=[[1,0],[-1,0],[0,1],[0,-1]];
    for(i=0;i<4;i++){ x=r+ds[i][0]; y=c+ds[i][1]; if(x<0||y<0||x>=size||y>=size) continue; var ix=x*size+y; if(g2[ix]===0&&!taken[ix]&&!seenN[ix]){ seenN[ix]=1; nb.push(ix); } }
  }
  return {ext:ext,nb:nb};
}
function mediumPick(v,taken,b){
  var rf=rfOf(b), tc=targetCells(v,taken,false), i, c, r, ok=[];
  if(tc.ext.length) return tc.ext[Math.floor(rf()*tc.ext.length)];
  if(tc.nb.length) return tc.nb[Math.floor(rf()*tc.nb.length)];
  for(i=0;i<v.N;i++){ if(v.grid[i]!==0||taken[i]) continue; r=Math.floor(i/v.size); c=i%v.size; if(((r+c)&1)===b.par) ok.push(i); }
  if(ok.length) return ok[Math.floor(rf()*ok.length)];
  return anyFree(v,rf,taken);
}
function easyPick(v,taken,b){
  var rf=rfOf(b), follow=b.t===1?0.6:b.t===2?0.35:0.5;
  var tc=targetCells(v,taken,false), pool=tc.ext.length?tc.ext:tc.nb;
  if(pool.length&&rf()<follow) return pool[Math.floor(rf()*pool.length)];
  return anyFree(v,rf,taken);
}

/* ---------- the shots for this turn (cell indices) ---------- */
function shootCells(snap,b,skill,k){
  var v=viewOf(snap,skill==="expert"), picks=[], taken=new Uint8Array(v.N), i, c, rf=rfOf(b), T, S;
  for(i=0;i<k;i++){
    if(skill==="easy") c=easyPick(v,taken,b);
    else if(skill==="medium") c=mediumPick(v,taken,b);
    else if(skill==="hard"){ var d=density(v,picks); c=argmax(v,d,rf,taken); if(c<0||d[c]<=0) c=(c>=0&&d[c]>0)?c:anyFree(v,rf,taken); }
    else {
      S=Math.max(80,Math.round(TIER.expert.S*scale)); T=Math.max(60,Math.floor(S/(k>1?Math.min(k,3):1)));
      var sd=sampleDensity(v,T,rf,picks,b.hp), sc=null;
      if(sd.good>=Math.max(6,T/40)) sc=sd.acc; else { stats.thin++; sc=density(v,picks); }
      c=argmax(v,sc,rf,taken); if(c<0||sc[c]<=0) c=anyFree(v,rf,taken);
    }
    if(c<0) break;
    picks.push(c); taken[c]=1;
  }
  return picks;
}

/* ---------- placing the fleet ----------
   PLACE styles (weights over the placements of one ship: the fleet is built longest ship first, each ship drawn by its weight among the placements that still fit;
   a style is chosen per game from the seat's own seed). edge = leans to the outer rings (a density shooter reaches the middle first); centre = leans to the middle;
   spread = leans to the corners and away from the other ships' rings; uniform = every legal fleet alike. Measured in tournament.js. */
function ringOf(r,c,size){ return Math.min(r,c,size-1-r,size-1-c); }
var STYLES={
  uniform:function(){ return null; },
  edge:function(size){ return function(len,r,c,dir){ var s=0, j; for(j=0;j<len;j++) s+=ringOf(dir==="h"?r:r+j,dir==="h"?c+j:c,size); return Math.exp(-0.45*s/len); }; },
  centre:function(size){ return function(len,r,c,dir){ var s=0, j; for(j=0;j<len;j++) s+=ringOf(dir==="h"?r:r+j,dir==="h"?c+j:c,size); return Math.exp(0.45*s/len); }; },
  edge2:function(size){ return function(len,r,c,dir){ var s=0, j; for(j=0;j<len;j++) s+=ringOf(dir==="h"?r:r+j,dir==="h"?c+j:c,size); return Math.exp(-0.9*s/len); }; },
  rim5:function(size){ return function(len,r,c,dir){ var s=0, j, rg; for(j=0;j<len;j++){ rg=ringOf(dir==="h"?r:r+j,dir==="h"?c+j:c,size); s+=(rg===0?1:0); } return s>=len?12:1; }; },
  rim:function(size){ return function(len,r,c,dir){ var s=0, j, rg; for(j=0;j<len;j++){ rg=ringOf(dir==="h"?r:r+j,dir==="h"?c+j:c,size); s+=(rg===0?1:0); } return s>=len?3:1; }; }
};
var PLACE={easy:["uniform"],medium:["uniform"],hard:["uniform","edge"],expert:["uniform","uniform","edge2","rim5"]};
function placeFleet(G,s,style){
  var snap=E.snapshot(G,s); if(!snap.mine) return null;
  var b=brainOf(G,s), skill=skillOf(G,s), o=snap.o, seed=snap.mine.seed;
  var sty=style||(function(){ var set=PLACE[skill]; var st=mix(seed,0x57A1E); return set[st%set.length]; })();
  b.sty=sty;
  var wf=STYLES[sty](snap.size);
  var f=E.randomFleet(seed,{size:o.size,fleet:o.fleet,touch:o.touch,weight:wf||undefined});
  return f?{t:"place",s:s,fleet:f}:null;
}

/* ---------- the move the engine needs from this seat ---------- */
function decide(G,s){
  var r=timed(function(){
    var snap=E.snapshot(G,s);
    if(!snap.legal.length) return null;
    var f=snap.legal[0];
    if(f.t==="place") return placeFleet(G,s,null);
    var b=brainOf(G,s), skill=skillOf(G,s), k=f.free?f.k:1, picks=shootCells(snap,b,skill,k), size=snap.size;
    if(!picks.length) return null;
    if(snap.o.version==="salvo") return {t:"fire",s:s,shots:picks.map(function(ix){ return [Math.floor(ix/size),ix%size]; })};
    return {t:"fire",s:s,r:Math.floor(picks[0]/size),c:picks[0]%size};
  });
  if(!r||!acceptable(G,s,r)){ stats.fallback++; return E.defaultMove(G,s,{plain:true}); }
  return r;
}
/* the sanity filter, from the public state only */
function acceptable(G,s,m){
  var snap=E.snapshot(G,s), f=snap.legal[0];
  if(!f||m.t!==f.t||m.s!==s) return false;
  if(m.t==="place"){ return E.readFleet(snap.o,m.fleet).ok; }
  var size=snap.size, gr=snap.grids[1-s], i;
  if(snap.o.version==="salvo"){
    if(!Array.isArray(m.shots)||m.shots.length!==f.k) return false;
    var seen={};
    for(i=0;i<m.shots.length;i++){ var p=m.shots[i], ix=p[0]*size+p[1]; if(seen[ix]||gr[ix]) return false; seen[ix]=1; }
    return true;
  }
  return gr[m.r*size+m.c]===0;
}
/* the likelihood map the seat sees (for tests and hints): per cell a number >= 0, 0 on cells already shot */
function search(G,s,skill){
  var snap=E.snapshot(G,s), sk=skill||skillOf(G,s), v=viewOf(snap,sk==="expert"), b=brainOf(G,s);
  if(sk==="expert"){ var sd=sampleDensity(v,Math.max(80,Math.round(TIER.expert.S*scale)),rfOf(b),null,b.hp); return sd.good>=6?sd.acc:density(v,null); }
  return density(v,null);
}

/* ---------- the baseline (tournament only): a random unshot square, or a random fleet ---------- */
function baseline(G,s,rf){
  var snap=E.snapshot(G,s), f=snap.legal[0]; if(!f) return null;
  rf=rf||rfOf(brainOf(G,s));
  if(f.t==="place"){ var fl=E.randomFleet(Math.floor(rf()*4294967296),{size:snap.o.size,fleet:snap.o.fleet,touch:snap.o.touch}); return fl?{t:"place",s:s,fleet:fl}:null; }
  var size=snap.size, free=[], i, gr=snap.grids[1-s]; for(i=0;i<size*size;i++) if(!gr[i]) free.push(i);
  if(snap.o.version==="salvo"){
    var k=f.k, out=[]; while(out.length<k&&free.length){ var j=Math.floor(rf()*free.length); out.push([Math.floor(free[j]/size),free[j]%size]); free[j]=free[free.length-1]; free.pop(); }
    return {t:"fire",s:s,shots:out};
  }
  var c=free[Math.floor(rf()*free.length)]; return {t:"fire",s:s,r:Math.floor(c/size),c:c%size};
}

/* ---------- pacing and talk ---------- */
function think(G,s){ var b=brainOf(G,s), l=E.snapshot(G,s).legal; return 0.8+rnd(b)*0.35+(l.length&&l[0].t==="place"?0.6:0); }
var LINES={
  hit:[["Got you!","A hit.","That one landed."],["Boom! Right on target!","Direct hit!","I felt that one."],["A hit, I believe.","That found something.","Noted."]],
  miss:[["Nothing there.","Splash.","A miss."],["Dang, water again!","Missed!","Argh!"],["Water. Next.","A miss, then.","Not there."]],
  sunk:[["I sank your ship.","Down she goes.","One ship fewer."],["Sunk! Say goodbye!","Another one down!","Glub glub!"],["That is one ship less, I think.","She is gone.","Sunk."]],
  lost:[["You sank one. Well done.","I lost a ship.","That hurt."],["Hey! That was my ship!","No fair!","Argh, a ship down!"],["I see. A ship down.","Fair shooting.","Noted."]],
  ouch:[["You found me.","A hit on me.","Oh."],["Ouch!","Lucky shot!","Hey!"],["That one stung.","Well found.","Hm."]],
  salvo:[["A good volley.","Several hit.","That was a good one."],["What a volley!","Fire!","Three in a row!"],["A steady volley.","Quite a few hit.","Some landed."]],
  win:[["Your fleet is gone. Good game.","I win that one.","All ships sunk."],["Victory! All ships sunk!","Admiral wins!","Too easy!"],["Good game. I have won.","That is the game.","Thank you."]],
  lose:[["Well played. My fleet is gone.","You win.","Good shooting."],["You got me! Rematch!","Next time!","Argh!"],["Fair enough.","You won.","Nicely done."]]
};
function line(G,s,kind){ var set=LINES[kind]; if(!set||!isCpu(G,s)) return null; var b=brainOf(G,s); return pickOf(b,set[b.t]); }
/* one short line for the events of a move, or null: {s,text} (public events only) */
function react(G,ev){
  try{
    if(!ev||!ev.length) return null;
    var i, e, over=null, shooter=-1, hits=0, sunk=null, firstHit=false, nShots=0;
    for(i=0;i<ev.length;i++){ e=ev[i];
      if(e.e==="over") over=e; else if(e.e==="sunk") sunk=e;
      else if(e.e==="shot"){ if(shooter<0) shooter=e.s; nShots++; if(e.res!=="miss"){ hits++; firstHit=true; } } }
    if(over){ var w=over.winner; if(w>=0&&isCpu(G,w)) return {s:w,text:line(G,w,"win")}; if(w>=0&&isCpu(G,1-w)) return {s:1-w,text:line(G,1-w,"lose")}; return null; }
    if(shooter<0) return null;
    var vic=1-shooter, bs=isCpu(G,shooter)?brainOf(G,shooter):null, bv=isCpu(G,vic)?brainOf(G,vic):null;
    if(sunk){
      if(bv&&G.turns-bv.said>=2&&rnd(bv)<0.7){ bv.said=G.turns; return {s:vic,text:line(G,vic,"lost")}; }
      if(bs&&G.turns-bs.said>=2&&rnd(bs)<0.7){ bs.said=G.turns; return {s:shooter,text:line(G,shooter,"sunk")}; }
      return null;
    }
    if(bs&&G.turns-bs.said>=4){
      if(nShots>=3&&hits>=3&&rnd(bs)<0.7){ bs.said=G.turns; return {s:shooter,text:line(G,shooter,"salvo")}; }
      if(firstHit&&rnd(bs)<0.25){ bs.said=G.turns; return {s:shooter,text:line(G,shooter,"hit")}; }
      if(!firstHit&&rnd(bs)<0.07){ bs.said=G.turns; return {s:shooter,text:line(G,shooter,"miss")}; }
    }
    if(bv&&firstHit&&G.turns-bv.said>=4&&rnd(bv)<0.2){ bv.said=G.turns; return {s:vic,text:line(G,vic,"ouch")}; }
    return null;
  }catch(e2){ return null; }
}

/* ---------- learning at the end of a game (guarded; old or broken data never breaks a game) ---------- */
function finish(G){
  try{
    if(!G||!G.over||G.ai&&G.ai.done) return;
    if(!G.ai||G.ai.v!==VER) G.ai={v:VER,b:{}};
    G.ai.done=true;
    var t=readTable(), s, i, anyCpu=false;
    for(s=0;s<2;s++){
      var p=G.players[s]; if(!p) continue;
      if(!p.human){ anyCpu=true; t.cpuGames++; if(G.winner===s) t.cpuWins++; }
      else if(G.o.size===10&&G.fleet&&G.fleet[s]){ t.hum++; G.fleet[s].forEach(function(sh){ sh.cells.forEach(function(ci){ if(ci>=0&&ci<100) t.heat[ci]++; }); }); }
    }
    t.games++;
    if(t.hum>300){ t.hum=Math.floor(t.hum/2); for(i=0;i<100;i++) t.heat[i]=Math.floor(t.heat[i]/2); }
    if(t.cpuGames>5000){ t.cpuGames>>=1; t.cpuWins>>=1; }
    writeTable(t);
  }catch(e){}
}
function records(){ var t=readTable(); return {games:t.games,human:t.hum,cpuGames:t.cpuGames,cpuWins:t.cpuWins}; }
function hasDecisions(){ return true; }

BS.Brain={NOTE:NOTE,SKILL:SKILL,TEMPER:TEMPER,TIER:TIER,KEY:KEY,LINES:LINES,PLACE:PLACE,STYLES:STYLES,stats:stats,
  decide:decide,search:search,place:placeFleet,baseline:baseline,think:think,react:react,line:line,finish:finish,records:records,hasDecisions:hasDecisions,
  setStore:setStore,setScale:setScale,tune:tune,readTable:readTable,brainOf:brainOf,skillOf:skillOf,
  _view:viewOf,_density:density,_sample:sampleDensity,_shoot:shootCells,_acceptable:acceptable,_prior:priorFromTable};
if(typeof module!=="undefined"&&module.exports) module.exports=BS.Brain;
})(typeof window!=="undefined"?window:globalThis);
