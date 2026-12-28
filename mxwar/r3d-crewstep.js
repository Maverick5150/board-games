/* MOTOCROSS WAR 3D - THE CREW GETS OUT OF THE WAY (N2, 2026-12-28; the CEO: "the riders shouldn't be able to go through other riders": nor through a man with a flag). VIEW ONLY.
   At the start the outer men ride a metre and more outside the markers, where the flag marshals stand. A man sees a bike that comes at him 0.6 s ahead and steps sideways out of its line, to the outer side if there is room, up to 1.5 m from it: never across it, never into the line
   of another bike, never into the lane. No room on either side: he stands still where he is, behind his block.
   createStep({ok(p, x, z): ground he may stand on and a free way to it; inn(x, z): how far inside the lane a place is (m)}) -> {moves(dt, RST) once a picture: where every bike goes, how fast, how it turns; at(p, x, z, o): 0 nobody comes at x, z; 1 he has to go to o.x, o.z; 2 no room;
   clear(x, z, x2, z2): no bike comes along there while he steps from the one place to the other; free(x, z): nobody comes along x, z in the next 1.8 s}. ES module without three.js; nothing is allocated per picture. */
export function createStep(G){
  const K={LOOK:0.6,NEAR:2.7,HIT:1.0,OFF:1.0,SEE:1.4,V:1.2}, FAR=[1.5,1.25,1.05], M=[]; let n=0, wa=0, ww=0;
  /* (from where they are drawn, not from where the bike points: in a turn it slides) */
  function moves(dt,RST){ n=RST.length; for(let i=0;i<n;i++){ const st=RST[i], m=M[i]||(M[i]={x:NaN,z:0,c:1,s:0,v:0,k:0,on:false}); if(!st||st.visible===false||st.crash){ m.x=NaN; m.on=false; continue; }
      const dx=st.x-m.x, dz=st.z-m.z, d=Math.sqrt(dx*dx+dz*dz); m.x=st.x; m.z=st.z; if(!(d<3.5)||!(dt>0)){ m.on=false; continue; } const v=d/dt; if(v<1){ m.on=false; continue; }
      const c=dx/d, s=dz/d, e=Math.min(1,dt*10); if(m.on){ const k=(m.c*s-m.s*c)/d; m.k+=((k<-0.16?-0.16:k>0.16?0.16:k)-m.k)*e; m.v+=(v-m.v)*e; } else { m.k=0; m.v=v; } m.c=c; m.s=s; m.on=true; } }
  /* the place as he sees it who rides there: wa ahead of him, ww to the right of the curve he is on */
  function way(m,x,z){ const dx=x-m.x, dz=z-m.z, a=dx*m.c+dz*m.s, b=-dx*m.s+dz*m.c, k=m.k, q=a*a+b*b, r=1-2*k*b+k*k*q; wa=a; ww=(2*b-k*q)/(1+Math.sqrt(r>0?r:0)); }
  function clear(x,z,x2,z2){ for(let i=0;i<n;i++){ const m=M[i]; if(!m.on||m.v<1.5) continue; way(m,x2,z2); const w2=ww; if(wa>-0.8&&wa<Math.max(3,K.SEE*m.v)&&Math.abs(w2)<K.OFF) return false; way(m,x,z); if(wa>-0.8&&wa<Math.max(3,0.9*m.v)&&ww*w2<0&&Math.abs(ww)>0.35) return false; } return true; }
  function free(x,z){ for(let i=0;i<n;i++){ const m=M[i]; if(!m.on||m.v<1.5) continue; way(m,x,z); if(wa>-1&&wa<Math.max(3,1.8*m.v)&&Math.abs(ww)<1.2) return false; } return true; }
  function at(p,x,z,o){ let h=null, t0=9; for(let i=0;i<n;i++){ const m=M[i]; if(!m.on||m.v<K.V) continue; way(m,x,z); if(wa<-0.6||wa>Math.max(K.NEAR,K.LOOK*m.v)||Math.abs(ww)>K.HIT) continue; const t=wa/m.v; if(t<t0){ t0=t; h=m; } }
    if(!h) return 0; way(h,x,z); const w=ww, f=h.k*wa, c0=Math.cos(f), s0=Math.sin(f), nx=-(h.s*c0+h.c*s0), nz=h.c*c0-h.s*s0, out=G.inn(x+nx,z+nz)<G.inn(x-nx,z-nz)?1:-1;
    for(let e=0;e<2;e++){ const sg=e?-out:out; if(w*sg<-0.35) continue; for(let j=0;j<3;j++){ const l=FAR[j]-w*sg, x2=x+nx*sg*l, z2=z+nz*sg*l; if(l>0.04&&G.ok(p,x2,z2)&&clear(x,z,x2,z2)){ o.x=x2; o.z=z2; return 1; } } }
    return 2; }
  return {K:K,moves:moves,at:at,clear:clear,free:free}; }
