/* 500 Rummy — Party Mode helpers shared by the TV host (firestick/index.html) and the phone controller (firestick/play.html).
   Needs engine.js, game.js, cards.js first. The TV shows only public information; each phone shows its owner's private hand. */
(function(g){
"use strict";
var R=g.Rummy, GM=R.Game, UI=R.UI;

/* ---------------- state shipped from the TV to a phone ---------------- */
function enc(c){ return [c.id,c.r,c.s]; }
function dec(a){ return {id:a[0],r:a[1],s:a[2],joker:a[1]===0}; }
function snap(G,me,ex){
  var st={ o:G.o,n:G.n,me:me,colors:G.colors,names:G.players.map(function(p){ return p.name; }),hc:G.players.map(function(p){ return p.hand.length; }),
    units:G.units,scores:G.scores,turn:G.turn,phase:G.phase,mustUse:G.mustUse,mustNew:G.mustNew,noDiscard:G.noDiscard,
    canUndo:!!(G.snap&&G.turn===me&&G.phase==="play"),
    hand:me>=0?G.players[me].hand.map(enc):[],discard:G.discard.map(enc),stock:G.stock.length,round:G.round,dealer:G.dealer,
    melds:G.melds.map(function(m){ return {id:m.id,owner:m.owner,kind:m.kind,rank:m.rank,suit:m.suit,lo:m.lo,hi:m.hi,
      cards:m.cards.map(function(e){ return [e.c.id,e.c.r,e.c.s,e.r,e.s,e.by,e.dbl?1:0,e.lay==null?e.by:e.lay]; })}; }),
    hist:(G.history||[]).map(function(h){ return h.rows.map(function(r){ return [r.t,r.s]; }); }),target:G.o.target,
    log:(G.logText||[]).slice(-3),ro:G.roundOver?{reason:G.roundOver.reason,out:G.roundOver.out,rows:G.roundOver.rows,over:G.roundOver.over,winner:G.roundOver.winner,winnerName:G.roundOver.winnerName}:null };
  if(ex) for(var k in ex) st[k]=ex[k];
  return st;
}
function unpack(st){
  var G={o:st.o,n:st.n,turn:st.me,phase:st.phase,mustUse:st.mustUse,mustNew:st.mustNew,noDiscard:st.noDiscard,colors:st.colors,
    players:[],discard:st.discard.map(dec),stock:{length:st.stock},units:st.units,scores:st.scores,melds:[]};
  for(var i=0;i<st.n;i++) G.players.push({id:i,name:st.names[i],hand:[]});
  if(st.me>=0) G.players[st.me].hand=st.hand.map(dec);
  G.melds=st.melds.map(function(m){ return {id:m.id,owner:m.owner,kind:m.kind,rank:m.rank,suit:m.suit,lo:m.lo,hi:m.hi,
    cards:m.cards.map(function(a){ return {c:{id:a[0],r:a[1],s:a[2],joker:a[1]===0},r:a[3],s:a[4],by:a[5],dbl:a[6],lay:a[7]}; })}; });
  return G;
}

/* ---------------- announcements ---------------- */
function lab(cs){ return cs.map(R.cardLabel).join(" "); }
function describe(G,a){
  var p=GM.cur(G), nm=p.name;
  var hand=function(id){ return p.hand.filter(function(c){ return c.id===id; })[0]; };
  if(a.t==="stock") return nm+" draws from the stock";
  if(a.t==="take") return nm+" takes "+lab(G.discard.slice(a.idx))+" from the discard pile";
  var flt=GM.floatOn(G.o)?(" — the last "+(a.t==="meld"?"cards":"card")+", so "+nm+" has no cards until their next turn"):"";   /* goOutFloat: a meld or lay-off that takes the whole hand leaves the player floating */
  if(a.t==="meld"){ var cs=a.ids.map(hand).filter(Boolean), m=R.buildMeld(cs,G.o); return nm+" melds "+lab(m?m.cards.map(function(e){ return e.c; }):cs)+(cs.length>=p.hand.length?flt:""); }
  if(a.t==="layoff"){ var mm=G.melds.filter(function(x){ return x.id===a.meld; })[0], c=hand(a.card); return nm+" lays off "+(c?R.cardLabel(c):"a card")+" on "+(mm&&mm.owner!==p.id?G.players[mm.owner].name+"'s ":"a ")+(mm&&mm.kind==="set"?"set":"run")+(p.hand.length===1?flt:""); }
  if(a.t==="discard"){ var d=hand(a.card); return nm+" discards "+(d?R.cardLabel(d):"a card"); }
  return "";
}

/* ---------------- TV: the public table ---------------- */
var TVCSS=[
".rvtv{width:96vw;display:flex;flex-direction:column;align-items:center}",
".rvscore{display:flex;flex-wrap:wrap;gap:1vh;justify-content:center;margin:.4vh 0 1vh}",
".rvchip{display:flex;align-items:center;gap:1vh;background:#00000060;border:.4vh solid #ffffff25;border-radius:99vh;padding:.7vh 1.8vh;font-size:2.8vh;font-weight:800}",
".rvchip .rd{width:2.4vh;height:2.4vh;border-radius:50%}.rvchip b{color:#ffd84a}.rvchip small{opacity:.8;font-size:2.8vh}",
".rvchip.act{border-color:var(--c);box-shadow:0 0 0 .4vh var(--c),0 0 3vh .5vh var(--c);background:#000000a0}",
"#rtable{width:96vw;height:60vh;background:radial-gradient(120% 100% at 50% 20%,#1b7a4f,#0c4a2f);padding:1.4vh;position:relative;overflow:hidden;display:grid;box-sizing:border-box;gap:.4vh}",
".rvside{display:flex;min-width:0;min-height:0;gap:.8vh}.rvside.t,.rvside.b{flex-direction:row}.rvside.l,.rvside.r{flex-direction:column}",
".rvz{flex:1 1 0;min-width:0;min-height:0;overflow:hidden;display:flex;flex-direction:column;border-radius:1.2vh;background:#0000002a;box-shadow:inset 0 0 0 .3vh #ffffff1c;padding:.2vh .6vh}",
".rvz.act{box-shadow:inset 0 0 0 .4vh var(--c)}",
".rvzn{flex:none;display:flex;align-items:center;gap:.8vh;height:3vh;font-size:2.3vh;font-weight:800;line-height:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:#fff}.rvzn .rd{width:1.9vh;height:1.9vh;border-radius:50%;flex:none}",
".rvmelds{flex:1;min-height:0;display:flex;flex-wrap:wrap;align-content:flex-start;align-items:flex-start;overflow:hidden}",
".rvmelds .empty{color:#bfe3cc;font-size:2.2vh;opacity:.7;padding:.4vh}",
".rvmelds .meld{--cw:var(--mcw);padding:.5vh .9vh .5vh .8vh;margin:.3vh;border-radius:1.2vh}",
".rvmelds .meld .pc{margin-left:calc(var(--mcw)*-.4)}.rvmelds .meld .pc:first-child{margin-left:0}",
".rvmelds .lo-grp{--cw:var(--mcw);padding:.5vh .9vh .4vh .8vh;margin:.3vh;border-radius:1.2vh;max-width:var(--lgw,100%)}",
".rvmelds .lo-grp .pc{margin-left:calc(var(--mcw)*-.4)}.rvmelds .lo-grp .pc:first-child{margin-left:0}",
".rvmelds .lo-txt{margin-top:.3vh;font-size:1.9vh;line-height:1.4}.rvmelds .lopill{font-size:2vh}",
/* a crowded zone (fitZone): "s" puts the footnote beside the cards (one row high), "b" keeps only the chips and the points, "p" only the points */
".rvz[data-gm=s] .lo-grp,.rvz[data-gm=b] .lo-grp,.rvz[data-gm=p] .lo-grp{flex-direction:row;align-items:center}",
".rvz[data-gm=s] .lo-txt,.rvz[data-gm=b] .lo-txt,.rvz[data-gm=p] .lo-txt{margin:0 0 0 .6vh}",
".rvz[data-gm=b] .lo-w{display:none}.rvz[data-gm=b] .lo-cap{margin-right:.3vh}.rvz[data-gm=p] .lo-cap{display:none}",
".rvmid{display:flex;gap:3vh;align-items:center;justify-content:center;min-width:0;min-height:0;overflow:hidden}",
".rvstock{text-align:center;font-size:2.2vh;font-weight:800;color:#d6efdf;flex:none}.rvstock .pc{display:block;margin:0 auto .5vh}",
".rvdisc{flex:1;display:flex;align-items:center;overflow:hidden;padding:1.6vh 1vh .6vh;min-width:0}",
".rvdisc .none{font-size:2.4vh;opacity:.8}",
".rvdisc .pc.pf{transform:translateY(-1.6vh);box-shadow:0 0 0 .5vh #7bf2a3}",
".rvlog{font-size:2.3vh;color:#cfe9da;text-align:center;line-height:1.35;min-height:9vh;margin-top:.6vh}",
".rvsheet{background:#0c3322f2;border:.4vh solid #3d7a58;border-radius:2.4vh;padding:2vh 3vh;font-size:2.6vh;max-width:90vw}",
".rvsheet table{width:100%;border-collapse:collapse;margin:1vh 0}.rvsheet th,.rvsheet td{padding:.8vh 1.2vh;text-align:right;border-bottom:.2vh solid #ffffff22}.rvsheet th:first-child,.rvsheet td:first-child{text-align:left}",
".rvsheet td.pos{color:#8ff0b0}.rvsheet td.neg{color:#ff9a9a}",
".rvsheet .bg-ico{width:1em;height:1em;vertical-align:-.12em;color:#ffd84a}"
].join("\n");
/* ---- seat-based table: every player's melds (and the cards laid off onto them) sit on THAT player's side of the table ----
   sides clockwise from the bottom: [bottom, left, top, right] seat counts per player count (2 face each other, 4 = one per side, 5-8 share sides).
   The seat rules and the fit maths live in cards.js (UI.seatSides / UI.fitZone), shared with the solo page and the phone table */
var SIDE_NAMES=["b","l","t","r"], seatSides=UI.seatSides, fitZone=UI.fitZone;
function tvHTML(G,ctx){
  ctx=ctx||{};
  var chips=rankIdx(G.scores,G.units.length).map(function(ui){
    var u=G.units[ui], act=!G.roundOver&&GM.unitOf(G,G.turn)===ui, col=UI.colorOf(G,u[0]);
    var nm=u.map(function(i){ var q=G.players[i]; return esc(q.name)+' <small>'+q.hand.length+(q.hand.length===1?' card':' cards')+'</small>'; }).join(" &amp; ");
    return '<div class="rvchip'+(act?" act":"")+'" style="--c:'+col+'"><span class="rd" style="background:'+col+'"></span>'+nm+' · <b>'+G.scores[ui]+'</b></div>';
  }).join("");
  var n=G.players.length, ss=seatSides(n), cnt=ss.cnt, SIDE_H=cnt[0]&&cnt[2]?16:20, wide=170;   // a table with no top row gives the bottom row (the cards of the player at the bottom) more height
  var midH=57-(cnt[2]?SIDE_H:0)-(cnt[0]?SIDE_H:0), sideW=cnt[1]||cnt[3]?44:0, tall=cnt[1]>1||cnt[3]>1;   // tall: with two players on a side edge, the side columns take the corners too
  var zones={b:[],l:[],t:[],r:[]};
  G.players.forEach(function(q,i){
    /* the owner's melds (their own cards only), then the groups of cards this player laid off on other players' melds (cards.js layGroups): the same drawing as the solo page and the phone */
    var ms=G.melds.filter(function(m){ return m.owner===i; }), gs=UI.layGroups(G,i,{cls:function(m){ return ctx.flashMeld===m.id?"flash":""; },turn:G.turn});
    var items=ms.map(function(m){ return {n:UI.boxCards(m,G).length}; }).concat(gs.map(function(x){ return {n:x.n,cap:x.cap,pill:x.pill,chips:x.chips}; }));
    var side=ss.side[i], horiz=side==="b"||side==="t", k=cnt[SIDE_NAMES.indexOf(side)]||1;
    var w=horiz?((tall?wide-2*sideW-4:wide-2)/k)-2:sideW-3, h=horiz?SIDE_H-.6:(tall?57:midH)/k-.6, fz=fitZone(items,w,h,11), col=UI.colorOf(G,i);   // meld cards up to 11 vh where the zone has room (they stopped at 7.6)
    var act=!G.roundOver&&G.turn===i;
    zones[side].push('<div class="rvz'+(act?" act":"")+'" data-seat="'+i+'" data-side="'+side+'" data-gm="'+fz.gm+'" style="--c:'+col+';--mcw:'+fz.cw+'vh;--lgw:'+fz.wl+'vh"><div class="rvzn"><span class="rd" style="background:'+col+'"></span>'+esc(q.name)+'</div>'+
      '<div class="rvmelds">'+(items.length?ms.map(function(m){ return UI.meldHTML(m,G,{cls:(ctx.flashMeld===m.id?"flash":"")}); }).join("")+gs.map(function(x){ return x.html; }).join(""):'<span class="empty">no melds</span>')+'</div></div>');
  });
  /* the discard pile: big cards (12 vh, they were 7) while the fan fits with almost half of every card showing; a long pile gets smaller cards, then a tighter fan */
  var nd=G.discard.length, midW=wide-2*sideW-14, room=midW-20, dcw=Math.round(Math.max(7,Math.min(12,(midH-7)/1.42,room/(1+.45*Math.max(nd-1,0))))*10)/10;
  var step=nd>1?Math.max(1.2,Math.min(dcw*.6,(room-dcw)/(nd-1))):0, ml=-(dcw-step), scw=Math.max(7,Math.min(10,dcw));
  var disc=nd?G.discard.map(function(c,i){ return UI.cardHTML(c,{cls:(ctx.pf!=null&&i>=ctx.pf?"pf ":"")+(ctx.flashCard===c.id?"flash":""),style:"margin-left:"+(i?ml:0)+"vh"}); }).join(""):'<span class="none">Discard pile is empty</span>';
  var cols=(cnt[1]||cnt[3]?"44vh":"0")+" minmax(0,1fr) "+(cnt[1]||cnt[3]?"44vh":"0");
  var rows=(cnt[2]?SIDE_H+"vh":"0")+" minmax(0,1fr) "+(cnt[0]?SIDE_H+"vh":"0");
  return '<div class="rvscore">'+chips+'<div class="rvchip" style="background:#00000040">Round '+G.round+(G.o.deals>0?' · <b>'+G.o.deals+'</b> deals':' · first to <b>'+G.o.target+'</b>')+(G.o.handSize>0?' · <b>'+R.handSizeFor(G.o,G.n)+'</b> cards each':'')+'</div></div>'+
    '<div id="rtable" class="rvgrid n'+n+'" style="grid-template-columns:'+cols+';grid-template-rows:'+rows+'">'+
    '<div class="rvside t" style="grid-area:'+(tall?'1/2/2/3':'1/1/2/4')+'">'+zones.t.join("")+'</div>'+
    '<div class="rvside l" style="grid-area:'+(tall?'1/1/4/2':'2/1/3/2')+'">'+zones.l.join("")+'</div>'+
    '<div class="rvmid" style="grid-area:2/2/3/3"><div class="rvstock" style="--cw:'+scw+'vh">'+UI.backHTML({label:G.stock.length?"":"EMPTY"})+G.stock.length+' in stock</div><div class="rvdisc" style="--cw:'+dcw+'vh">'+disc+'</div></div>'+
    '<div class="rvside r" style="grid-area:'+(tall?'1/3/4/4':'2/3/3/4')+'">'+zones.r.join("")+'</div>'+
    '<div class="rvside b" style="grid-area:'+(tall?'3/2/4/3':'3/1/4/4')+'">'+zones.b.join("")+'</div></div>';
}
function roundSheetHTML(G){
  var ro=G.roundOver; if(!ro) return "";
  var why=ro.reason==="out"?esc(G.players[ro.out].name)+" went out":"The stock ran out";
  var rows=rankRows(ro.rows).map(function(r){ return '<tr><td><span class="rd" style="display:inline-block;width:2.2vh;height:2.2vh;border-radius:50%;background:'+UI.colorOf(G,r.players[0])+'"></span> '+esc(r.name)+'</td><td>'+r.melded+'</td><td>'+(r.dead?-r.dead:0)+'</td><td>'+((r.bonus+r.oppHands)||0)+'</td><td class="'+(r.total>=0?"pos":"neg")+'">'+(r.total>0?"+":"")+r.total+'</td><td><b>'+r.score+'</b></td></tr>'; }).join("");
  return '<div class="rvsheet"><div style="font-size:3.6vh;font-weight:900">'+(ro.over?ic("trophy")+" Game over":"Round "+G.round+" complete")+'</div><div style="opacity:.8">'+why+'</div>'+
    '<table><tr><th>Player</th><th>Melds</th><th>Hand</th><th>Bonus</th><th>Round</th><th>Total</th></tr>'+rows+'</table>'+
    (ro.over?'<div style="font-size:3.2vh;text-align:center"><b style="color:#ffd84a">'+esc(ro.winnerName)+'</b> win'+(/ & /.test(ro.winnerName)||ro.winnerName==="You"?"":"s")+' with '+G.scores[ro.winner]+' points!</div>':'<div style="opacity:.75;font-size:2.2vh">'+esc(GM.goalText(G))+'</div>')+'</div>';
}

/* ---------------- phone: private hand + controls ---------------- */
var PCSS=[
".rvp .sheet.bg-scorepad .bg-score th,.rvp .sheet.bg-scorepad .bg-score td{padding-left:.2rem;padding-right:.2rem}.rvp .sheet.bg-scorepad .bg-score th{letter-spacing:0;font-size:.75rem}.rvp .sheet.bg-scorepad .bg-score td{font-size:.8125rem}.rvp .sheet.bg-scorepad{padding-inline:.4rem}",
/* the phone controller in Midnight Luxe: the felt table, tokens, buttons and sheets of ui/theme.css (text >= 12 px, targets >= 44 px, line icons) */
".rvp{width:100%;max-width:560px;margin:0 auto;display:flex;flex-direction:column;align-items:center;gap:.5rem;text-align:center;font-family:var(--font-ui,system-ui,sans-serif)}",
".rvp .head{width:100%;padding:.625rem .875rem;border-radius:var(--r-lg,14px);background:var(--panel-fill,rgba(0,0,0,.35));box-shadow:var(--panel-edge,inset 0 0 0 1px rgba(255,255,255,.2)),inset 0 0 0 2px var(--c,transparent);color:var(--text-1,#f3f7ee);font:var(--fw-ui-strong,800) var(--fs-md,16px)/1.25 var(--font-ui,system-ui)}",
".rvp .head small{display:block;margin-top:.15rem;font:var(--fw-ui,600) var(--fs-sm,13px)/1.35 var(--font-ui,system-ui);color:var(--text-2,#c9e6d5)}",
".rvp .head .bg-ico{width:1.2em;height:1.2em;vertical-align:-.2em;margin-right:.3rem;color:var(--gold-200,#ffd84a)}",
/* the seat table (cards.js tableHTML): one zone per player, you at the bottom, the others clockwise in seat order; the grid comes from the --ga/--gc/--gr variables
   (phone upright here, the sideways phone in play.html), the piles strip is its own grid area */
".rvp .tbl{--tbl-h:clamp(20rem,calc(100vh - 31rem),27rem);display:grid;gap:0;width:100%;height:var(--tbl-h);flex:none;border-radius:var(--r-lg,16px);padding:3px;grid-template-areas:var(--ga-p);grid-template-columns:var(--gc-p);grid-template-rows:var(--gr-p)}",
".rvp .tbl[data-n=\"2\"]{--tbl-h:clamp(15rem,calc(100vh - 37rem),21rem)}",
".rvp .tbl[data-n=\"5\"],.rvp .tbl[data-n=\"6\"],.rvp .tbl[data-n=\"7\"],.rvp .tbl[data-n=\"8\"]{--tbl-h:clamp(22rem,calc(100vh - 28rem),29rem)}",
"@supports (height:100dvh){.rvp .tbl{--tbl-h:clamp(20rem,calc(100dvh - 31rem),27rem)}.rvp .tbl[data-n=\"2\"]{--tbl-h:clamp(15rem,calc(100dvh - 37rem),21rem)}.rvp .tbl[data-n=\"5\"],.rvp .tbl[data-n=\"6\"],.rvp .tbl[data-n=\"7\"],.rvp .tbl[data-n=\"8\"]{--tbl-h:clamp(22rem,calc(100dvh - 28rem),29rem)}}",
".rvp .tz .meld{cursor:default}.rvp .tz .meld.fit{cursor:pointer}",
".rvp .pl{grid-area:p;display:flex;gap:8px;align-items:center;min-width:0;border-top:1px dashed var(--line-2,rgba(255,255,255,.2));margin-top:2px;padding:2px 4px 4px}",
".rvp .stk{--cw:48px;font:var(--fw-ui-strong,700) var(--fs-micro,12px)/1.3 var(--font-ui,system-ui);color:var(--text-1,#d6efdf);flex:none}.rvp .stk .pc{display:block;margin:0 auto 4px}",
".rvp .dp{--cw:48px;display:flex;align-items:flex-end;overflow-x:auto;padding:12px 6px 4px 2px;flex:0 1 auto;min-width:0}.rvp .dp .pc{margin-left:-26px}.rvp .dp .pc:first-child{margin-left:0}",
".rvp .dscbtn[hidden]{display:none}",
".rvp .dp .none{font-size:var(--fs-micro,12px);color:var(--text-2,#c9e6d5)}",
".rvp .hd .none{font-size:var(--fs-sm,14px);color:var(--text-2,#c9e6d5);padding:14px 8px;text-align:center}",
".rvp .acts{display:flex;flex-wrap:wrap;gap:.5rem;justify-content:center;min-height:var(--tap,44px);padding:var(--focus-room,.25rem)}",
".rvp .acts .bg-btn,.rvp .rvsb{min-height:var(--tap,44px)}.rvp .acts .bg-btn{padding-inline:.7rem}",
".rvp .acts .bg-btn .bg-ico{width:1.1em;height:1.1em}",
"@media (orientation:portrait) and (max-width:36em){.rvp .acts .bg-btn .bg-ico{display:none}.rvp .acts{gap:.375rem}}",   /* four short labels fit one row at 390 px without their icons */
".rvp .acts .wait{font:var(--fw-ui,600) var(--fs-sm,13px)/1.3 var(--font-ui,system-ui);color:var(--text-2,#cfe9da)}",
".rvp .hd{--cw:52px;display:flex;flex-wrap:wrap;justify-content:center;padding:16px calc(var(--cw)*.29 + 5px) 6px 4px;gap:8px 0}.rvp .hd .pc{margin-right:calc(var(--cw)*-.29)}",   /* fitPhone sets --cw: the hand as big as two rows allow */
".rvp .lg{font:var(--fw-body,500) var(--fs-micro,12px)/1.45 var(--font-ui,system-ui);color:var(--text-2,#b5d8c3);min-height:2.5rem}",
".rvp .sc{display:flex;flex-wrap:wrap;gap:.35rem;justify-content:center;font:var(--fw-ui,600) var(--fs-micro,12px)/1.2 var(--font-ui,system-ui)}.rvp .sc span.pl2{display:inline-flex;align-items:center;gap:.4rem;min-height:1.75rem;background:var(--ink-2,rgba(0,0,0,.35));border-radius:var(--r-pill,99px);padding:.2rem .7rem;box-shadow:inset 0 0 0 2px var(--cc,transparent);color:var(--text-1,#fff)}.rvp .sc span.pl2.me{box-shadow:inset 0 0 0 2px var(--gold-200,#ffd84a)}.rvp .sc span.pl2 b{color:var(--gold-100,#ffd84a)}",
".rvp .sheet .bg-score td,.rvp .sheet .bg-score th{font-size:var(--fs-sm,13px)}",
".rvp .sheet .bg-score td.pos{color:var(--ok-text,#8ff0b0)}.rvp .sheet .bg-score td.neg{color:var(--danger-text,#ff9a9a)}",
".rvsb-ov{position:fixed;inset:0;z-index:99;display:flex;align-items:flex-start;justify-content:center;overflow:auto;padding:1rem;background:rgba(8,10,21,.94)}",
".rvsb-ov .rvsb-card{width:min(100%,520px);padding:1rem;color:var(--text-1,#f3f7ee);text-align:left}",
".rvsb-ov h2{margin:0 0 .25rem;font:400 var(--fs-xl,24px)/1.15 var(--font-display,Georgia,serif)}",
".rvsb-ov .rvsb-sub{margin:0 0 .5rem;font:var(--fw-ui,600) var(--fs-sm,13px)/1.4 var(--font-ui,system-ui);color:var(--text-2,#c9e6d5)}.rvsb-ov .rvsb-sub b{color:var(--gold-100,#ffd84a)}",
".rvsb-ov .bg-score td.pos{color:var(--ok-text,#8ff0b0)}.rvsb-ov .bg-score td.neg{color:var(--danger-text,#ff9a9a)}",
".rvsb-ov .bg-btn{margin-top:.75rem}"
].join("\n");
var ui={sel:{},pf:null,sort:"suit",busy:false,peek:false,order:[],drawn:{},prev:null,round:-1};
function esc(s){ return String(s==null?"":s).replace(/[&<>]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;"}[c];}); }
/* standing order (presentation only): the leader first (highest total), ties in seat order. Scores, saves and the order of play never change */
function rankIdx(scores,n){ var a=[]; for(var i=0;i<n;i++) a.push(i); return a.sort(function(x,y){ return ((scores[y]||0)-(scores[x]||0))||(x-y); }); }
function rankRows(rows){ return rows.map(function(r,i){ return {r:r,i:i}; }).sort(function(a,b){ return ((b.r.score||0)-(a.r.score||0))||(a.i-b.i); }).map(function(x){ return x.r; }); }
/* a line icon from the shared ui/ set (no emoji as icons); empty on a page without ui/icons.js */
function ic(n){ var B=g.BGUI; return B&&B.icon?B.icon(n):""; }
function selIds(){ return Object.keys(ui.sel).map(Number); }
function phoneRender(root,st,ctx){
  UI.injectCSS(); if(!document.getElementById("rvPCss")){ var s=document.createElement("style"); s.id="rvPCss"; s.textContent=PCSS; document.head.appendChild(s); }
  ui.busy=false; g.Rummy.Party.last=st;
  var G=unpack(st), me=st.me, mine=G.players[me], hand=mine.hand;
  if(st.round!==ui.round){ ui.round=st.round; ui.prev=null; ui.drawn={}; if(ui.sort==="custom"){ ui.sort="suit"; ui.order=[]; } }   // a hand you arranged stays that way for the round; a new deal starts sorted
  if(ui.prev){ var nowIds={}; hand.forEach(function(c){ nowIds[c.id]=1; if(!ui.prev[c.id]) ui.drawn[c.id]=Date.now(); }); ui.prev=nowIds; } else { ui.prev={}; hand.forEach(function(c){ ui.prev[c.id]=1; }); }
  var ids={}; hand.forEach(function(c){ ids[c.id]=1; }); Object.keys(ui.sel).forEach(function(k){ if(!ids[k]) delete ui.sel[k]; });
  var act=!!ctx.active&&!st.ro, draw=act&&st.phase==="draw", play=act&&st.phase==="play";
  if(!draw) ui.pf=null; if(ui.pf!=null&&ui.pf>=G.discard.length) ui.pf=null;
  var col=UI.colorOf(G,me), tcol=UI.colorOf(G,st.turn);
  var sel=hand.filter(function(c){ return ui.sel[c.id]; });
  var one=sel.length===1?sel[0]:null;
  // header
  var headTxt, sub="";
  if(st.ro) headTxt=st.ro.over?ic("trophy")+"Game over":"Round complete";
  else if(!act) { headTxt=esc(st.names[st.turn])+"’s turn"; sub=hand.length?"Waiting — your hand is below":"Waiting — you have no cards. Next turn: draw, then discard to go out"; }
  else if(draw){ headTxt="Your turn — draw"; sub=st.stock?(hand.length?"Tap the stock, or tap a discard to take it":"You have no cards — draw, then discard to go out"):"Stock is empty — take from the pile or tap the stock to end the round";
    if(ui.pf!=null){ var f=GM.takeFeasible(G,ui.pf); sub=f?("Take "+(G.discard.length-ui.pf)+" card"+((G.discard.length-ui.pf)>1?"s":"")+" from the pile?"):"You can't use that card right away — pick another"; } }
  else { headTxt="Your turn"; sub=st.mustUse!=null?("Use the card you took from the pile ("+(st.mustNew?"in a new meld":"meld or lay off")+") then discard"):"Meld, lay off, then discard one card"; }
  var h='<div class="rvp"><div class="head" style="--c:'+tcol+'">'+headTxt+'<small>'+sub+'</small></div>';
  var rk=rankIdx(st.scores,G.units.length);   // the chips list the standing: leader first, ties in seat order
  h+='<div class="sc"><button type="button" id="rvScoreBtn" class="rvsb bg-btn bg-btn--secondary bg-btn--sm">'+ic("trophy")+'<span>Scores</span></button></div>'+
    '<div class="sc">'+rk.map(function(ui2){ var u=G.units[ui2], isMe=u.indexOf(me)>=0; return '<span class="pl2'+(isMe?" me":"")+'" style="--cc:'+UI.colorOf(G,u[0])+'">'+u.map(function(i){ return esc(st.names[i]); }).join(" &amp; ")+' · <b>'+st.scores[ui2]+'</b></span>'; }).join("")+'</div>';
  // table: the seat table (you at the bottom); Meld is in your own zone, Discard beside the discard pile
  var mm=play&&sel.length>=3?R.buildMeld(sel,G.o):null, mpts=mm?R.meldPoints(mm,G.o)*(G.o.doubleFour&&sel.length===4?2:1):0, showD=play&&sel.length===1&&!mm;
  var T=UI.tableHTML(G,{viewer:me,turn:st.turn,cls:function(m){ var fit=play&&one&&GM.mayLayOn(G,m,me)&&R.layOff(m,one,G.o)&&!(st.mustNew&&st.mustUse===one.id); return fit?"fit":""; }});
  var tz=T.html.replace('<span class="tzact" id="tzAct"></span>','<span class="tzact" id="tzAct">'+(mm?'<button type="button" class="bg-btn bg-btn--primary bg-btn--sm" id="rvMeld" data-a="meld" aria-label="Meld the '+sel.length+' selected cards, '+mpts+' points">'+ic("check")+'<span>Meld +'+mpts+'</span></button>':"")+'</span>');
  h+='<div class="tbl bg-surface--felt bg-frame" id="rvt" data-stage-solid data-n="'+G.players.length+'" style="'+UI.tableGridVars(T)+'">'+tz+
    '<div class="pl"><div class="stk" id="rvs">'+UI.backHTML({label:st.stock?"":"EMPTY"})+st.stock+' left</div><div class="dp" id="rvd">'+
    (G.discard.length?G.discard.map(function(c,i){ return UI.cardHTML(c,{cls:(ui.pf!=null&&i>=ui.pf?"pf":""),attrs:'data-i="'+i+'"'}); }).join(""):'<span class="none">Discard pile is empty</span>')+'</div>'+
    '<button type="button" class="bg-btn bg-btn--primary dscbtn" id="rvDsc" data-a="discard" aria-label="Discard the selected card"'+(showD?"":" hidden")+'>Discard</button></div></div>';
  // actions
  var btns="", SORTB=function(){ return '<button type="button" class="bg-btn bg-btn--secondary" data-a="sort">'+ic("swap")+'<span>Sort: '+ui.sort+'</span></button>'; };
  if(st.ro){ btns='<span class="wait">Waiting for the host to continue…</span>'; }
  else if(draw){
    if(ui.pf!=null){ var tf=GM.takeFeasible(G,ui.pf); btns+='<button type="button" class="pri bg-btn bg-btn--primary" data-a="take"'+(tf?"":" disabled")+'>Take '+(G.discard.length-ui.pf)+' from pile</button><button type="button" class="bg-btn bg-btn--secondary" data-a="cancel">Cancel</button>'; }
    else btns+='<button type="button" class="pri bg-btn bg-btn--primary" data-a="stock">Draw from stock</button>';
    btns+=SORTB();
  } else if(play){
    var ts=one?G.melds.filter(function(x){ return GM.mayLayOn(G,x,me)&&R.layOff(x,one,G.o)&&!(st.mustNew&&st.mustUse===one.id); }):[];
    btns+='<button type="button" class="bg-btn bg-btn--secondary" data-a="lay"'+(ts.length?"":" disabled")+'>Lay off</button>'+
      '<button type="button" class="bg-btn bg-btn--secondary" data-a="undo"'+(st.canUndo?"":" disabled")+'>'+ic("reset")+'<span>Undo</span></button><button type="button" class="bg-btn bg-btn--secondary" data-a="hint">'+ic("star")+'<span>Hint</span></button>'+SORTB();
  } else btns=SORTB();
  h+='<div class="acts" id="rva">'+btns+'</div>';
  var shown=st.ro?[]:UI.sortHand(hand,ui.sort,ui.order), mvOn=!st.ro&&!!one;
  h+='<div class="hd" id="rvh">'+(!shown.length&&!st.ro?'<span class="none">You have no cards — draw, then discard to go out</span>':shown.map(function(c){ return UI.cardHTML(c,{cls:ui.sel[c.id]?"sel":"",style:UI.drawnStyle(ui.drawn,c.id)}); }).join(""))+'</div>'+
    '<div class="hmv" id="rvmv"><div class="hmvp" id="rvmvp"'+(mvOn?"":" hidden")+'>'+UI.moveBarHTML()+'</div></div>';
  h+='<div class="lg">'+(st.log||[]).map(esc).join("<br>")+'</div>';
  if(st.ro){
    var rows=rankRows(st.ro.rows).map(function(r){ return '<tr><td>'+esc(r.name)+'</td><td>'+r.melded+'</td><td>'+(r.dead?-r.dead:0)+'</td><td>'+((r.bonus+r.oppHands)||0)+'</td><td class="'+(r.total>=0?"pos":"neg")+'">'+(r.total>0?"+":"")+r.total+'</td><td class="bg-score__total">'+r.score+'</td></tr>'; }).join("");
    h+='<div class="sheet bg-scorepad" style="width:100%"><table class="bg-score"><thead><tr><th scope="col">Player</th><th scope="col">Melds</th><th scope="col">Hand</th><th scope="col">Bonus</th><th scope="col">Round</th><th scope="col">Total</th></tr></thead><tbody>'+rows+'</tbody></table></div>';
  }
  h+='</div>';
  root.innerHTML=h;
  UI.fitZones(root,{max:3.4,min:1.7});
  root.__n=G.players.length; fitPhone(root);
  if(!root.__fitR){ root.__fitR=1; var refit=function(){ if(root.querySelector("#rvh")) fitPhone(root); }; g.addEventListener("resize",refit);
    if(g.ResizeObserver) new ResizeObserver(refit).observe(document.body); }   // the first-player bar comes and goes above the table: fit again when the page's height changes
  if(mvOn){   // the move arrows sit centred under the selected card (dimmed at the ends of the hand)
    var hmv=root.querySelector("#rvmv"), bar=root.querySelector("#rvmvp"), sc=root.querySelector("#rvh .pc.sel"), ix=shown.map(function(c){ return c.id; }).indexOf(one.id), bb=bar.querySelectorAll("button");
    bb[0].setAttribute("aria-disabled",ix<=0?"true":"false"); bb[1].setAttribute("aria-disabled",ix>=shown.length-1?"true":"false");
    if(hmv&&sc&&hmv.getBoundingClientRect){ var hr=hmv.getBoundingClientRect(), nr=sc.getBoundingClientRect(), bw=bar.offsetWidth||112; bar.style.setProperty("--mx",Math.max(0,Math.min(hr.width-bw,nr.left+nr.width/2-hr.left-bw/2))+"px"); }
  }
  var sb=root.querySelector("#rvScoreBtn");
  if(sb) sb.onclick=function(){
    var ov=document.createElement("div"); ov.className="rvsb-ov"; ov.setAttribute("role","dialog"); ov.setAttribute("aria-label","Scoreboard");
    var ord=rankIdx(st.scores,G.units.length);   // the columns follow the standing: leader first
    var th=ord.map(function(ui2){ return '<th scope="col">'+G.units[ui2].map(function(i){ return esc(st.names[i]); }).join(" &amp; ")+'</th>'; }).join("");
    var rowsH=(st.hist||[]).map(function(rw,ri){ return '<tr><td>R'+(ri+1)+'</td>'+ord.map(function(ui2){ var r=rw[ui2]||[0,0]; return '<td class="'+(r[0]>=0?"pos":"neg")+'">'+(r[0]>0?"+":"")+r[0]+'</td>'; }).join("")+'</tr>'; }).join("")||'<tr><td colspan="'+(G.units.length+1)+'" style="text-align:center">No rounds finished yet</td></tr>';
    var tot=ord.map(function(ui2){ return '<td class="bg-score__total">'+st.scores[ui2]+'</td>'; }).join("");
    ov.innerHTML='<div class="rvsb-card bg-card"><h2>Scoreboard</h2><p class="rvsb-sub">'+(st.o&&st.o.deals>0?'<b>'+st.o.deals+' deals</b> (+'+st.o.dealsBonus+' to the leader)':'Playing to <b>'+st.target+'</b>')+' · round '+st.round+'</p>'+
      '<div class="bg-scorepad"><table class="bg-score"><thead><tr><th scope="col">Round</th>'+th+'</tr></thead><tbody>'+rowsH+'<tr><td><b>Total</b></td>'+tot+'</tr></tbody></table></div>'+
      '<button type="button" id="rvScX" class="bg-btn bg-btn--primary bg-btn--block">Close</button></div>';
    document.body.appendChild(ov); var x=ov.querySelector("#rvScX"); x.onclick=function(){ ov.remove(); }; try{ x.focus({preventScroll:true}); }catch(e){}
  };
  var send=function(id,data){ if(ui.busy) return; ui.busy=true; ctx.act(id,data); };
  root.onclick=function(e){
    var n=e.target.closest?(e.target.closest(".meld")||e.target.closest(".pc,button,#rvs")):null;   /* a tap on a card inside a meld is a tap on that meld (as on the single-device page) */
    if(!n){   // a tap on the empty part of your own zone melds when the selection is a valid meld; any other stray tap does nothing
      if(play&&e.target.closest&&e.target.closest(".tz.me")){ if(mm) send("meld",{ids:selIds()}); else if(sel.length>=3&&ctx.toast) ctx.toast("Those cards are not a set or a run yet"); }
      return;
    }
    if(n.tagName==="BUTTON"){
      if(n.hasAttribute("data-mv")){   // Move left / Move right: the card keeps its place in a hand you arrange (custom order, kept until you press Sort)
        var o2=one&&UI.moveCard(shown.map(function(c){ return c.id; }),one.id,+n.getAttribute("data-mv"));
        if(o2){ ui.order=o2; ui.sort="custom"; phoneRender(root,st,ctx); }
        return;
      }
      var a=n.getAttribute("data-a");
      if(a==="sort"){ ui.sort=ui.sort==="suit"?"rank":"suit"; phoneRender(root,st,ctx); }
      else if(a==="cancel"){ ui.pf=null; ctx.view&&ctx.view(null); phoneRender(root,st,ctx); }
      else if(a==="stock") send("stock");
      else if(a==="take") send("take",{idx:ui.pf});
      else if(a==="meld") send("meld",{ids:selIds()});
      else if(a==="lay"){ var cand=G.melds.filter(function(x){ return GM.mayLayOn(G,x,me)&&R.layOff(x,one,G.o)&&!(st.mustNew&&st.mustUse===one.id); }); if(cand.length===1) send("layoff",{meld:cand[0].id,card:one.id}); else ctx.toast&&ctx.toast("Tap the glowing meld you want"); }
      else if(a==="discard") send("discard",{card:sel[0].id});
      else if(a==="undo") send("undo");
      else if(a==="hint"){ var plan=R.bestMelds(hand,G.o); if(GM.floatOn(G.o)&&hand.length===1&&GM.layTarget(G,hand[0],me)){ ui.sel={}; ui.sel[hand[0].id]=1; ctx.toast&&ctx.toast("Lay off your last card — you can't go out on a card you could lay off"); } else if(plan.list.length){ ui.sel={}; plan.list[0].ids.forEach(function(i){ ui.sel[i]=1; }); ctx.toast&&ctx.toast("Best meld selected"); } else ctx.toast&&ctx.toast(st.mustUse!=null?"Look for a lay-off for the card you took":"No melds yet — discard your least useful card"); phoneRender(root,st,ctx); }
      return;
    }
    if(n.id==="rvs"){ if(draw) send("stock"); return; }
    if(n.classList.contains("meld")){ if(play&&one) send("layoff",{meld:+n.getAttribute("data-m"),card:one.id}); return; }
    var inDisc=n.parentNode&&n.parentNode.id==="rvd";
    if(inDisc){ if(draw){ var i=+n.getAttribute("data-i"); ui.pf=(ui.pf===i)?null:i; ctx.view&&ctx.view(ui.pf); phoneRender(root,st,ctx); } return; }
    if(n.parentNode&&n.parentNode.id==="rvh"){ var id=+n.getAttribute("data-id"); if(ui.sel[id]) delete ui.sel[id]; else ui.sel[id]=1; phoneRender(root,st,ctx); }
  };
  if(!root.__peek){ root.__peek=true; UI.enablePeek(root); }
  if(!root.__drag){ root.__drag=true; UI.enableDragSort(root,"#rvh",function(ids){ if(root.__reorder) root.__reorder(ids); }); }
  root.__reorder=function(ids){ ui.order=ids; ui.sort="custom"; phoneRender(root,st,ctx); };
}
/* an upright phone: the hand as big as two rows allow (cards up to 80 px; they were 52), and the table a little shorter when that keeps the whole hand on the
   screen (it was below the bottom edge once the first-player bar and the score chips sat above the table). A phone on its side keeps the layout of play.html */
function fitPhone(root){
  var hd=root.querySelector("#rvh"), tbl=root.querySelector("#rvt"), n=root.__n||4; if(!hd||!tbl||typeof getComputedStyle==="undefined") return;
  hd.style.removeProperty("--cw"); hd.style.removeProperty("width"); tbl.style.removeProperty("--tbl-h");
  if(!(g.matchMedia&&g.matchMedia("(orientation: portrait)").matches)) return;
  var box=hd.parentNode, cards=hd.querySelectorAll(".pc"), k=cards.length, pl=parseFloat(getComputedStyle(hd).paddingLeft)||0, W=(box?box.clientWidth:0)-pl-5-2, rows, per, c, cw;   // the hand shrinks to its cards: the room is its box's width; the right padding is .29 of a card + 5 px
  if(k&&W>0){
    for(rows=1;rows<=3;rows++){ per=Math.ceil(k/rows); c=Math.floor(W/(per*.71+.29)); if(c>=(rows===1?60:rows===2?50:0)) break; }
    cw=Math.max(52,Math.min(rows===1?80:70,c)); hd.style.setProperty("--cw",cw+"px");
    if(rows>1&&c>=52) hd.style.width=Math.ceil(per*.71*cw+.29*cw+5+pl+1)+"px";   // even rows (4 + 3, not 6 + 1)
  }
  var rem=parseFloat(getComputedStyle(document.documentElement).fontSize)||16, over=hd.getBoundingClientRect().bottom+(g.scrollY||0)-(g.innerHeight||0)+4;
  if(over>0){ var h=Math.max(rem*(n<=2?14:n<=4?17:20),tbl.offsetHeight-over); if(h<tbl.offsetHeight-1){ tbl.style.setProperty("--tbl-h",Math.round(h)+"px"); UI.fitZones(root,{max:3.4,min:1.7}); } }
}
function resetUI(){ ui.sel={}; ui.pf=null; ui.busy=false; }
function unbusy(){ ui.busy=false; }

g.Rummy.Party={snap:snap,unpack:unpack,describe:describe,tvHTML:tvHTML,tvCSS:TVCSS,roundSheetHTML:roundSheetHTML,phoneRender:phoneRender,resetUI:resetUI,unbusy:unbusy,ui:ui,esc:esc};
if(typeof module!=="undefined"&&module.exports) module.exports=g.Rummy.Party;
})(typeof window!=="undefined"?window:globalThis);
