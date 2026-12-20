/* Monopoly house rules that are pure logic (no DOM): shared by the Party Mode TV host (firestick/index.html), the solo page
   (monopoly/index.html loads this same file) and the tests. ONE implementation: the trade limit and cooldown, the fair-trade check with
   its collusion trend, the Fast-game deal and the old Party house rules. Loaded before the host script; also usable from node
   (module.exports). Board data: BOARD[i] = {t:"prop"|"rr"|"util", price, house, g}. Player ids are whatever the page uses (colours in
   Party, numbers on the solo page). Every money limit below is in classic dollars; pass c.scale (edition salary / 200) for other money. */
(function(root){
  "use strict";
  var K={
    SALARY_FLAT_TAX:200, INCOME_TAX_PCT:10,
    /* ---- the trade limit and the cooldown ---- */
    TRADE_MAX_PER_PLAYER:5,        // trades one player may take part in per game: a trade counts for BOTH sides (whoever proposes AND whoever accepts)
    TRADE_COOLDOWN_TURNS:3,        // own complete turns a player must wait after a trade before taking part in another (proposing OR accepting)
    /* ---- the fair-trade check (tiers) ---- */
    JAIL_CARD_VALUE:50,            // what a Get Out of Jail Free card is worth in a deal
    MONO_BONUS_MULT:1.25,          // completing a colour set is worth this x the set's printed prices to the receiver
    RR_PER_OWNED:40, UTIL_PER_OWNED:30,
    // tier a, ALWAYS refused, on its own merits:
    GIFT_NOMINAL:25,               //   a pure gift: one side gives no more than this ...
    GIFT_MIN:50,                   //   ... and the other side gives at least this much value
    EXTREME_GAP:300,               //   an extreme imbalance: the gap is more than this ...
    EXTREME_RATIO:0.40,            //   ... and the poorer side gets less than this share of the richer side's value
    // tier b, ALLOWED THE FIRST TIME and written down as a favour from the donor to the beneficiary:
    ONESIDED_GAP:150,              //   one-sided = a gap above this ...
    ONESIDED_RATIO:0.75,           //   ... with the poorer side under this share of the richer side's value
    // tier c, REFUSED as a trend ("looks like collusion"), only ever for a one-sided trade that repeats a pattern:
    //   (1) the same donor already favoured the same beneficiary once (a second one-sided trade the same way, same two players)
    GANG_DONORS:2,                 //   (2) the beneficiary already got favours from this many OTHER donors: this would be a third (a gang-up)
    CUM_MAX:400,                   //   (3) the net value that moved from the donor to the beneficiary over all their trades would pass this ...
    CUM_PRIOR_MIN:100,             //       ... and at least this much had moved before (a real pattern, not one big deal)
    FEED_DIFF:200,                 //   (4) feeding: a gap of at least this to a player who trails the leader (net worth under FEED_BEHIND x the leader's)
    FEED_BEHIND:0.9,               //       and that beneficiary already received a favour earlier (the first feeding favour passes)
    MAX_HIST:80                    // the favour history keeps this many records (it is saved with the game)
  };
  function groupOf(BOARD,g){ var a=[]; for(var i=0;i<BOARD.length;i++) if(BOARD[i]&&BOARD[i].t==="prop"&&BOARD[i].g===g) a.push(i); return a; }
  function m(n){ return "$"+Math.round(n); }
  function isDeed(s){ return !!s&&(s.t==="prop"||s.t==="rr"||s.t==="util")&&(s.price||0)>0; }

  /* what one deed is worth to the player who would receive it (incoming = the deeds that player receives in this same deal) */
  function deedValue(c,i,recv,incoming){
    var B=c.BOARD, s=B[i], v=c.mort&&c.mort[i]?Math.floor((s.price||0)/2):(s.price||0), owned=function(x){ return x===i||c.owner[x]===recv||incoming.indexOf(x)>=0; };
    if(s.t==="prop"){
      v+=(c.houses&&c.houses[i]||0)*s.house;
      var grp=groupOf(B,s.g), mine=grp.filter(owned).length;
      if(mine===grp.length){ var sum=0; grp.forEach(function(x){ sum+=B[x].price; }); v+=Math.round(sum*K.MONO_BONUS_MULT); }
      else if(mine>1) v+=Math.round(s.price*0.15*(mine-1));
    } else if(s.t==="rr"){ var n=0; for(var x=0;x<B.length;x++) if(B[x]&&B[x].t==="rr"&&x!==i&&owned(x)) n++; v+=n*K.RR_PER_OWNED; }
    else if(s.t==="util"){ var u=0; for(var y=0;y<B.length;y++) if(B[y]&&B[y].t==="util"&&y!==i&&owned(y)) u++; v+=u*K.UTIL_PER_OWNED; }
    return v;
  }
  function ordinal(n){ return ["","first","second","third","fourth","fifth","sixth","seventh","eighth","ninth","tenth"][n]||(n+"th"); }
  function list(a){ return a.length<2?a.join(""):a.slice(0,-1).join(", ")+" and "+a[a.length-1]; }

  /* c: {BOARD, owner[], houses[], mort[], worth:{id:netWorth}, names:{id:name}, a, b, give[] (a -> b), get[] (b -> a), cg, cr, jg, jr,
          hist (the favour history, see recordTrade), scale (money scale, default 1), fmt (money formatter, default "$N")}
     a proposed; b answers. Returns {ok, reason, tier, aGets, bGets, donor, ben, gap}.
     tier: "fair" (balanced, or only mildly uneven) | "favour" (one-sided, allowed this once) | "gift" | "extreme" | "trend" (refused). */
  function evaluateTrade(c){
    var aGets=0, bGets=0, S=c.scale>0?c.scale:1, fm=c.fmt||m;
    (c.get||[]).forEach(function(x){ aGets+=deedValue(c,x,c.a,c.get); });
    (c.give||[]).forEach(function(x){ bGets+=deedValue(c,x,c.b,c.give); });
    aGets+=(c.cr|0)+(c.jr?K.JAIL_CARD_VALUE*S:0); bGets+=(c.cg|0)+(c.jg?K.JAIL_CARD_VALUE*S:0);
    var na=(c.names&&c.names[c.a])||"A", nb=(c.names&&c.names[c.b])||"B";
    var lo=Math.min(aGets,bGets), hi=Math.max(aGets,bGets), ben=aGets>=bGets?c.a:c.b, don=ben===c.a?c.b:c.a, nben=ben===c.a?na:nb, ndon=ben===c.a?nb:na, gap=hi-lo;
    var res=function(ok,tier,why){ return {ok:ok,tier:tier,reason:ok?"":(tier==="trend"?why:"Not a fair trade: "+why),aGets:aGets,bGets:bGets,donor:don,ben:ben,gap:gap}; };
    // tier a: refused on its own
    if(lo<=K.GIFT_NOMINAL*S&&hi>=K.GIFT_MIN*S) return res(false,"gift",ndon+" would be giving "+nben+" a gift ("+fm(hi)+" of value for next to nothing).");
    if(gap>K.EXTREME_GAP*S&&lo/hi<K.EXTREME_RATIO) return res(false,"extreme",nben+" would get about "+fm(hi)+" of value but give only about "+fm(lo)+".");
    // balanced or only mildly uneven: always fine, never counted, whatever the history
    if(!(gap>K.ONESIDED_GAP*S&&lo/hi<K.ONESIDED_RATIO)) return {ok:true,reason:"",tier:"fair",aGets:aGets,bGets:bGets,donor:don,ben:ben,gap:gap};
    // one-sided: tier b the first time, tier c when it repeats a pattern
    var H=c.hist||[], i, h, same=0, donors=[], prior=0, got=0, nn=function(id){ return (c.names&&c.names[id])||String(id); };
    for(i=0;i<H.length;i++){ h=H[i];
      if(h.f&&h.d===don&&h.b===ben) same++;
      if(h.f&&h.b===ben){ got++; if(h.d!==don&&donors.indexOf(h.d)<0) donors.push(h.d); }
      if(h.d===don&&h.b===ben) prior+=h.v; else if(h.d===ben&&h.b===don) prior-=h.v;
    }
    if(same>=1) return res(false,"trend","This is the "+ordinal(same+1)+" one-sided trade from "+ndon+" to "+nben+" in this game: refused as collusion.");
    if(donors.length>=K.GANG_DONORS) return res(false,"trend",nben+" has already received one-sided trades from "+list(donors.map(nn))+"; a third is refused as collusion against the rest of the table.");
    if(prior>=K.CUM_PRIOR_MIN*S&&prior+gap>K.CUM_MAX*S) return res(false,"trend","About "+fm(prior)+" has already moved from "+ndon+" to "+nben+" in their trades; with this deal it would pass "+fm(K.CUM_MAX*S)+": refused as collusion.");
    if(gap>=K.FEED_DIFF*S&&c.worth&&got>=1){
      var lead=0, id, third=false; for(id in c.worth) if(c.worth[id]>lead) lead=c.worth[id];
      for(id in c.worth) if(String(id)!==String(ben)&&c.worth[id]>c.worth[ben]) third=true;
      if(third&&c.worth[ben]<lead*K.FEED_BEHIND) return res(false,"trend","This feeds "+nben+" (who trails the leader) at "+ndon+"'s expense, and "+nben+" has already received a one-sided trade: refused as collusion.");
    }
    return {ok:true,reason:"",tier:"favour",aGets:aGets,bGets:bGets,donor:don,ben:ben,gap:gap};
  }

  /* ---------------- the trade state (saved with the game): who traded how often, when, and the favour history ----------------
     {n:{id:trades taken part in}, last:{id:own turns at the last trade}, own:{id:own complete turns so far}, hist:[{d,b,v,f,t}]}
     hist: one record per completed trade with any imbalance: d = donor (gave more), b = beneficiary, v = the gap, f = 1 when it was a
     one-sided favour, t = the game turn. */
  function newTradeState(){ return {n:{},last:{},own:{},hist:[]}; }
  function fixTradeState(ts){ ts=ts&&typeof ts==="object"?ts:{}; ts.n=ts.n||{}; ts.last=ts.last||{}; ts.own=ts.own||{}; ts.hist=Array.isArray(ts.hist)?ts.hist:[]; return ts; }
  function ownTurnDone(ts,id){ ts.own[id]=(ts.own[id]|0)+1; }
  /* a completed trade between a and b; v = the evaluateTrade result for it. Both sides count. */
  function recordTrade(ts,a,b,v,turn){
    [a,b].forEach(function(id){ ts.n[id]=(ts.n[id]|0)+1; ts.last[id]=ts.own[id]|0; });
    if(v&&v.gap>0) ts.hist.push({d:v.donor,b:v.ben,v:Math.round(v.gap),f:v.tier==="favour"?1:0,t:turn|0});
    while(ts.hist.length>K.MAX_HIST) ts.hist.shift();
  }

  /* the trading gate for one player. st: {allOwned (false = still locked by "locked until all owned"; pass true when that rule is off or the
     game is a Fast game), count (trades this player took part in), ownTurns (own complete turns so far), lastAt (ownTurns when they last
     traded, or null), limit/wait (false = that rule is off, default on), max/cool (override the numbers), name (null = "you")}
     returns {ok, reason, left (trades left), wait (own turns still to wait), label (short text for the trade UI)} */
  function tradeGate(st){
    var max=st.max>0?st.max:K.TRADE_MAX_PER_PLAYER, cool=st.cool!=null?st.cool:K.TRADE_COOLDOWN_TURNS, useL=st.limit!==false, useW=st.wait!==false, you=!st.name, nm=st.name;
    var left=useL?Math.max(0,max-(st.count|0)):99, wait=0;
    if(useW&&st.lastAt!=null) wait=Math.max(0,cool-((st.ownTurns|0)-st.lastAt));
    var parts=[]; if(useL) parts.push(left+" of "+max+" trades left"); if(useW) parts.push(wait?"wait "+wait+" more of your turns":"no cooldown");
    var label=parts.join(" · ");
    if(st.allOwned===false) return {ok:false,left:left,wait:wait,label:label,reason:"Trading unlocks once every property is owned."};
    if(useL&&left<=0) return {ok:false,left:0,wait:wait,label:label,reason:you?"You have used all "+max+" of your trades.":nm+" has used all "+max+" of their trades."};
    if(wait>0) return {ok:false,left:left,wait:wait,label:label,reason:you?"Cooldown: wait "+wait+" more of your own turn"+(wait>1?"s":"")+" before you trade again.":nm+" must wait "+wait+" more of their own turn"+(wait>1?"s":"")+" before trading again."};
    return {ok:true,left:left,wait:0,label:label,reason:""};
  }
  /* the gate for player id inside trade state ts. o: {lock (the "locked until all owned" rule is on), allOwned, fast (Fast game: the lock is open
     from the start), limit, wait (the two rules, default on), name} */
  function gateFor(ts,id,o){
    o=o||{}; var open=!o.lock||!!o.fast||!!o.allOwned;
    return tradeGate({allOwned:open,count:ts.n[id]|0,ownTurns:ts.own[id]|0,lastAt:ts.last[id]!=null?ts.last[id]:null,limit:o.limit,wait:o.wait,max:o.max,cool:o.cool,name:o.name});
  }
  /* may a and b trade right now? Both sides are checked (a = the proposer: "you"; b is named). */
  function pairGate(ts,a,b,o){
    o=o||{}; var g=gateFor(ts,a,Object.assign({},o,{name:null}));
    if(!g.ok) return {ok:false,who:a,reason:g.reason,label:g.label,left:g.left,wait:g.wait};
    var h=gateFor(ts,b,Object.assign({},o,{name:(o.names&&o.names[b])||"The other player"}));
    if(!h.ok) return {ok:false,who:b,reason:h.reason,label:g.label,left:g.left,wait:g.wait};
    return {ok:true,who:null,reason:"",label:g.label,left:g.left,wait:g.wait};
  }

  /* ---------------- Fast game: deal the title deeds out equally ----------------
     ids: the players in seating order; rnd(n) -> a whole number in [0,n) (any random source; use seededRnd for a reproducible deal).
     Every deed on the board (a square with a price: streets, railroads, utilities) is shuffled and dealt one at a time round-robin, so each
     player gets floor(deeds / players) deeds; the rest are NOT dealt and stay unowned. No cash changes hands. */
  function deedList(BOARD){ var a=[]; for(var i=0;i<BOARD.length;i++) if(isDeed(BOARD[i])) a.push(i); return a; }
  function dealDeeds(BOARD,ids,rnd){
    var deck=deedList(BOARD), total=deck.length, n=ids.length, j, t, r=rnd||function(k){ return Math.floor(Math.random()*k); };
    for(var i=deck.length-1;i>0;i--){ j=r(i+1); t=deck[i]; deck[i]=deck[j]; deck[j]=t; }
    var per=n?Math.floor(total/n):0, hands={}, owner={};
    ids.forEach(function(id){ hands[id]=[]; });
    for(var k=0;k<per*n;k++){ hands[ids[k%n]].push(deck[k]); owner[deck[k]]=ids[k%n]; }
    var left=deck.slice(per*n).sort(function(x,y){ return x-y; });
    ids.forEach(function(id){ hands[id].sort(function(x,y){ return x-y; }); });
    return {total:total,per:per,dealt:per*n,hands:hands,owner:owner,left:left};
  }
  function dealText(d){
    return "Fast game: "+d.dealt+" deeds dealt, "+d.per+" each."+(d.left.length?" "+d.left.length+(d.left.length===1?" deed stays":" deeds stay")+" for sale on the board.":"");
  }
  function seededRnd(seed){ var s=seed>>>0; return function(n){ s=(s+0x6D2B79F5)>>>0; var t=s; t=Math.imul(t^(t>>>15),t|1); t^=t+Math.imul(t^(t>>>7),t|61); return Math.floor((((t^(t>>>14))>>>0)/4294967296)*n); }; }

  /* moving 'steps' squares one at a time: after step s (0-based) the token is on GO. Passing GO = the move continues beyond it.
     Landing exactly on GO (last step) does not count. */
  function passesGoAtStep(s,steps){ return s<steps-1; }
  /* total worth for the 10% Income Tax: cash + printed prices (mortgaged deeds too) + the cost of every building (a hotel = 5 houses) */
  function taxWorth(BOARD,id,cash,owner,houses){ var w=cash; for(var i=0;i<BOARD.length;i++) if(owner[i]===id&&BOARD[i]){ w+=BOARD[i].price||0; if(BOARD[i].t==="prop") w+=(houses[i]||0)*BOARD[i].house; } return w; }
  function incomeTax(worth){ return {flat:K.SALARY_FLAT_TAX,pct:Math.floor(worth*K.INCOME_TAX_PCT/100)}; }

  var API={K:K,deedValue:deedValue,evaluateTrade:evaluateTrade,tradeGate:tradeGate,gateFor:gateFor,pairGate:pairGate,newTradeState:newTradeState,fixTradeState:fixTradeState,ownTurnDone:ownTurnDone,recordTrade:recordTrade,
    deedList:deedList,dealDeeds:dealDeeds,dealText:dealText,seededRnd:seededRnd,passesGoAtStep:passesGoAtStep,taxWorth:taxWorth,incomeTax:incomeTax,groupOf:groupOf};
  root.MonoRules=API; if(typeof module!=="undefined"&&module.exports) module.exports=API;
})(typeof window!=="undefined"?window:globalThis);
