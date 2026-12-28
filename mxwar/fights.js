/* MOTOCROSS WAR - FIST FIGHTS AND SECURITY: the decision and the record (number 11 of the list; brief 97; the CEO, 2026-12-23: "sometimes they could even fist fight and security will have to break them up").
   Pure, no DOM, ES5, never Math.random: the same race gives the same answer on every screen (the TV, a replay, a second TV). Node: module.exports = MXWar.Fights; browser: window.MXWar.Fights (load after rivals.js).
   MADE UP BY THE GAME: a fight only ever comes out of what happened in a race of this game between two riders whose bad blood the game's own book (rivals.js) holds. It says nothing about the real riders whose names the game uses;
   no real quote, no real event, no weapon, nobody hurt beyond a sore hand.
   2026-12-27 (N4, the CEO: "Fights have to be more aggressive than that"): the fight the view draws is an ICE-HOCKEY FIGHT: helmets off, fists that land, a nose, lip or brow that bleeds (no gore, nobody knocked out), a takedown, then security; the men who fight have no running clock
   (fightclock.js). That is all VIEW (r3d-brawl-plan.js, r3d-brawl.js, r3d-brawl-look.js, r3d-brawl-cam.js): WHO fights, WHEN and WHERE stays this file's, and no result, time or place is ever read or changed by it.
   WHEN (brief 97 part 1): only between two RIDERS THE COMPUTER PLAYS (a person's own rider never starts one; the "Get him back" choice of brief 96 would open that door and is not built) who BOTH finished the race on their feet,
     with real bad blood (the book's number m, after tonight's reason) and a fresh reason from this very race: one went down in a battle with the other (the race's own record: rivals.js falls) or both were in the first turn's pile.
     Rare: about 1 to 3 in a season that has bad blood, often none, never two in one round, at most K.cap in a season. Decided from the race alone, seeded (the same on a replay), cached in R.ft (a race saved with it replays the same).
   WHERE: "exit" = after the flag, where they roll home (r3d-fight.js stops them there). (The infield one right after both went down together is race3d.js fgInfield; the pits one is V.fightNow(a,b,{place:"pits"}), called by a show after the race.)
   THE SETTING is brief 96's "Rough stuff" (G.o.rough: "off" | "clean" | "on"): only "on" brings fights; a season without the key is off = nothing changes. Rivalries must be on (rivals.js).
   THE RULING is number 10's (rough.js): record() hands the fight to MXWar.Rough.ruleFight(G, R, rec) when it exists and keeps what it answers in rec.rule; without it the officials "will look at it" and nothing in the results changes.
   API: K level on plan record learn view phone words seen last why sheet */
(function(g){
"use strict";
var MX=g.MXWar=g.MXWar||{};
if(MX.Fights) return;
function req(p){ try{ return typeof require==="function"?require(p):null; }catch(e){ return null; } }
function RV(){ return MX.Rivals||req("./rivals.js"); }
function CF(){ return MX.Craft||req("./racecraft.js"); }
function RG(){ return MX.Rough||req("./rough.js"); }

var K={
  min:0.30,         /* the bad blood (after tonight's reason) from which two men can come to blows */
  p:0.50,           /* the chance at the lowest line, before his temper; tuned over many seasons (n11\progress.md) */
  tf:[0.55,1.55],   /* the starter's temper: a cool head (100) takes 0.55 of it, a hothead (0) 1.55 */
  cap:3,            /* the most in one season */
  again:0.55,       /* a pair that already came to blows this season: a chance of this much of the other */
  victim:0.70,      /* the chance that the one who went down is the one who starts it */
  out:1.25, t1:0.85 /* a fall that put him out of the race counts more; the first turn's pile counts less */
};

function hash(s){ var h=2166136261>>>0; s=String(s||""); for(var i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,16777619)>>>0; } h^=h>>>13; h=Math.imul(h,0x5bd1e995)>>>0; h^=h>>>15; return h>>>0; }
function u01(s){ return hash(s)/4294967296; }
function level(G){ var r=G&&G.o&&G.o.rough; return r==="on"?"on":r==="clean"?"clean":"off"; }
function on(G){ var V=RV(); return level(G)==="on"&&!!V&&V.on(G); }
function book(G){ if(!G.ft||G.ft.v!==1||!G.ft.l) G.ft={v:1,l:[]}; return G.ft; }
function human(G,id){ var R=G.riders[id]; return !!(R&&R.kind==="human"); }
/* both come home on the lead lap within 20 s of the winner and within 8 s of each other (a man rolls home on the track for about 15 s before he leaves: they must be there together; a lapped man is still racing when the results come up) */
function soon(R,s1,s2){ var T1=MX.Time||req("./time.js"), rows=null; try{ rows=T1&&T1.standings?T1.standings(R):null; }catch(e){ rows=null; } if(!rows) return true; var lap=0, t0=1e12, a=null, b=null; rows.forEach(function(r){ if(r.dnf) return; if(r.laps>lap){ lap=r.laps; t0=1e12; } if(r.laps===lap&&r.t<t0) t0=r.t; if(r.s===s1) a=r; if(r.s===s2) b=r; }); return !!(a&&b&&a.laps===lap&&b.laps===lap&&a.t-t0<=20000&&b.t-t0<=20000&&Math.abs(a.t-b.t)<=8000); }
function fin(R,s){ var m=R.tm&&R.tm.r&&R.tm.r[s]; return !!(m&&m.fin&&!m.dnf); }

/* his temper, 0 (a cool head) .. 1 (a hothead): the head of racecraft.js [patience, daring, cool head, skill] from his name */
function temper(G,id){ var C=CF(), R=G.riders[id], b=null; if(C&&C.brain&&R) try{ b=C.brain(R.name); }catch(e){ b=null; } var cool=b?b[2]:50, dare=b?b[1]:50; return Math.max(0,Math.min(1,0.65*(1-cool/100)+0.35*dare/100)); }

/* both riders went down together (the model's own holds, the time a fallen rider waits for his bike: both started within 6 s of each other, or both in the first turn's pile): the infield, right after the fall, not the way out.
   Returns the race clock (ms) of the later fall, or 0. t = the fall of the one who went down in a battle (null for the first turn's pile) */
function both(R,s1,s2,t){ var A=R.tm.r[s1]&&R.tm.r[s1].hold, B=R.tm.r[s2]&&R.tm.r[s2].hold; if(!A||!A.length||!B||!B.length) return 0; var w=R.tm.w1||10000;
  if(t==null){ if(!(A[0][0]<w&&B[0][0]<w)) return 0; return Math.max(A[0][0],B[0][0])||1; }
  var a=null, b=null, i; for(i=0;i<A.length;i++) if(Math.abs(A[i][0]-t)<=6000) a=A[i][0]; for(i=0;i<B.length;i++) if(Math.abs(B[i][0]-t)<=6000) b=B[i][0]; return a!=null&&b!=null?Math.max(a,b)||1:0; }

/* the reasons of tonight: [{ a, b (ids), s, t (seats of who went down, of who did it), kind: "dn" | "t1", out }] */
function reasons(G,R){
  var V=RV(), out=[], seen={}; if(!V||!R||!R.tm||R.tm.v!==4) return out;
  var F=[]; try{ F=V.falls(R)||[]; }catch(e){ F=[]; }
  F.forEach(function(f){ var a=R.r[f.s]&&R.r[f.s].id, b=R.r[f.by]&&R.r[f.by].id; if(a==null||b==null) return; var k=a+"|"+b; if(seen[k]) return; seen[k]=1; out.push({a:a,b:b,sa:f.s,sb:f.by,kind:"dn",out:f.out?1:0,w:f.out?K.out:1,both:both(R,f.s,f.by,f.t)}); });
  var pu=(R.pile||[]).filter(function(s){ var h=R.tm.r[s]&&R.tm.r[s].hold; return h&&h.length&&h[0][0]<(R.tm.w1||10000); });
  for(var i=0;i<pu.length;i++) for(var j=i+1;j<pu.length;j++){ var a2=R.r[pu[i]].id, b2=R.r[pu[j]].id, k2=a2+"|"+b2; if(seen[k2]||seen[b2+"|"+a2]) continue; seen[k2]=1; out.push({a:a2,b:b2,sa:pu[i],sb:pu[j],kind:"t1",out:0,w:K.t1,both:both(R,pu[i],pu[j],null)}); }
  return out;
}

/* the fight of this race, or null: { v, at, a, b (ids), sa, sb (seats), start (id of who starts it), ss (his seat), why:{kind,out,a,b}, m, p, ri, key, first } */
function make(G,R,live){
  var V=RV(), ft=book(G), cands=[], rd=null, k;
  if(ft.l.some(function(x){ return x.ri===G.ri&&x.yr===G.year; })) return null;   /* (never two in one round) */
  if(ft.l.filter(function(x){ return x.yr===G.year; }).length>=K.cap) return null;
  reasons(G,R).forEach(function(c){
    if(live&&!c.both) return;                                                          /* (a race still going: only two men who are out for good can be named already) */
    var A=G.riders[c.a], B=G.riders[c.b]; if(!A||!B||human(G,c.a)||human(G,c.b)) return;   /* (a person's own rider never starts one) */
    if(c.both){ c.at="infield"; }                  /* (both down together for good: the infield, right after the fall) */
    else if(!fin(R,c.sa)||!fin(R,c.sb)||!soon(R,c.sa,c.sb)) return;                                      /* (otherwise both home on their feet: nobody out of the race, nobody hurt) */
    var P=V.pair(G,c.a,c.b), m0=P?P.m:0, bump=c.kind==="dn"?(c.out?V.K.out:V.K.dn):V.K.t1, M0=0; if(c.both) bump=Math.max(bump,0.30); var M=Math.min(1,m0+bump*(1-0.5*m0));
    if(M<K.min) return;
    var mine=ft.l.filter(function(x){ return x.yr===G.year&&(x.a===c.a&&x.b===c.b||x.a===c.b&&x.b===c.a); }).length;
    c.m=M; c.sc=M*c.w*(mine?K.again:1); cands.push(c); });
  if(!cands.length) return null;
  cands.sort(function(x,y){ return y.sc-x.sc||(x.a<y.a?-1:1); });
  var c=cands[0], key=(G.sid||"")+"|"+G.year+"|"+G.ri+"|"+(R.key||R.id||G.rkey||"")+"|"+c.a+"|"+c.b;
  /* who starts it: mostly the one who went down; but whoever has the shorter fuse */
  var vic=c.kind==="dn"?c.a:(temper(G,c.a)>=temper(G,c.b)?c.a:c.b), agg=vic===c.a?c.b:c.a, st=u01(key+"|who")<K.victim?vic:agg;
  var tf=K.tf[1]+(K.tf[0]-K.tf[1])*(1-temper(G,st)), p=Math.min(0.6,K.p*(G.o&&G.o.era==="on"?0.4:1)*(0.3+1.8*(c.m-K.min)/(1-K.min)+0.2)*c.w*tf*(c.sc/(c.m*c.w)));   /* (second look: a season made from now on, the mark era: 3 a season, the cap every season, was not "very rarely"; 0.4 of the chance) */
  if(!(u01(key+"|roll")<p)) return null;
  var ss=st===c.a?c.sa:c.sb;
  return {v:1,at:c.at||"exit",tc:c.both||0,a:c.a,b:c.b,sa:c.sa,sb:c.sb,start:st,ss:ss,why:{kind:c.kind,out:c.out,a:c.a,b:c.b},m:Math.round(c.m*1000)/1000,p:Math.round(p*1000)/1000,ri:G.ri,yr:G.year,key:key,first:!ft.l.length};
}

/* what the view asks when a race is live (and the sim when it ends): the fight of this race or null. The answer is kept in R.ft, so the same race gives the same answer however often it is asked */
function plan(G,R,live){
  if(!G||!R||!on(G)) return null; if(R.ft!==undefined) return R.ft||null;
  if(live===undefined) live=!R.over;   /* (a race still going: only a fight on the infield can be named; it is kept, and the race's end keeps it: the same race gives the same answer) */
  var f=null; try{ f=make(G,R,live); }catch(e){ f=null; } if(live){ if(f) R.ft=f; return f; } R.ft=f||0; return f; }

/* season.js endRace, BEFORE the race is put away and before the book learns of the race (rivals.js race): the fight is written into the season's list and into the race's record (G.last.fight); number 10's officials rule on it */
function record(G,R,rd){
  if(!on(G)||!R) return null; var f=plan(G,R,false); if(!f) return null; var ft=book(G);
  if(ft.l.some(function(x){ return x.key===f.key; })) return f;   /* (already written) */
  var cal=G.cal&&G.cal[Math.min(G.ri,G.cal.length-1)]||{}, rec={key:f.key,ri:G.ri,yr:G.year,rk:rd&&rd.key||"",label:rd&&rd.label||"",city:cal.city||cal.venue||"",a:f.a,b:f.b,start:f.start,why:f.why,at:f.at,m:f.m,rule:null};
  ft.l.push(rec); if(ft.l.length>60) ft.l.splice(0,ft.l.length-60);
  var Rg=RG(); if(Rg&&Rg.ruleFight) try{ rec.rule=Rg.ruleFight(G,R,rec,!!(rd&&rd.st<0))||null; }catch(e){ rec.rule=null; }
  return rec;
}
/* season.js endRace, AFTER the book has learnt the race (rivals.js race): the rivalry book remembers the fight (more bad blood, a reason it keeps for years, the results' sentence) */
function learn(G){
  if(!on(G)) return null; var l=last(G), V=RV(); if(!l||l.ri!==G.ri||l.yr!==G.year||l.learnt) return null; l.learnt=1;
  if(V&&V.fight) try{ V.fight(G,l.a,l.b,l.start); }catch(e){} return l;
}

/* ---------------- the words (the results line, the phones, the shows; the same everywhere) ---------------- */
function nm(G,id){ var V=RV(); return V?V.nameOf(G,id):String(id); }   /* (last names: "Reed and Stewart"; the full name only where two riders share one) */
function last(G){ var l=G&&G.ft&&G.ft.l; return l&&l.length?l[l.length-1]:null; }
/* the fight of the race just run (G.last), a record or null */
function seen(G){ var l=last(G); return l&&G.last&&l.ri===G.last.ri&&l.yr===G.year?l:null; }
function why(G,f){ var w=f.why||{}, a=nm(G,w.a), b=nm(G,w.b); return w.kind==="dn"?a+" had gone down in a battle with "+b+(w.out?" and was out of the race":""):a+" and "+b+" had gone down together in the first turn"; }
/* one plain sentence for the results: who was pulled apart, why, and what the officials say; MADE UP (the first of a season says so) */
function words(G,f,first){ if(!f) return ""; var a=nm(G,f.start), b=nm(G,f.start===f.a?f.b:f.a), t=a+" and "+b+" had to be pulled apart by security after the race. "+why(G,f)+".";
  if(f.rule&&f.rule.text) t+=" "+f.rule.text; else t+=" The officials will look at it.";
  if(first) t+=" Made up by the game from what happens in the race."; return t; }
function phone(G,f,me){ if(!f) return ""; var a=f.a===me?"You":nm(G,f.a), b=f.b===me?"you":nm(G,f.b); return a+" and "+b+" are being pulled apart."; }
/* what the results sheet and the Party TV print and tag: the one sentence and the officials' rulings per rider ([{id, txt}]); null without a fight in the race just run */
function sheet(G){ var f=seen(G); if(!f) return null; var l=f.rule&&f.rule.l?f.rule.l.map(function(q){ return {id:q.id,txt:q.txt}; }):[]; return {text:words(G,f,!(G.ft&&G.ft.l&&G.ft.l.length>1)),l:l,a:f.a,b:f.b,at:f.at}; }
function view(G,R,live){ var f=plan(G,R,live); if(!f) return null; return {a:f.sa,b:f.sb,start:f.ss,ids:[f.a,f.b],names:[nm(G,f.a),nm(G,f.b)],at:f.at,key:f.key,why:f.why,first:f.first,m:f.m}; }

MX.Fights={sheet:sheet,K:K,level:level,on:on,plan:plan,record:record,learn:learn,view:view,phone:phone,words:words,seen:seen,last:last,why:why,temper:temper,reasons:reasons,hash:hash,u01:u01};
if(typeof module!=="undefined"&&module.exports) module.exports=MX.Fights;
})(typeof window!=="undefined"?window:globalThis);
