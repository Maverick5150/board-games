/* MOTOCROSS WAR - truth.js: the booth's fact checker. The commentator (announce.js) picks a line; this file knows what is on the track at that very second and says no when the words are not true (any more):
   a pass that was made a lap ago, a man "on the charge" who has just lost two places, a rider told as racing who sits beside the track, a podium in a heat. No line is better than a wrong one.
   It also keeps the rhythm: a quiet middle, only the fights that count on the last laps, and a cap on what is told about the past.
   MXWar.Truth.make(X): X = {A, rows(), ord(n), human(s), name(s), laps()}; watch() once a tick, ok(ev, tpl, ctx, out, follow) before a line is taken. Nothing here is random and nothing touches the race. */
(function(g){
"use strict";
var MX=g.MXWar=g.MXWar||{};
var STEP=400, KEEP=160;   /* the order is noted every 0.4 s, for a little over a minute */
/* sentences that say nothing, or say it like a machine */
var BAD=/that's the whole race\.$|^~?\s*(Down to fifth|Counting down from|Starting at the back of the five|From third (up )?to first|\{p5\}, ~?\s*In fifth\. \{p4\})/i;
var FRESH={track_pass:6500,pass_top:6500,big_move:8000,you_up:9000,you_down:9000,transfer_change:8000};
var CRASH={crash_remount:1,crash_out:1,crash_pile:1,multi_crash:1}, OUTOK={talk_crash:1,out_of_cards:1,inj_stop:1,inj_hosp:1,talk_stats:1};
var MISS=/miss(es|ed)\b|one spot short|just outside/i;
var MOVE={track_pass:1,pass_top:1,big_move:1,you_up:1,lead_change:1,last_lap_battle:1};
var ATFLAG={checkered:1,photo_finish:1,home_call:1,crash_remount:1,crash_out:1,crash_pile:1,multi_crash:1};
/* the words of the act itself, and the words that need a pass (not the other man's fall) */
var ACT=/takes|is through|the pass|gets by|gets it done|right to the front|here comes|there goes|goes (by|in front|to the front)|moves to|storms|grabs|wins the lead|straight back|back and forth|takes over|the lead changes|changes hands|swaps|changes again|another change/i;
var PASSW=/\bpass|goes by|gets by|is through|takes it away|left the door|that's how you take/i;
var PAST={season:1,rider:1,memory:1,venue:1,series:1,quali:1,picks:1,place:1,colour:1};
/* (2026-12-27, a listener's review) two claims that cannot both be true a minute apart: one is not said after the other */
var SPEED=/quick laps|turning (quick|fast)|is flying|riding at the limit|found some speed|found (a|his) rhythm|makes it look easy|hasn't put a wheel wrong|no mistakes/i;   /* (a review: "Pauli is turning quick laps", 10 s after his fall) */
var HEADED=/never been headed|led every lap|holeshot to checkered|wire to wire|led from the start/i, FROMHS=/never been headed|holeshot to checkered|wire to wire|led from the start/i, LOSTLEAD=/lost the lead, and (won it back|came back)/i;
var CLASH=[[/can't hear anybody|nobody near|is well back|has space behind|all on his own|on his own out there/i,/can feel somebody|keeps coming|somebody coming|closing in|reeling (him|them) in/i,100000],[/led every lap/i,/had to work for (this|the) lead/i,1e9]];

function make(X){
  var A=X.A;
  function st(){ var r=A.race; if(!r) return null; return r._tr||(r._tr={at:-1e9,n:0,t:[],pl:[],up:{},dn:{},lead:-1,leadAt:0,fell:{},told:{},who:{}}); }
  function watch(){
    var r=A.race; if(!r||!r.gated||r.sim||r.done) return; var s=st(), rows=X.rows(); if(!rows||!rows.length) return;
    if(rows[0].s!==s.lead){ var ol=s.lead>=0?row(rows,s.lead):null; if(s.lead>=0&&!(ol&&ol.pr!=null&&X.laps&&ol.pr>=X.laps()-0.001)) (s.lost=s.lost||{})[s.lead]=A.now; s.from=s.lead; s.lead=rows[0].s; s.leadAt=A.now; }   /* (who has lost the lead this race: "never been headed", "lost the lead, and won it back") */
    var i, x, dn=s.down=s.down||{}, f;
    for(i=0;i<rows.length;i++){ x=rows[i]; f=x.status==="down"||!!x.dnf||x.status==="out"; if(f&&!dn[x.s]) s.fell[x.s]=A.now; dn[x.s]=f; }   /* a fall is noted the moment the rows show it (the crash call comes in that very tick: on the 0.4 s beat it found no fall and was thrown away) */
    if(A.now-s.at<STEP) return;
    s.at=A.now; var last=s.pl.length?s.pl[s.pl.length-1]:null, p=s.pl.length>=KEEP?s.pl.shift():[], a, b; if(s.t.length>=KEEP) s.t.shift();
    for(i=0;i<rows.length;i++){ x=rows[i]; p[x.s]=x.place; if(last&&last[x.s]!=null){ a=last[x.s]; b=x.place; if(b<a) s.up[x.s]=A.now; else if(b>a) s.dn[x.s]=A.now; } }
    s.pl.push(p); s.t.push(A.now);
  }
  /* the place of a rider ms ago (null: not known that far back) */
  function was(seat,ms){ var s=st(); if(!s) return null; var t=A.now-ms; for(var i=s.t.length-1;i>=0;i--) if(s.t[i]<=t) return s.pl[i][seat]; return s.t.length?s.pl[0][seat]:null; }
  function row(rows,seat){ for(var i=0;i<rows.length;i++) if(rows[i].s===seat) return rows[i]; return null; }
  function seat(id){ return (A.rmap||[]).indexOf(id); }
  function out(x){ return !!(x&&(x.dnf||x.status==="out"||x.status==="pits")); }
  function gap(rows,i){ var a=rows[i-1], b=rows[i]; return a&&b?(b.int!=null?b.int:99):99; }
  /* how long ago he went down (ms). The call of a fall comes in the very moment of the fall, before the order has been noted again: a man who lies there now has just gone down */
  function fellAgo(rows,q){ var s=st(), x=row(rows,q), v=A.race&&A.race.viewCrash&&A.race.viewCrash[q], z=s.fell[q]!=null?A.now-s.fell[q]:1e9; if(x&&(x.status==="down"||out(x))&&!(s.down&&s.down[q])) return 0; if(v&&v.at!=null) z=Math.min(z,A.now-v.at); return z; }

  /* (2026-12-28, the audit: "Out front of the bunch" of a man who was second by then) a line for a leader is only said of the man who leads at that second: the first man of a fight, a talk or
     the person's own rider when the line was made of the leader, the leader of the last lap, of a lead fight, of a run away, and every {p1} {last1} {leaderLast}. Asked when the line is
     picked and once more just before its sound begins (the camera and the clips can keep it waiting a few seconds) */
  var LEADK={p1:1,last1:1,leaderLast:1}, LEADORD={lead_battle:1,last_lap_lead:1}, LEADTXT=/\b(?:is leading a|out front of|is out front|is out in front|is up front)\b/i;   /* ("Yoder is leading a little train" while Shimoda led the race: heard as the leader) */
  function leads(ev,ctx,o){
    var r=A.race; if(!r||!r.gated||r.sim||r.done||r.flagged||(r.lap|0)<1||!ctx) return true;
    var rows=X.rows(); if(!rows||!rows.length) return true;
    var f=ctx.facts||{}, w=[], i, p=o&&o.parts||[];
    if(f.livePlace===1) w.push(f.seats&&f.seats.length?f.seats[0]:f.you!=null?seat(f.you):f.rid!=null?seat(f.rid):f.memV==="pickLead"&&f.named&&f.named.length?seat(f.named[0]):-1);
    if(ev==="talk_battle"&&f.seats&&f.seats.length&&o&&o.c&&LEADTXT.test(String(o.c).split(/[.!?]/)[0])) w.push(f.seats[0]);
    if(LEADORD[ev]&&f.order&&f.order.length) w.push(seat(f.order[0]));
    if(ev==="runaway"&&f.rid!=null) w.push(seat(f.rid));
    for(i=0;i<p.length;i++) if(p[i].rid!=null&&LEADK[p[i].k]) w.push(seat(p[i].rid));
    for(i=0;i<w.length;i++) if(w[i]>=0&&rows[0].s!==w[i]) return false;
    return true;
  }
  function ok(ev,tp,ctx,o,follow){
    var tx=String(tp.text||""), r=A.race, f=ctx.facts||{}, t=ctx.tags||{}, plain=tx.replace(/~\s*/g,"").replace(/\s+/g," ");
    if(BAD.test(plain)) return false;
    if(!leads(ev,ctx,o)) return false;
    if(/won the heat|in the heat\b/i.test(plain)&&f.memKind==="heat"&&f.memKey&&!/\|heat[^|]*$/.test(String(f.memKey))) return false;   /* (a review: "Wilson won the heat earlier" of the last chance race, or of the first of three Mains) */
    { var z=st(), zl=z&&z.last; if(zl&&A.now-zl.at<16000&&zl.role!==tp.role&&MISS.test(plain)&&MISS.test(zl.text)) return false; }   /* ("just misses out" and "missed by one spot" are one fact) */
    /* a podium is spoken of where there is one: never in a heat or the last chance; after a race only when this very race fills it */
    if(r&&!r.sim&&/\bpodium\b|\bthe box\b/i.test(plain)&&/^(result_rundown|home_call|running_order|first_lap_order|talk_top5|talk_battle|track_pass|pass_top|you_up)$/.test(ev)){ if(!r.isFinal) return false; if((ev==="result_rundown"||ev==="home_call")&&(r.motos||1)>1) return false; }
    if(r&&r.gated&&!r.sim&&(HEADED.test(plain)||LOSTLEAD.test(plain))){ var zh=st(), ah=f.seats?f.seats[0]:f.rid!=null?seat(f.rid):-1, lh=!!(zh&&zh.lost&&ah>=0&&zh.lost[ah]); if(zh&&ah>=0&&zh.lead>=0&&(HEADED.test(plain)?lh:!lh)) return false; if(FROMHS.test(plain)&&r.hs!=null&&ah>=0&&r.hs!==ah) return false; }   /* (a review: "Savatgy has led from the start" after Ann's holeshot, "Webb has never been headed" of a pass for the lead) */   /* (2026-12-27, a review: the race's own bookkeeping counts the cards; who was in front is what the picture showed) */
    if(!r||!r.gated||r.sim||r.done||(r.lap|0)<1) return true;
    var rows=X.rows(), s=st(); if(!rows||!rows.length||!s||s.lead<0) return true;
    { var lg=s.log||[], cA, cB, j; for(i=0;i<CLASH.length;i++){ cA=CLASH[i][0].test(plain); cB=CLASH[i][1].test(plain); if(!cA&&!cB) continue; for(j=lg.length-1;j>=0&&A.now-lg[j].at<=CLASH[i][2];j--) if((cA&&CLASH[i][1].test(lg[j].text))||(cB&&CLASH[i][0].test(lg[j].text))) return false; } }
    if(/almost home|nearly home/i.test(plain)&&!closing()&&part()<0.85) return false;   /* ("Ann is almost home" four minutes from the flag) */
    if(rows[0].s!==s.lead) watch();
    if(f.cut>0&&f.you!=null&&(t.in||t.out)){ var yq=seat(f.you), yx=yq>=0?row(rows,yq):null; if(yx&&yx.place>0&&(t.in?yx.place>f.cut:yx.place<=f.cut)) return false; }   /* (a review: "stay inside those transfer spots" 24 s after she slipped out of one) */
    /* the winner is home: only the flag, the men coming home and a fall */
    if(r.flagged&&!ATFLAG[ev]&&!ctx.post&&FRESH[ev]) return false;
    var ids=(o&&o.parts||[]).filter(function(p){ return p.rid!=null; }).map(function(p){ return seat(p.rid); }).filter(function(x){ return x>=0; }), i, x;
    if(!r.flagged&&!CRASH[ev]&&!OUTOK[ev]) for(i=0;i<ids.length;i++){ x=row(rows,ids[i]); if(x&&(out(x)||(x.status==="down"&&ev!=="line_end"))) return false; }   /* he sits beside the track: not one word as if he was racing */
    if(!r.flagged&&!CRASH[ev]&&!OUTOK[ev]&&X.name&&o&&o.c) for(i=rows.length-1;i>=0;i--){ if(!out(rows[i])) continue; x=X.name(rows[i].s); if(x&&x.length>2&&(" "+o.c.replace(/[^A-Za-z\u00c0-\u024f' -]/g," ")+" ").indexOf(" "+x+" ")>=0) return false; }   /* (a line about the place or the season can name him too) */
    /* the place in the line is the place of a man in the line, now */
    if(/\{place\}/.test(tx)&&ctx.slots&&ctx.slots.place&&ids.length&&!r.flagged&&!CRASH[ev]&&!follow){ var hit=false; for(i=0;i<ids.length;i++){ x=row(rows,ids[i]); if(x&&X.ord(x.place)===ctx.slots.place.c) hit=true; } if(!hit) return false; }
    var a=f.seats?f.seats[0]:f.rid!=null?seat(f.rid):-1, me=a>=0?row(rows,a):null, slack=follow?4500:0, lim=FRESH[ev];
    if(/won back what|made (it|that) all back|got (it|that) all back/i.test(plain)&&a>=0&&A.now-(s.fell[a]||-1e9)<45000) return false;
    if(SPEED.test(plain)){ if(a>=0&&A.now-(s.fell[a]||-1e9)<45000) return false; for(i=0;i<ids.length;i++) if(A.now-(s.fell[ids[i]]||-1e9)<45000) return false; }
    if(/fighting for position|is in that pack/i.test(plain)&&ids.length){ x=row(rows,ids[0]); if(x&&x.place===1) return false; }   /* ("Ann is in there, fighting for position": she leads) */
    if(ev==="bubble"&&r.cut>0&&(f.cutRider!=null||f.bubble!=null)){ var cx=f.cutRider!=null?row(rows,seat(f.cutRider)):null, bx=f.bubble!=null?row(rows,seat(f.bubble)):null; if((f.cutRider!=null&&(!cx||cx.place!==r.cut))||(f.bubble!=null&&(!bx||bx.place<=r.cut))) return false; }   /* ("Schlosser has the last ticket in. Lawrence wants it.": Lawrence had passed him 16 s before) */   /* ("has won back what that fall cost", 13 s after it) */
    if(MOVE[ev]&&PASSW.test(plain)&&f.named&&f.named.length>1){ for(i=0;i<f.named.length;i++){ x=seat(f.named[i]); if(x>=0&&x!==a&&A.now-(s.fell[x]||-1e9)<12000) return false; } }   /* (the man ahead fell: nobody passed him, "Sexton makes the pass!") */
    if(lim&&me){
      if(ev==="you_down"){ if(!(A.now-(s.dn[a]||-1e9)<=lim+slack)||!(me.place>was(a,25000))) return false; }
      else { if(!(A.now-(s.up[a]||-1e9)<=lim+slack)||!(me.place<was(a,lim+slack+1500))) return false; }
      if(ev==="big_move"&&!(was(a,50000)-me.place>=3)) return false;
      if(ev==="transfer_change"&&(!(me.place<=r.cut)||!(was(a,lim+slack+1500)>r.cut))) return false;
      if(/\{otherLast\}/.test(tx)&&f.oid!=null){ x=row(rows,seat(f.oid)); if(!x||x.place<=me.place) return false; }
      if(/podium/i.test(plain)&&!(me.place<=3&&was(a,lim+slack+1500)>3)) return false;
      if(/top five/i.test(plain)&&!(me.place<=5&&was(a,lim+slack+1500)>5)) return false;
    }
    if(ev==="lead_change"&&me){
      if(me.place!==1) return false; var since=A.now-s.leadAt; if(since>30000) return false;
      if(tp.role==="C"&&since>9000&&ACT.test(plain)) return false;
      var o1=f.oid!=null?seat(f.oid):-1; if(/\{otherLast\}/.test(tx)){ x=o1>=0?row(rows,o1):null; if(!x||(/second/i.test(plain)&&x.place!==2)) return false; }
      if(PASSW.test(plain)&&s.from>=0&&fellAgo(rows,s.from)<12000) return false;   /* the leader fell: nobody passed him */
    }
    if(ev==="last_lap_battle"&&me){ if(!(A.now-(s.up[a]||-1e9)<=8000+slack)) return false; if(t.lead?me.place!==1:t.transfer?me.place>r.cut:false) return false; if(/transfer spot|has the spot/i.test(plain)&&!(was(a,14000)>r.cut)) return false; }
    if(CRASH[ev]&&f.crash&&f.crash.length&&!f.crash.some(function(c){ return fellAgo(rows,c.s)<=(follow?14000:9000); })) return false;
    if(ev==="line_end"&&t.made&&f.seats){ x=row(rows,f.seats[1]); if(!me||!x||me.place>x.place) return false; }
    if(ev==="line_end"&&t.fall&&!(fellAgo(rows,a)<=9000)) return false;
    if((ev==="line_go"||ev==="line_look")&&me&&f.seats){ x=row(rows,f.seats[1]); if(!x) return false; if(me.place>x.place&&!(me.place===x.place+1&&(me.int!=null?me.int:9)<=1.2)) return false; }   /* (a move needs somebody within reach) */
    if(ev==="line_end"&&t.made&&A.now-(s.up[a]||-1e9)>6500+slack) return false;
    /* one pass, one call: not "takes the lead!" and four seconds later "that's the lead!" */
    if(tp.role==="C"&&!follow&&me&&(MOVE[ev]||(ev==="line_end"&&t.made))){ x=s.call&&s.call[a]; if(x&&A.now-x.at<14000&&x.pl===me.place&&A.now-(s.up[a]||0)>=A.now-x.at-1500) return false; }
    /* "Nobody here is backing down.": who? Only right after a line that named them */
    if(ev==="talk_battle"&&!follow&&!/\{(a|b|c|aLast|bLast|cLast|you|otherLast)\}/.test(tx)){ x=s.last; if(!x||A.now-x.at>14000||!f.seats||!x.seats||x.seats.indexOf(f.seats[0])<0||x.seats.indexOf(f.seats[1])<0) return false; }
    if(ev==="holeshot"&&r.t1At&&A.now>r.t1At+9000) return false;
    if(ev==="talk_stats"&&/nobody has gone down|clean race/i.test(plain)&&(rows.some(function(q){ return q.status==="down"||out(q); })||Object.keys(s.fell).length)) return false;
    if(ev==="talk_stats"&&t.crash1&&A.now-(s.told.crashAt||-1e9)<90000) return false;   /* (his fall has just been talked about) */
    if(/riders already/i.test(plain)&&part()>0.6) return false;
    if(closing()){   /* the last two laps: the front, the person, the last spot that goes on */
      if(ev==="talk_top5"&&!/\{(last1|last2|last3|p1)\}/.test(tx)) return false;
      if((FRESH[ev]||/^line_/.test(ev))&&me&&me.place>5&&!(f.seats||[a]).some(X.human)&&!(r.cut>0&&Math.abs(me.place-r.cut)<=1)) return false;
    }
    /* what a line says about distance */
    if(/before the others catch up/i.test(plain)&&f.seats){ x=row(rows,f.seats[1]); if(!x||gap(rows,x.place)>3) return false; }
    if(ev==="talk_top5"||ev==="running_order"){
      if(/make the top three nervous|still in the hunt|one mistake up ahead/i.test(plain)&&gap(rows,3)>2.5) return false;
      if(/one of those three|one fast way|can relax yet|sort itself out/i.test(plain)&&(gap(rows,1)>2||gap(rows,2)>2)) return false;
      if(/can win|he can win it/i.test(plain)&&!((rows[4]&&rows[4].gs!=null?rows[4].gs:99)<=8)) return false;
      if(/they're all riding well|who blinks first/i.test(plain)&&gap(rows,1)>2) return false;
    }
    return true;
  }

  /* a line has been said: who it was about, and which pass it called */
  function said(ev,role,ctx,o){
    var r=A.race, s=st(), f=ctx&&ctx.facts||{}, t=ctx&&ctx.tags||{}, a=f.seats?f.seats[0]:f.rid!=null?seat(f.rid):-1, i, x, rows; if(!s) return;
    var seats=(f.seats||[]).slice(); for(i=0;i<(f.named||[]).length;i++){ x=seat(f.named[i]); if(x>=0&&seats.indexOf(x)<0) seats.push(x); }
    var named=(o&&o.parts||[]).some(function(p){ return p.rid!=null||p.pr; }); s.last={at:A.now,ev:ev,role:role,seats:named?seats:(s.last&&s.last.seats)||[],text:o&&o.c||o&&o.text||""};
    (s.log=s.log||[]).push({at:A.now,text:s.last.text}); if(s.log.length>40) s.log.shift();
    if(role==="C"&&a>=0&&(MOVE[ev]||(ev==="line_end"&&t.made))&&r.gated){ rows=X.rows(); x=rows&&row(rows,a); if(x) (s.call=s.call||{})[a]={at:A.now,pl:x.place}; }
  }

  /* ---- the rhythm ---- */
  /* how much of the race is run, 0..1 (by the leader's laps), and whether this is the end of it */
  function part(){ var r=A.race, rows; if(!r||!r.gated||!(r.len>0)) return 0; rows=X.rows(); var pr=rows&&rows[0]&&rows[0].pr!=null?rows[0].pr:Math.max(0,(r.lap|0)-1); return Math.max(0,Math.min(1,pr/((X.laps&&X.laps())||r.len))); }
  function closing(){ var r=A.race; return !!(r&&r.gated&&r.len>2&&(r.lap|0)>=r.len-((r.lapS|0)>=90?0:1)); }   /* (a lap of two minutes outdoors: the last one only, about as long as two in a stadium; four minutes of "only the front" left 17 s silences) */
  /* the breath between two lines of talk: lively at the start, a little wider in the middle, short again toward the flag. k: the length already chosen (ms).
     (2026-12-27, the owner: "The announcers need to talk about what is happening": the old middle (x2.1, and now and then 3 to 7 s more, multiplied too) left up to
     30 s of nothing; the bikes are still heard, never more than about 5.5 s between two lines of talk) */
  function breath(ms,rnd){
    var r=A.race, p=part(), k; if(!r||r.len<3) return ms;
    if(closing()) return Math.round(ms*0.75);
    k=p<0.15?1.05:p<0.3?1.2:p<0.7?1.35:p<0.85?1.2:1;
    ms=Math.round(ms*k);
    if(p>=0.3&&p<0.7&&rnd()<0.15) ms+=1200+rnd()*1600;   /* now and then only the bikes */
    return Math.min(ms,5500);
  }
  /* how loud a topic counts now (0: not now). seats: the riders the line is about */
  function weigh(k,cd){
    var r=A.race, s=st(), rows, i, x, best=99, hum=false; if(!r||!s) return 1;
    if(PAST[k]){
      if(closing()) return 0;   /* the last two laps are the race's own */
      var big=r.isFinal, n=s.told[k]|0, all=s.told.all|0, id=cd&&cd.subj&&cd.subj[0], mn=(r.len|0)*(r.lapS||0)/60, xl=mn>8?Math.floor((mn-8)/2.5):0;   /* (2026-12-27) a long race (a 20 minute moto) has room for more than a heat: one more look back for every 2.5 minutes over 8 */
      if(k==="colour") return n>=(big?5:2)+xl?0:1;
      if(all>=(big?6:2)+xl||n>=(k==="venue"||k==="series"?1:k==="place"?2:big?3:1)+(xl>>1)) return 0;
      if(id!=null&&(s.who[id]|0)>=1) return 0;   /* one look back at a man a race is enough */
      return 1;
    }
    if(!closing()) return k==="crash"&&(s.told.crash|0)>=5?0.2:k==="top5"&&A.now-(s.told.top5At||-1e9)<120000?0.12:k==="points"&&((s.told.points|0)>=4||A.now-(s.told.pointsAt||-1e9)<90000)?0.1:1;   /* (a review: the top three read 12 times in a Main, the points 16 times: the order every 2 minutes at most, the points 4 times a race) */
    if(k==="pack"||k==="stats"||k==="points") return k==="points"&&r.isFinal?0.6:k==="pack"&&A.tk&&A.tk.relax?0.6:0;   /* (2026-12-27: the last resort before a silence (relax): a real fight in the pack rather than 14 s of nothing on the last lap of a moto) */
    if(k==="top5") return 0.25;
    if(k==="recap") return 2;
    if(k==="you") return 1.4;
    if(k==="battle"&&cd&&cd.subj){ rows=X.rows()||[]; for(i=0;i<cd.subj.length;i++){ x=row(rows,cd.subj[i]); if(x) best=Math.min(best,x.place); if(X.human(cd.subj[i])) hum=true; }
      if(best<=3||hum||(r.cut>0&&best===r.cut)) return best===1?2.2:1.4; return 0; }
    if(k==="leader") return A.now-(s.told.leaderAt||-1e9)<15000?0.25:1.5;
    return 1;
  }
  function told(k,cd){ var s=st(); if(!s) return; s.told[k]=(s.told[k]|0)+1; s.told[k+"At"]=A.now; if(PAST[k]&&k!=="colour"){ s.told.all=(s.told.all|0)+1; var id=cd&&cd.subj&&cd.subj[0]; if(id!=null) s.who[id]=(s.who[id]|0)+1; } }
  /* who leads, since when (age in ms, at = the moment), and how much of his lap is done (0..1) */
  function leader(){ watch(); var s=st(), rows=X.rows(), pr=rows&&rows[0]?rows[0].pr:null; return {s:s?s.lead:-1,at:s?s.leadAt:0,age:s&&s.lead>=0?A.now-s.leadAt:0,lap:pr!=null?pr-Math.floor(pr):0}; }
  return {watch:watch,ok:ok,said:said,breath:breath,weigh:weigh,told:told,part:part,closing:closing,leader:leader,was:was,leads:leads};
}
MX.Truth={make:make};
if(typeof module!=="undefined"&&module.exports) module.exports=MX.Truth;
})(typeof window!=="undefined"?window:globalThis);
