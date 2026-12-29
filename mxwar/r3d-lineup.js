/* THE MEN IN THE LINE (the audit of the start, 2026-12-27). VIEW ONLY: the race, its clock and its numbers know nothing of this file.
   Filmed over the whole wait nobody moved: twenty or forty men sat bolt upright the same way, nobody looked at the 30-second board, four in ten balanced on a standing bike with both feet up and the others held a boot 12 cm over the
   dirt. Now every man has a foot on the ground (three in four the left one: the right one is at the brake), the bike leaned a hand's width onto it, his own distance to the gate, and something of his own to do:
     stage 0, the wait: he looks down the straight, at the man beside him, at his front wheel; settles his goggles, shakes an arm out, rests a hand on his thigh, pushes the forks down, rolls the bike to and fro in its place, sits up;
     stage 1, the 30-second board is up: the heads turn to it one after the other (0.15 to 0.9 s), a third of them press the goggles on a last time, the fooling about stops;
     stage 2, the board sideways, or the revs: everybody slides up to the tank, the chest over the bars, the elbows up, the eyes on the gate; on the revs the clutch bites and the front end is held down on the brake;
     after the drop: he goes in his own hundredth, drags the foot behind him and lifts it back on its peg, stays over the bars, and his front wheel gets light; what the bike stood aslant runs out within half a second.
   Everything is seeded by the race and his place (the same race waits the same way), nothing is allocated while it runs.
     const LU = createLineup(n);  LU.reset(seed, year (null: as before), boardLat)   boardLat: how far to the right the 30-second board stands (m)
     LU.stage(name)               "board", "side", anything else: the wait
     m = LU.gate(i, dt, rv, lat)  a picture at the gate (rv: his revs 0..1, lat: his place across it, + = right); m = LU.away(i, T, D): T seconds after the drop, D metres on; null when he is done with it
   m: w (how much of all this counts 0..1), dab (the foot: - left, + right), ln (the bike's lean, rad), dx (m forward), yw (rad), fk (the push on the forks, m/s2 of braking), hy / hp (where he looks: + left / + down, rad), ty (the
   shoulders' turn), up / low (sat up / over the bars, 0..1), fd / fx / fh / toe (the boot: out from the bike, forward, over the ground, toes down), cl (the clutch in), wl (the front wheel lifted, rad), g (r3d-rider-pose.js gesture). ES module. */
const PI=Math.PI, clamp=(v,a,b)=>v<a?a:v>b?b:v, sst=(a,b,x)=>{ const u=clamp((x-a)/(b-a),0,1); return u*u*(3-2*u); }, bell=(u,a,p,b)=>u<=a||u>=b?0:u<p?sst(a,p,u):1-sst(p,b,u);
/* what a man may do: 0 ahead, 1 toward the first turn, 2 the man beside him, 3 down at his wheel, 4 the goggles, 5 an arm shaken out, 6 a hand on the thigh, 7 the forks, 8 to and fro, 9 sits up and breathes, 10 over his shoulder, 11 a tap for the
   man on his left, 12 the board */
const W0=[24,10,14,12,7,6,10,7,9,5,4,1.5,0], W1=[40,8,5,22,4,0,0,9,6,0,0,0,10], NA=13;
export function createLineup(n){
  const M=[]; let st=0, boardAt=0, sit=0;
  for(let i=0;i<n;i++) M.push({s:1,w:1,sd:-1,dab:-1,ln:0,dx:0,yw:0,fk:0,hy:0,hp:0,ty:0,up:0,low:0,fd:0.34,fx:0.05,fh:0,toe:0.2,cl:1,g:{k:0,e:0,t:0,s:1,rx:0,hon:0},
    /* his own: */ ln0:0.06,gap:0,yw0:0,fx0:0.05,toe0:0.2,wt:new Float64Array(NA),hold:0.4,lag:0.4,dev:0,rt:0,wl:0,wA:0,wT:0,wD:0,gT:0,gA:0,wb:0,
    /* now: */ a:0,t:0,d:1,p:0,q:0,sg:1,st:0,wait:0,nxt:-1,hyT:0,hpT:0,tyT:0,upT:0,lowT:0,go:0});
  const R=m=>{ m.s=(Math.imul(m.s,1664525)+1013904223)|0; return ((m.s>>>8)&0xffff)/65536; };   /* (his own dice) */
  function begin(m,i,a){ m.a=a; m.t=0; m.p=R(m); m.q=R(m); m.sg=R(m)<0.5?-1:1; m.g.k=0; m.g.e=0; m.g.t=0; m.d=1.2+2.2*m.p;
    if(a===1) m.d=1.0+1.4*m.p; else if(a===2) m.d=0.9+1.3*m.p; else if(a===3) m.d=0.9+1.5*m.p;
    else if(a===4){ m.d=1.35+0.8*m.p; m.g.k=8; } else if(a===5){ m.d=1.5+0.9*m.p; m.g.k=3; } else if(a===6){ m.d=2.6+3.4*m.p; m.g.k=7; } else if(a===7) m.d=1.0+0.5*m.p; else if(a===8) m.d=2.0+1.8*m.p; else if(a===9) m.d=1.8+1.6*m.p;
    else if(a===10) m.d=1.1+0.7*m.p; else if(a===11){ m.d=1.7; m.g.k=6; } else if(a===12) m.d=1.0+1.5*m.p; }
  function pick(m,i){ const W=st===0?W0:W1; let s=0; for(let a=0;a<NA;a++) if(a!==m.a||a===0) s+=W[a]*(a?m.wt[a]:1); let x=R(m)*s; for(let a=0;a<NA;a++){ if(a===m.a&&a!==0) continue; x-=W[a]*(a?m.wt[a]:1); if(x<=0) return a; } return 0; }
  const API={men:M,
    reset(seed,year,bl){ let h=2166136261>>>0; const s=String(seed); for(let k=0;k<s.length;k++) h=Math.imul(h^s.charCodeAt(k),16777619)>>>0;
      st=0; boardAt=bl||0; if(year!==null){ const y=year|0; sit=y===0||y>=2004?1:0; }   /* (the device that holds the forks down at the start: from about 2004) */
      for(let i=0;i<n;i++){ const m=M[i]; m.s=(h^Math.imul(i+1,2654435761))|0; R(m); R(m); m.w=1; m.sd=R(m)<0.76?-1:1; m.dab=m.sd; m.ln0=0.050+0.030*R(m); m.gap=-0.10*R(m); m.yw0=(R(m)-0.5)*0.05; m.fd=0.31+0.06*R(m); m.fx0=-0.07+0.20*R(m); m.toe0=0.12+0.24*R(m);
        m.dev=sit&&R(m)<0.92?4.6+1.4*R(m):0; m.hold=0.10+0.75*R(m)*R(m); for(let a=0;a<NA;a++) m.wt[a]=0.35+1.3*R(m); m.go=0; m.st=0; m.wait=0; m.nxt=-1; m.up=m.upT=0.2*R(m); m.low=m.lowT=0; m.hy=m.hp=m.ty=m.hyT=m.hpT=m.tyT=0; m.dx=m.gap; m.fk=m.dev; m.ln=m.sd*m.ln0; m.yw=m.yw0; m.fx=m.fx0; m.fh=0; m.toe=m.toe0; m.cl=0;
        m.wl=0; begin(m,i,pick(m,i)); m.t=m.d*R(m)*0.8; } },   /* (everybody in the middle of something) */
    stage(name){ const s=name==="board"?1:name==="side"?2:name?0:st===2?2:0; if(s===st) return; st=s; for(let i=0;i<n;i++){ const m=M[i]; m.wait=s===1?0.15+0.75*R(m):0.10+0.55*R(m); } },
    get now(){ return st; },
    /* the push on his forks: his own at the gate; the start device holds them down until he brakes for the first turn */
    fork(i,aS){ const m=M[i]; if(!m) return 0; if(m.go&&aS<-2.2) m.dev=m.fk=0; return m.fk; },
    gate(i,dt,rv,lat){ const m=M[i]; if(!m) return null; if(!(dt>0)) return m; const g=m.g; m.go=0; m.w=1;
      if(rv>0.03&&st<2) API.stage("side");
      /* a new stage reaches him after his own moment */
      if(m.st!==st){ m.wait-=dt; if(m.wait<=0){ m.st=st; if(st===1){ m.nxt=R(m)<0.36?4:-1; begin(m,i,12); } else if(st===2){ if(g.k&&m.t<m.d-0.3) m.t=m.d-0.3; m.nxt=-1; } } }
      m.tl=(m.tl||0)+dt; m.t+=dt; if(m.t>=m.d&&m.st<2){ const a=m.nxt>=0?m.nxt:pick(m,i); m.nxt=-1; begin(m,i,a); }
      const t=m.t, d=m.d; let hy=0.10*(m.q-0.5), hp=0, ty=0, up=0.25*m.p, low=m.st===1?0.35:0.05, dx=0, fk=0, e=0;
      if(m.st===2){   /* ready */
        hp=0.17+0.10*m.wt[3]*0.6; hy=0.05*Math.sin(t*0.7+i); up=0; low=1; if(g.k){ e=1-sst(d-0.3,d,t); if(t>=d) g.k=0; }
        fk=1.4*bell(t,0.2,0.5,1.1)*(m.q<0.5?1:0); }
      else switch(m.a){
        case 1: hy=m.sg*(0.22+0.2*m.q); hp=-0.05; break;
        case 2: hy=m.sg*(0.78+0.22*m.q); ty=m.sg*0.14; hp=0.05+0.10*(m.q<0.4?Math.sin(clamp(t-0.5,0,0.7)/0.7*2*PI*1.5):0); break;   /* (now and then he nods) */
        case 3: hp=0.42+0.16*m.q; hy=0.12*(m.q-0.5); low+=0.15; break;
        case 4: e=bell(t,0,0.34,d)>0?Math.min(sst(0,0.36,t),1-sst(d-0.36,d,t)):0; hp=0.10; up=0.4; break;
        case 5: e=Math.min(sst(0,0.3,t),1-sst(d-0.35,d,t)); up=0.7; hp=0.08; break;
        case 6: e=Math.min(sst(0,0.5,t),1-sst(d-0.45,d,t)); up=1; hy=m.sg*0.55*Math.sin(clamp(t/d,0,1)*PI*(1+m.q)); break;
        case 7: fk=5.2*(bell(t,0.05,0.24,0.46)+0.85*bell(t,0.50,0.68,0.94)); low+=0.5*bell(t,0,0.3,0.95); hp=0.20; break;
        case 8: dx=-(0.05+0.05*m.q)*(0.5-0.5*Math.cos(clamp(t/d,0,1)*2*PI*(m.p<0.5?1:2))); hp=0.12; break;
        case 9: up=1; hp=-0.10+0.14*bell(t,d*0.45,d*0.6,d); break;
        case 10: e=Math.min(sst(0,0.35,t),1-sst(d-0.35,d,t)); hy=m.sg*1.02*e; ty=m.sg*0.32*e; up=0.6; break;
        case 11: e=Math.min(sst(0,0.4,t),1-sst(d-0.4,d,t)); up=0.6; break;
        case 12: { const w=Math.atan2(boardAt-lat,2.2); hy=clamp(-w,-1.20,1.20); ty=clamp(-w*0.30,-0.36,0.36); up=0.45; hp=-0.03; break; }
        default: }
      /* the revs: the clutch bites, the front is held on the brake: the bike leans on its forks and creeps a few centimetres */
      if(rv>0){ fk+=1.9*rv; dx+=0.030*rv*(0.4+0.6*m.q); }
      const k=Math.min(1,dt*3.2), kq=Math.min(1,dt*9); m.up+=(up-m.up)*k; m.low+=(low-m.low)*k; m.hy=hy; m.hp=hp; m.ty+=(ty-m.ty)*Math.min(1,dt*5); m.dx+=(m.gap+dx-m.dx)*kq; m.fk=fk+m.dev; m.cl+=((m.st===2?1:0)-m.cl)*Math.min(1,dt*6);
      m.ln=m.sd*(m.ln0+0.008*Math.sin(m.tl*0.9+i)*(1-m.low));   /* (his own clock: t starts again with every little thing he does, and the bike jumped up to 2 cm to the side each time) */
      m.yw=m.yw0*(1-0.5*m.low); m.dab=m.sd; m.fx=m.fx0-(m.dx-m.gap); m.fh=0; m.toe=m.toe0; if(!g.k||m.a===10) e=0; g.e=e; g.t=t; g.s=m.sg; g.rx=0;
      return m; },
    /* THE DROP. Everybody goes within a tenth of a second, nobody in the same hundredth (m.rt: how much later than the clock he lets the clutch go, drawn as metres behind his place, made good again in the next seconds); the foot is dragged,
       lifted and goes back to its peg; the chest stays over the bars and the elbows up until the first turn comes near (it was a row of men on kitchen chairs); the front wheel is light: a few centimetres at most of them, one in eight has
       it up a hand's width or two for a moment and shuts the gas, and once more a little when second gear bites.
       (the gate team, 2026-12-27, the owner: "as soon as that gate drops the riders go quick! There should be no delay ... everybody moves within 0.1 s ... front wheels light": the clutch came up to 0.10 s late, so the last bike
       moved 0.2 s after the drop: now at most 0.02 s (the race clock has every bike rolling 3.7 cm at 0.10 s; 0.04 s drawn behind it left the median bike 1.3 cm out at 0.10 s); one in four had the wheel up to the knee, 15 degrees with the squat: now light (one in eight a hand high, the bike 11 degrees at most with the squat); the weave of the first seconds is the rear tyre's, r3d-start-go.js) */
    away(i,T,D){ const m=M[i]; if(!m||m.go>1||T>5.2||T<0) return null; if(!m.go){ m.go=1; m.g.e=0; m.g.k=0; m.l1=m.ln; m.x1=m.dx; m.y1=m.yw; m.f1=m.fx; const q=R(m), w=R(m); m.rt=0.02*Math.pow(R(m),1.3); m.wA=q<0.12?0.040+0.030*w:0.008+0.026*w; m.wT=0.42+0.30*R(m); m.wD=0.40+0.35*R(m); m.gT=1.55+0.75*R(m); m.gA=R(m)<0.4?0.015+0.025*R(m):0.008; m.wb=R(m)*6.3; }
      const u=Math.max(0,D), f=1-sst(0,0.55,T), hold=1-sst(2.6,5.0,T), t=T-m.rt; m.w=hold; m.ln=m.l1*(1-sst(0.05,0.60,T))+0.022*Math.sin(T*7.3+m.wb)*sst(0.2,0.6,T)*(1-sst(1.2,2.6,T)); m.yw=m.y1*f; m.fk=m.dev; m.hy=0; m.hp=0.10*f; m.ty=0; m.up=0; m.low=1; m.cl=0;
      m.dx=m.x1*(1-sst(0,1.6,u))-(t<=0?u:Math.min(0.55,u*(1-(1-m.rt/T)*(1-m.rt/T))))*(1-sst(0.9,2.9,T));
      m.wl=m.wA*bell(t,m.wT,m.wT+m.wD*0.45,m.wT+m.wD*1.35)+m.gA*bell(t,m.gT,m.gT+0.16,m.gT+0.50);
      const drag=Math.min(u,0.62), up=sst(m.hold*0.55,m.hold+0.12,T); m.fx=m.f1-drag; m.fh=0.12*sst(0.15,0.70,u); m.dab=up<1?m.sd*(1-up):0; m.toe=m.toe0+0.35*sst(0.1,0.6,u); if(T>5) m.go=2;
      return m; }
  };
  return API; }
