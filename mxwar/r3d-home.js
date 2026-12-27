/* MOTOCROSS WAR 3D - THE HOME CROWD (number 29): a rider at a race in his own state is cheered by people who know him. While he leads, and for a few seconds after he makes a pass, a handful of hand-painted signs (his
   last name, his number) go up in the crowd at the fence just ahead of him, and the crowd answers louder (the same room bed the announcers' big calls swell: MXWar.Engine.roar). Outdoor nationals and any round with a
   state; the stadiums' crowd is in the stands, far from the lens: left as it is.
   WHO: the riders of data/riderlore.js (home: "City, State" or a state) whose home state is the round's state. Only real riders, only their own names and numbers, plain words on cardboard, no slogans.
   COST: ONE mesh of six signs and their sticks (96 triangles, one draw call, one 512 x 256 texture painted once per race); the six places are moved each frame in place (nothing is allocated); nothing at all when
   nobody at the race is at home. createHome(THREE) -> H: set(look, list) per race, frame(dt, rs, list, leaderIdx, C, Co, hf, racing), dispose(). */
import {dress} from "./r3d-out-things.js";
import {fansSet} from "./r3d-culture.js";   /* (2026-12-27) the stadium fans' signs and flags are painted for each race's riders */   /* DIFFERENCE 16: the race trucks of the pits in the colours of this race's riders, the first four with a number and a name */
const PI=Math.PI;
const ST={alabama:"AL",arizona:"AZ",california:"CA",colorado:"CO",florida:"FL",georgia:"GA",illinois:"IL",indiana:"IN",kansas:"KS",maryland:"MD",michigan:"MI",minnesota:"MN",mississippi:"MS",missouri:"MO","new york":"NY","north carolina":"NC",ohio:"OH",oklahoma:"OK",oregon:"OR",pennsylvania:"PA","south carolina":"SC",tennessee:"TN",texas:"TX",washington:"WA",wisconsin:"WI",idaho:"ID",utah:"UT",nevada:"NV",iowa:"IA",kentucky:"KY","new jersey":"NJ","west virginia":"WV"};
export function stateOf(home){ const h=String(home||"").toLowerCase(); let best=""; for(const k in ST) if(h.indexOf(k)>=0&&k.length>best.length) best=k; return best?ST[best]:""; }   /* ("Northern California" -> CA; "Washington" would not match "washington, d.c.": none is in the lore) */
function lastName(n){ const p=String(n||"").replace(/\bJr\.?$/i,"").trim().split(/\s+/); return (p[p.length-1]||"").toUpperCase(); }
export function homeRiders(look,list){ const LORE=(typeof window!=="undefined"&&window.MXWarRiderLore)||{}, st=String((look&&(look.state||look.st))||"").toUpperCase(), out=[]; if(!st||!list) return out;
  const by={}; for(const k in LORE){ const r=LORE[k]; if(r&&r.name) by[r.name.toLowerCase()]=r; }
  list.forEach((r,i)=>{ const L=by[String(r.name||"").toLowerCase()]; if(L&&stateOf(L.home)===st) out.push(i); }); return out; }
export function createHome(THREE){
  const NS=6, hex=h=>h;
  const g=new THREE.BufferGeometry(), pos=new Float32Array(NS*8*3), uv=new Float32Array(NS*8*2), idx=[];
  for(let i=0;i<NS;i++){ const b=i*8; idx.push(b,b+1,b+2,b,b+2,b+3,b+4,b+5,b+6,b+4,b+6,b+7); }
  g.setAttribute("position",new THREE.BufferAttribute(pos,3)); g.setAttribute("uv",new THREE.BufferAttribute(uv,2)); g.setIndex(idx);
  const cv=document.createElement("canvas"); cv.width=512; cv.height=256; const tx=new THREE.CanvasTexture(cv); tx.colorSpace=THREE.SRGBColorSpace; tx.generateMipmaps=true; tx.minFilter=THREE.LinearMipmapLinearFilter; tx.anisotropy=4;   /* (crystal clear surfaces: mip levels, so the names do not sparkle when the signs are small) */
  const mat=new THREE.MeshBasicMaterial({map:tx,side:THREE.DoubleSide,alphaTest:0.5,fog:true}), mesh=new THREE.Mesh(g,mat); mesh.frustumCulled=false; mesh.visible=false; mesh.name="mx-home-signs";
  const S={on:false,hero:-1,idx:[],text:[],a:new Float32Array(NS),side:new Float32Array(NS),off:new Float32Array(NS),k:new Float32Array(NS),tilt:new Float32Array(NS),hot:0,prev:{},lead:false,lastRank:99,passT:-99,t:0,said:-9,key:""};
  mesh.userData.S=S;
  const paint=(who)=>{ const x=cv.getContext("2d"); x.clearRect(0,0,512,256); const cols=[["#f6f2e6","#1a1a1e"],["#ffd84a","#c01820"],["#f3a7c4","#1c2a6a"],["#f6f2e6","#c01820"],["#9bd0f0","#1a1a1e"],["#f6f2e6","#1c4aa0"]]; S.text=[];
    for(let i=0;i<NS;i++){ const cx=(i%3)*170.67, cy=Math.floor(i/3)*112, w=168, h=100, c=cols[i%cols.length], t=(i%3===1&&who.num!=null)?String(who.num):who.name; S.text.push(t);
      x.save(); x.translate(cx+w/2,cy+h/2+2); x.rotate((((i*37)%11)-5)*0.008); x.fillStyle=c[0]; x.fillRect(-w/2+2,-h/2+2,w-4,h-4); x.strokeStyle="rgba(60,40,20,.5)"; x.lineWidth=3; x.strokeRect(-w/2+3,-h/2+3,w-6,h-6);   /* (cardboard, a marker) */
      let fs=t.length>7?30:t.length>5?38:t.length>3?50:70; x.font="900 "+fs+"px 'Arial Black',Arial,sans-serif"; while(x.measureText(t).width>w-24&&fs>14){ fs-=2; x.font="900 "+fs+"px 'Arial Black',Arial,sans-serif"; }
      x.textAlign="center"; x.textBaseline="middle"; x.fillStyle=c[1]; x.fillText(t,0,3+((i*5)%3-1)); x.restore(); }
    x.fillStyle="#8a6a44"; x.fillRect(0,224,512,32); tx.needsUpdate=true; };
  const H={mesh:mesh,state:S,
    set(look,list){ try{ dress(mesh.parent,list); }catch(e){} try{ fansSet(look,list,homeRiders(look,list)); }catch(e){} S.on=false; mesh.visible=false; S.idx=homeRiders(look,list); if(!S.idx.length) return false; S.on=true; S.hero=-1; S.hot=0; S.prev={}; S.t=0; S.passT=-99;
      let h=0; const key=(look.venue||"")+"|"+S.idx.join(","); for(let i=0;i<key.length;i++) h=(h*31+key.charCodeAt(i))|0; S.seed=h;
      for(let i=0;i<NS;i++){ const r=((h>>>(i*3))&7)/7; S.side[i]=r>0.5?1:-1; S.off[i]=3.4+r*2.6; S.k[i]=0; S.tilt[i]=(r-0.5)*0.3; S.a[i]=-1e9; }
      S.list=list; return true; },
    /* per frame: rs = the riders' records (D = laps run in metres, gone), the leader's index, the course C, Co = MXWar.Course, hf = the ground's height function (outdoors) */
    frame(dt,rs,list,leader,C,Co,hf,racing){
      if(!S.on||!C||!hf){ mesh.visible=false; return; } S.t+=dt; let hero=-1, ar=0;
      if(racing){ for(const i of S.idx){ const r=rs[i]; if(!r||r.gone) continue; let rank=0; for(const o of rs) if(o&&!o.gone&&o.D>r.D+0.5) rank++; const was=S.prev[i]; S.prev[i]=rank;
        const passed=was!=null&&rank<was&&S.t>8;   /* (a place gained; the first seconds are the start's scramble) */
        if(passed||rank===0&&S.t>8){ if(S.hero!==i){ S.hero=-1; hero=i; ar=rank; } else { hero=i; ar=rank; } if(passed){ S.passT=S.t; if(S.t-S.said>12){ S.said=S.t; try{ const E=window.MXWar&&window.MXWar.Engine; if(E&&E.roar) E.roar(rank===0?3:2,2200,0.8); }catch(e){} } } }
        else if(i===S.hero&&rank===0){ hero=i; ar=0; } } }
      if(hero<0&&S.hero>=0&&S.t-S.passT<9) hero=S.hero;
      if(hero>=0&&hero!==S.hero){ S.hero=hero; if(S.t-S.passT>1) S.passT=S.t; const r=rs[hero]; for(let i=0;i<NS;i++){ S.a[i]=-1e9; } paint({name:lastName((list[hero]||{}).name),num:(list[hero]||{}).num}); }
      let rk=9; { const r0=rs[S.hero]; if(r0){ rk=0; for(const o of rs) if(o&&!o.gone&&o.D>r0.D+0.5) rk++; } } const want=S.hero>=0&&(rk===0||S.t-S.passT<9)?1:0; S.hot+=(want-S.hot)*Math.min(1,dt*(want?3:1.2)); if(S.hot<0.02||S.hero<0){ mesh.visible=false; return; }
      const r=rs[S.hero]; if(!r){ mesh.visible=false; return; } const L=C.L, o={}; let any=false;
      for(let i=0;i<NS;i++){ let d=S.a[i]; const behind=(r.D-d)%L; if(d<-1e8||behind>14||behind<-70){ d=r.D+16+i*9+(((S.seed>>>i)&3)*1.5); S.a[i]=d; S.k[i]=0; }
        S.k[i]+=(1-S.k[i])*Math.min(1,dt*2.5); const s=((d%L)+L)%L, f=Co.frame(C,s,o), sg=S.side[i], lat=sg*(f.hw+S.off[i]), c=Math.cos(f.th), sn=Math.sin(f.th), x=f.x-sn*lat, z=f.z+c*lat, y=hf(x,z), k=S.k[i]*S.hot;
        const w=0.62*k, hh=0.46*k, top=y+2.35, ux=-sg*c*w, uz=-sg*sn*w,   /* (the writing reads left to right for somebody on the track side) */ tl=S.tilt[i];   /* (the board above the heads, tipped a little, its stick down to the shoulders) */
        const b=i*8*3, v=(j,px,py,pz)=>{ pos[b+j*3]=px; pos[b+j*3+1]=py; pos[b+j*3+2]=pz; };
        v(0,x-ux,top-hh*2+tl*w,z-uz); v(1,x+ux,top-hh*2-tl*w,z+uz); v(2,x+ux,top-tl*w,z+uz); v(3,x-ux,top+tl*w,z-uz);
        v(4,x-c*0.03,y+1.2*k,z-sn*0.03); v(5,x+c*0.03,y+1.2*k,z+sn*0.03); v(6,x+c*0.03,top-hh*2,z+sn*0.03); v(7,x-c*0.03,top-hh*2,z-sn*0.03);
        const cx=(i%3)*170.67/512, cy=Math.floor(i/3)*112/256, cw=168/512, ch=100/256, u=i*16, q=(j,a,b2)=>{ uv[u+j*2]=a; uv[u+j*2+1]=b2; };
        q(0,cx,1-(cy+ch)); q(1,cx+cw,1-(cy+ch)); q(2,cx+cw,1-cy); q(3,cx,1-cy); const sx=0.5, sy=1-240/256; q(4,sx,sy); q(5,sx+0.01,sy); q(6,sx+0.01,sy+0.01); q(7,sx,sy+0.01); any=true; }
      g.attributes.position.needsUpdate=true; g.attributes.uv.needsUpdate=true; mesh.visible=any; },
    dispose(){ g.dispose(); mat.dispose(); tx.dispose(); } };
  return H;
}
