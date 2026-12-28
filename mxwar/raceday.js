/* Motocross War: BOTH CLASSES EVERY RACE DAY (the CEO, 2026-12-28: "I want the full race with the 125s going first and the 250s going second, just like in TV back in the 90s. And the same for after 2005, 250s and 450s.").
   MXWar.Day keeps the SMALLER class's seasons beside the home season: one Season object of their own for each (a "companion": 125 West, 125 East, 125 / Lites / 250 outdoors, 250 beside the 500, 250 SMX), with no people in them.
   The home season G is never touched: nothing is stored in it, its random stream is not used, its results are the same with and without companions. The page (solo game.js, Party TV mxwar.js) asks:
     D = MXWar.Day.create(IDX, load)       load(id) -> Promise(season data); sets MXWar.Day.cur = D (one per page)
     D.attach(G, saved)  -> Promise(true|false)   the companions of this home season (false: none: a smaller-class season, no small class that year); saved = what D.pack() gave (a bad one is made anew); ends with sync()
     D.ready, D.sync() -> Promise   companion rounds that lie before the home season's next round are simulated quietly in slices; the home season over: all that are left
     D.due() -> null | d    the small race that comes BEFORE the home season's next race: d = {k, G, f, label, cls, nick, first, sd}      D.prep(d) -> Promise  (heats and last chance, quietly; idempotent)
     D.open(d) -> Gc        the page is going to show it (D.now = {k,f}); it goes on with Season.startRace(Gc) as for any race        D.close() -> the home G   (after its results; a showdown round is mirrored)
     D.skip(d) -> Promise   prep + the race at once, quietly                                                  D.program() -> [{small, cls, nick, label, done, next}]     D.table(k, n)     D.champs()
     D.pack() -> {v:1, sid, now, seed, day, l:{w:"<json>", e:"<json>"}}   each companion as a STRING, made anew only when it changed
     MXWar.Day.small(G)  MXWar.Day.home()  MXWar.Day.eve(G) -> {key, first}  MXWar.Day.quiet  MXWar.Day.nick(G) -> {many, cls, in}
   Which small race is due: P = finals of the home round (Main 1, motos 2 or 3, Triple Crown 3), m = finals of the small round. Nothing raced yet and P = 1: all m before the home round, else one; X = the home final p: p + 1 are done before it, all m before the last.
   A home round that was already under way when the companions came has no small race in it (D.day.ok false): what is left of the small round is simulated after it. Never Class.next for a companion (it wraps into other classes). Plain script (ES5), also in node. */
(function(g){
"use strict";
var MX=g.MXWar=g.MXWar||{};
if(MX.Day) return;
var KORD={w:0,e:1,s:2,m:3}, qn=0;
function S(){ return MX.Season; }
function RD(){ return MX.Round; }
function CL(){ return MX.Class; }
function clone(o){ return JSON.parse(JSON.stringify(o)); }
function hash(s){ var h=0x811c9dc5; s=String(s); for(var i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,0x01000193)>>>0; } return h>>>0; }
function setQ(d){ qn=Math.max(0,qn+d); Day.quiet=qn>0; }
function dayMs(s){ var t=Date.parse(String(s||"")+"T12:00:00Z"); return isNaN(t)?null:t; }
function sameDay(a,b){ var x=dayMs(a), y=dayMs(b); return x!=null&&y!=null&&Math.abs(x-y)<=90000000; }   /* one day of tolerance (1985 Binghamton) */
/* the words of a class: "125cc West" -> {many:"125s", cls:"125 West"}; "250SX West" -> "250 West"; "450SX" -> "450"; "250 Class" -> "250" */
function nick(G){
  var cls=String((G&&G.cls)||""), c=cls.replace(/\s*Class$/i,"").replace(/(\d+)\s*(?:cc|SMX|SX|MX)\b/i,"$1").replace(/\s+/g," ").trim(), many="";
  if(/^125/.test(c)) many="125s"; else if(/^Lites/i.test(c)) many="Lites"; else if(/^250/.test(c)) many="250s"; else if(/^450/.test(c)) many="450s"; else if(/^500/.test(c)) many="500s"; else many=c;
  return {many:many,cls:c,in:G&&G.series==="sx"?"tonight":"today"};
}
function finalsOfCal(G,cal){ try{ var F=S().calFormat(G,cal); return {n:Math.max(1,F.finals.races|0),label:F.finals.label||"Main Event",kind:F.finals.kind,tc:!!F.isTC}; }catch(e){ return {n:1,label:"Main Event",kind:"main",tc:false}; } }
function finLabel(f,k,n){ if(f.tc) return "Main "+(k+1); if(n===1&&f.kind!=="moto") return f.label||"Main Event"; return (f.kind==="moto"?"Moto":(f.label||"Main"))+" "+(k+1); }

function create(IDX,load){
  var D={IDX:IDX,load:load,G:null,comps:[],now:null,ready:true,seed:0,day:{key:"",ok:true},syncing:null};
  Day.cur=D;
  function opts(G,one){ var o=clone(G.o||{}); o.fantasy="off"; o.nonTitle=true; o.one=one!=null?one:null; return o; }
  function has(G){ return D.comps.some(function(c){ return c.G===G; }); }
  D.has=has;
  /* the home season's next race: {n, date, raced, P, final} (null: the home season is over) */
  function homeNext(){
    var G=D.G; if(!G||G.over) return null; var cal=G.cal[G.ri]; if(!cal) return null;
    var RG=(G.round&&G.round.ri===G.ri)?G.round:null, raced=0, fin=-1, F;
    try{ F=RG?RG.F:S().calFormat(G,cal); }catch(e){ F={finals:{races:1}}; }
    if(RG){ RG.races.forEach(function(r){ if(r.res) raced++; }); var cur=RG.done?null:RG.races[RG.cur]; if(cur&&cur.st<0) fin=cur.i|0; }
    return {n:cal.n,date:cal.date,raced:raced,P:Math.max(1,F.finals.races|0),final:fin};
  }
  function dayOk(hn){ var key=D.G.sid+"|"+hn.n; if(D.day.key!==key) D.day={key:key,ok:hn.raced===0,mo:1}; return D.day.ok; }   /* (mo, 2026-12-28, the owner: "in real life both classes practise in the morning": a day made from now on has the big class's qualifying before its first race, D.morning; a day saved before goes on as it was) */
  D.morning=function(d){ return !!(d&&d.first&&D.day&&D.day.mo); };
  /* (2026-12-28, the owner: in 1998 one man rode the 125 Main and a 250 heat on the same night: "a small-class rider of that region is not in the big class on that night", in a season made
     from now on (season.js G.dx), unless the real entry lists of that night (rounds[].entry of the season files) show him in both. season.js startRound asks for a season of this day (ri: its
     round): the big class leaves out the small class's riders of that night (its field once that is made or ridden, else that night's real list); the small class fills its field without the big
     class's riders of that night (its real list, and its field once that is made). The same name is the same man in both files (the packer matched them by the archive's rider page). */
  function nmOf(Gx,id){ var r=Gx.riders[id]; return r&&r.kind!=="human"?r.name:""; }
  function namesOf(Gx,L,o){ (L||[]).forEach(function(id){ var n=nmOf(Gx,id); if(n) o[n]=1; }); return o; }
  function fieldOf(Gx,j){ if(Gx.ri===j&&Gx.round) return Gx.round.entry; var L=null; Gx.results.forEach(function(r){ if(r.ri===j){ L=[]; (r.races||[]).forEach(function(x){ (x.res||[]).forEach(function(id){ L.push(id); }); }); } }); return L; }
  D.busy=function(Gx,ri){
    var H=D.G, cal=Gx&&Gx.cal[ri], out={}, keep={}, bz={}, any=false, i, id, n;
    if(!H||!H.dx||!cal||!Gx.dx) return null;
    if(Gx===H){ D.comps.forEach(function(c){ for(var k=0;k<c.G.cal.length;k++) if(c.link[k]===cal.n) namesOf(c.G,fieldOf(c.G,k)||c.G.cal[k].entry,out); }); }
    else { var c=null; D.comps.forEach(function(x){ if(x.G===Gx) c=x; }); n=c?c.link[ri]:null; if(n==null) return null;
      for(i=0;i<H.cal.length;i++) if(H.cal[i].n===n){ namesOf(H,H.cal[i].entry,out); if(H.ri===i&&H.round) namesOf(H,H.round.entry,out); } }
    namesOf(Gx,cal.entry,keep);   /* (his own class's real list of that night: he rides it) */
    for(id in Gx.riders){ n=nmOf(Gx,id); if(n&&out[n]&&!keep[n]){ bz[id]=1; any=true; } }
    return any?bz:null;
  };
  function compOf(d){ for(var i=0;i<D.comps.length;i++) if(D.comps[i].k===d.k) return D.comps[i]; return null; }
  function finalsDone(c){ var RG=c.G.round; if(!RG||c.G.over) return 0; var n=0; RG.races.forEach(function(r){ if(r.res&&r.st<0) n++; }); return n; }
  function finalsOf(c){ var G=c.G, cal=G.cal[G.ri]; return cal?finalsOfCal(G,cal):{n:1,label:"Main Event",kind:"main",tc:false}; }
  /* links: the home round (its number) each companion round belongs to: bn when the companion's base is the home season, else the same date */
  function linkOf(G,Gc,cal){
    var base=CL()?CL().baseId(Gc.sid):null, i;
    if(cal.bn>0&&base===G.sid) return cal.bn;
    for(i=0;i<G.cal.length;i++) if(sameDay(G.cal[i].date,cal.date)) return G.cal[i].n;
    return null;
  }
  /* ---------- attach ---------- */
  D.attach=function(G,saved){
    D.ready=false; var prev=D.comps.slice(), prevHome=D.G;
    D.G=G; D.comps=[]; D.now=null; D.day={key:"",ok:true};
    function fail(){ D.comps=[]; D.now=null; D.ready=true; return false; }
    try{
      if(!G||G.tier||!CL()||!IDX) return Promise.resolve(fail());
      var homeOld=prevHome&&prevHome!==G&&prevHome.over&&prev.length, pre=homeOld?D.syncOld(prevHome,prev):Promise.resolve();
      D.seed=saved&&saved.seed!=null&&saved.sid===G.sid?(saved.seed>>>0):((G.qs!=null?G.qs:G.rs)>>>0);
      var kinds=CL().options(IDX,G.series,G.year).filter(function(o){ return o.k!=="p"; }).sort(function(a,b){ return KORD[a.k]-KORD[b.k]; });
      var hcal=G.cal[G.ri], homeN=hcal?hcal.n:0;
      return pre.then(function(){
        return Promise.all(kinds.map(function(o){ return Promise.resolve(load(o.id)).then(function(Dc){ return {o:o,D:Dc}; },function(){ return null; }); }));
      }).then(function(L){
        L.forEach(function(x){
          if(!x||!x.D) return; var o=x.o, Dc=x.D, Gc=null, one=null, i, r, old=null, sv=saved&&saved.sid===G.sid&&saved.l&&saved.l[o.k];
          try{
            if(G.one){ for(i=0;i<Dc.rounds.length;i++){ r=Dc.rounds[i]; if((r.bn>0&&r.bn===homeN&&CL().baseId(Dc.id)===G.sid)||sameDay(r.date,hcal.date)){ one=r.n; break; } } if(one==null) return; }
            if(sv){ try{ var t=JSON.parse(sv); S().upgrade(t); if(t&&t.sid===o.id&&!S().check(t).length) Gc=t; }catch(e){ Gc=null; } }
            if(!Gc){
              var oc=opts(G,one), seed=(D.seed^hash(o.id))>>>0;
              prev.forEach(function(c){ if(c.k===o.k&&c.G&&c.G.over&&prevHome&&prevHome.over&&!G.one&&(G.year>c.G.year||G.series!==c.G.series)) old=c; });
              if(old){ try{ Gc=S().nextSeason(old.G,Dc,IDX,oc); }catch(e){ Gc=null; } }
              if(!Gc) Gc=S().newSeason(Dc,IDX,oc,[],seed);
            }
            var link=Gc.cal.map(function(cal){ return linkOf(G,Gc,cal); });
            if(!link.some(function(n){ return n!=null; })) return;   /* a class that shares no day with the home season (the 250 beside the 500 from 1986 on): no companion */
            D.comps.push({k:o.k,id:o.id,G:Gc,link:link,sig:null,json:null});
          }catch(e){ /* this class is left out: the day runs without it */ }
        });
        D.comps.sort(function(a,b){ return KORD[a.k]-KORD[b.k]; });
        var hn=homeNext(); if(hn&&hn.raced>0) D.day={key:G.sid+"|"+hn.n,ok:false};   /* under way when the companions came: no small race in it */
        if(saved&&saved.sid===G.sid&&saved.day&&hn&&saved.day.key===G.sid+"|"+hn.n) D.day=saved.day;
        if(saved&&saved.sid===G.sid&&saved.now) D.now=saved.now;
        if(!D.comps.length){ D.now=null; D.ready=true; return false; }
        return D.sync().then(function(){ return true; });
      }).catch(function(){ return fail(); });
    }catch(e){ return Promise.resolve(fail()); }
  };
  /* the old season's companions are played to their end before the new season takes their riders on */
  D.syncOld=function(home,comps){ var save=D.comps, sg=D.G; D.G=home; D.comps=comps; return D.sync().then(function(){ D.comps=save; D.G=sg; },function(){ D.comps=save; D.G=sg; }); };
  /* ---------- background rounds ---------- */
  function lies(c,hn){
    var G=c.G; if(G.over||(D.now&&D.now.k===c.k)) return false; var i=G.ri, cal=G.cal[i], ln=c.link[i];
    if(!hn) return true;
    if(ln!=null) return ln<hn.n;
    return String(cal.date)<String(hn.date);
  }
  /* the East season standing at a showdown with nothing under way takes the West season's result of it; the result is looked up, not remembered (a page saved between the showdown's flag and "Now the 250s" mirrors it at the next look) */
  function mirror(){
    D.comps.forEach(function(e){
      if(e.k!=="e"||e.G.over||e.G.round||e.G.race) return; var ce=e.G.cal[e.G.ri], ln=e.link[e.G.ri]; if(!ce||!ce.sd||ln==null) return;
      D.comps.forEach(function(w){ var j=w.k==="w"?w.link.indexOf(ln):-1, src=null; if(j<0||!w.G.cal[j]||!w.G.cal[j].sd||e.G.ri!==e.link.indexOf(ln)) return; w.G.results.forEach(function(r){ if(r.ri===j) src=r; }); if(src){ try{ S().takeRound(e.G,w.G,src); }catch(x){} } });
    });
  }
  function simRound(c){
    var G=c.G, i=G.ri;
    return new Promise(function(res,rej){ (function loop(){ if(G.over||G.ri!==i){ res(); return; } S().simRaceAsync(G,24).then(function(){ setTimeout(loop,0); },rej); })(); });
  }
  D.sync=function(){
    if(D.syncing) return D.syncing; D.ready=false; setQ(1);
    var p=new Promise(function(res){
      function done(){ D.syncing=null; D.ready=true; setQ(-1); res(); }
      function step(){
        var hn=homeNext(), c=null, i; mirror();
        for(i=0;i<D.comps.length;i++) if(lies(D.comps[i],hn)){ c=D.comps[i]; break; }
        if(!c){ done(); return; }
        simRound(c).then(function(){ mirror(); setTimeout(step,0); },function(){ D.comps=[]; done(); });
      }
      step();
    });
    if(!D.ready) D.syncing=p;   /* (nothing to race: it is done at once and nothing is running; a promise kept here would never be cleared) */
    return p;
  };
  /* ---------- which small race is due ---------- */
  function needFor(hn,m){ if(hn.final>=0) return hn.final>=hn.P-1?m:Math.min(m,hn.final+1); return hn.P===1?m:Math.min(m,1); }
  function suppressed(c,ln){   /* East of a showdown: the West race is the one race */
    if(c.k!=="e") return false; var cal=c.G.cal[c.G.ri]; if(!cal||!cal.sd) return false;
    return D.comps.some(function(w){ return w.k==="w"&&w.link[w.G.ri]===ln&&!w.G.over&&w.G.cal[w.G.ri]&&w.G.cal[w.G.ri].sd; });
  }
  function dOf(c,hn,f,m,fin){
    var n=nick(c.G), cal=c.G.cal[c.G.ri];
    return {k:c.k,G:c.G,f:f,label:finLabel(fin,f,m),cls:n.cls,nick:n.many,first:hn.raced===0&&f===0&&D.comps.every(function(o){ return o===c||o.G.over||o.link[o.G.ri]!==c.link[c.G.ri]||finalsDone(o)===0||true; }),sd:!!(cal&&cal.sd)};
  }
  D.due=function(){
    var hn=homeNext(); if(!hn||D.now) return null; if(!dayOk(hn)) return null; mirror();
    for(var i=0;i<D.comps.length;i++){
      var c=D.comps[i], G=c.G; if(G.over) continue; var ln=c.link[G.ri]; if(ln!==hn.n||suppressed(c,ln)) continue;
      var fin=finalsOf(c), done=finalsDone(c), need=needFor(hn,fin.n);
      if(done<need){ var d=dOf(c,hn,done,fin.n,fin); d.first=hn.raced===0&&D.comps.every(function(o){ return o.G.over||o.link[o.G.ri]!==hn.n||finalsDone(o)===0; }); return d; }
    }
    return null;
  };
  function stagesLeft(G){ var RG=G.round; if(!RG||RG.done||G.race) return false; var r=RD().current(RG); return !!(r&&r.st>=0); }
  D.prep=function(d){
    var c=compOf(d); if(!c) return Promise.resolve();
    if(c.busy) return c.busy;
    setQ(1);
    c.busy=new Promise(function(res,rej){
      var G=c.G; if(!G.round&&!G.over&&!G.race) S().startRound(G);
      (function loop(){ if(!stagesLeft(G)){ res(); return; } S().simRaceAsync(G,24).then(function(){ setTimeout(loop,0); },rej); })();
    }).then(function(){ c.busy=null; setQ(-1); },function(e){ c.busy=null; setQ(-1); throw e; });
    return c.busy;
  };
  D.open=function(d){
    var c=compOf(d); if(!c) return null; var G=c.G, ho=D.G&&D.G.o||{}, k;
    if(!G.round&&!G.race) S().startRound(G);
    while(stagesLeft(G)) S().simRace(G);   /* (a page that did not prep first: the same, at once) */
    for(k in ho) if(k!=="fantasy"&&k!=="one"&&k!=="nonTitle"&&k!=="quali") G.o[k]=clone(ho[k]);   /* what the person changed in the Menu counts in both classes */
    D.now={k:c.k,f:d.f}; return G;
  };
  D.close=function(){ D.now=null; mirror(); return D.G; };
  D.skip=function(d){
    var c=compOf(d); if(!c) return Promise.resolve();
    return D.prep(d).then(function(){
      setQ(1); var G=c.G;
      return S().simRaceAsync(G,24).then(function(){ mirror(); setQ(-1); },function(e){ setQ(-1); throw e; });
    });
  };
  /* ---------- the day's list for the screens ---------- */
  D.program=function(){
    var hn=homeNext(), G=D.G; if(!hn||!G) return [];
    var items=[], hf=finalsOfCal(G,G.cal[G.ri]), hdone=0, RG=(G.round&&G.round.ri===G.ri)?G.round:null, hn2=nick(G);
    if(RG) RG.races.forEach(function(r){ if(r.res&&r.st<0) hdone++; });
    var cs=[];
    D.comps.forEach(function(c){
      var j, ln=null; for(j=0;j<c.link.length;j++) if(c.link[j]===hn.n){ ln=j; break; } if(ln==null||suppressed(c,hn.n)&&false) return;
      if(c.k==="e"){ var cal=c.G.cal[ln]; if(cal&&cal.sd&&D.comps.some(function(w){ return w.k==="w"&&w.link.indexOf(hn.n)>=0&&w.G.cal[w.link.indexOf(hn.n)]&&w.G.cal[w.link.indexOf(hn.n)].sd; })) return; }
      var n=nick(c.G), fin=finalsOfCal(c.G,c.G.cal[ln]), done=ln<c.G.ri?fin.n:(ln===c.G.ri?finalsDone(c):0), sd=!!(c.G.cal[ln]&&c.G.cal[ln].sd);
      cs.push({c:c,n:n,fin:fin,done:done,sd:sd});
    });
    function small(x,k){ items.push({small:true,cls:x.n.cls+(x.sd&&x.c.k==="w"?" and East":""),nick:x.n.many,label:finLabel(x.fin,k,x.fin.n),done:x.done>k,next:false,k:x.c.k}); }
    function big(k){ items.push({small:false,cls:hn2.cls,nick:hn2.many,label:hf.n===1&&hf.kind!=="moto"?hf.label:finLabel(hf,k,hf.n),done:hdone>k,next:false,k:"p"}); }
    if(hf.n===1){ cs.forEach(function(x){ for(var k=0;k<x.fin.n;k++) small(x,k); }); big(0); }
    else { for(var k=0;k<hf.n;k++){ cs.forEach(function(x){ var last=k===hf.n-1, hi=last?x.fin.n:Math.min(x.fin.n,k+1); for(var q=(last?k:k);q<hi&&(last||q===k);q++) if(q<x.fin.n) small(x,q); }); big(k); } }
    for(var u=0;u<items.length;u++) if(!items[u].done){ items[u].next=true; break; }
    return items;
  };
  D.table=function(k,n){ for(var i=0;i<D.comps.length;i++) if(D.comps[i].k===k){ var G=D.comps[i].G; return S().standings(G).slice(0,n||5).map(function(r){ var x={}, q; for(q in r) x[q]=r[q]; x.name=G.riders[r.id]?G.riders[r.id].name:r.id; return x; }); } return []; };
  D.champs=function(){
    var out=[]; D.comps.forEach(function(c){ if(!c.G.over||c.G.one) return; var L=S().standings(c.G); if(L.length) out.push({k:c.k,cls:nick(c.G).cls,name:c.G.riders[L[0].id].name}); }); return out;
  };
  /* ---------- the save ---------- */
  function sigOf(c){ var G=c.G, RG=G.round; return G.ri+"|"+G.results.length+"|"+(RG?RG.cur+"|"+RG.races.length+"|"+(RG.done?1:0):"n")+"|"+(G.race?1:0)+"|"+(G.over?1:0); }
  function json(c){
    var live=(D.now&&D.now.k===c.k)||c.G.race, sig=sigOf(c);
    if(!live&&c.json&&c.sig===sig) return c.json;
    var G=c.G; c.json=JSON.stringify(G,function(k,v){ return (this===G&&k==="jr")?undefined:v; }); c.sig=live?null:sig; return c.json;
  }
  D.pack=function(){
    if(!D.comps.length||!D.G) return null; var l={}; D.comps.forEach(function(c){ l[c.k]=json(c); });
    return {v:1,sid:D.G.sid,now:D.now,seed:D.seed,day:D.day,l:l};
  };
  return D;
}
var Day={create:create,cur:null,quiet:false,nick:nick,
  small:function(G){ var D=Day.cur; return !!(D&&G&&D.has(G)); },
  home:function(){ var D=Day.cur; return D?D.G:null; },
  eve:function(G){
    var D=Day.cur; if(!D||!D.G) return null; var H=D.G, cal=H.cal[Math.min(H.ri,H.cal.length-1)], key=H.sid+"|"+(cal?cal.n:0), first=true;
    var RG=(H.round&&H.round.ri===H.ri)?H.round:null; if(RG) RG.races.forEach(function(r){ if(r.res) first=false; });
    if(first) D.comps.forEach(function(c){ var RC=c.G.round; if(RC&&c.link[c.G.ri]===(cal&&cal.n)) RC.races.forEach(function(r){ if(r.res&&r.st<0) first=false; }); else if(c.link.indexOf(cal&&cal.n)>=0&&c.link.indexOf(cal&&cal.n)<c.G.ri) first=false; });
    return {key:key,first:first};
  }};
MX.Day=Day;
if(typeof module!=="undefined"&&module.exports) module.exports=Day;
})(typeof window!=="undefined"?window:globalThis);
