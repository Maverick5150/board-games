/* 500 Rummy — shared card drawing (original artwork, no copyrighted decks). Needs engine.js first.
   Step 5 (Midnight Luxe): ivory faces with a rank index and a suit pip in BOTH top corners (an overlapping or focused neighbour never hides the
   index), real pip layouts, original crown / tiara / plumed-cap court art, a plum jester-cap joker with its word, a navy-and-gold back.
   All vector: one hidden SVG sprite (injectCSS adds it) and <use>; every size comes from --cw, so a card is crisp at any size.
   The page may not have ui/theme.css (Party Mode's pages before they adopt it): every var() has a fallback. */
(function(g){
"use strict";
var R=g.Rummy;
var COLORS=["#ff5d73","#5f95ff","#3fd391","#ffcb4f","#b383ff","#38cbd2","#ff8c45","#ff7fcb"];   /* the Luxe seat colours (ui/theme.css --seat-1..8) */
var CN=["Red","Blue","Green","Yellow","Orange","Purple","Teal","Pink"];
function colorOf(G,i){ if(G&&G.colors) return G.colors[i]; return COLORS[(G&&G.o&&G.o.teams)?i%2:i]; }
/* the sprite: suit pips (100x100), court emblems and the jester cap (100x80), a star (100x100); fill is currentColor unless a gold is named */
var GOLD="#c99f5e", GOLDHI="#f0d48a";
var SPRITE='<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false" style="position:absolute;width:0;height:0;overflow:hidden"><defs>'+
 '<symbol id="rp-S" viewBox="0 0 100 100"><path fill="currentColor" d="M50 5C50 5 13 38 13 62C13 76 24 85 36 85C42 85 47 82 49 79C48 89 44 94 35 97H65C56 94 52 89 51 79C53 82 58 85 64 85C76 85 87 76 87 62C87 38 50 5 50 5Z"/></symbol>'+
 '<symbol id="rp-H" viewBox="0 0 100 100"><path fill="currentColor" d="M50 94C19 68 7 49 7 32C7 17 18 7 31 7C40 7 47 12 50 20C53 12 60 7 69 7C82 7 93 17 93 32C93 49 81 68 50 94Z"/></symbol>'+
 '<symbol id="rp-D" viewBox="0 0 100 100"><path fill="currentColor" d="M50 3C60 22 76 38 90 50C76 62 60 78 50 97C40 78 24 62 10 50C24 38 40 22 50 3Z"/></symbol>'+
 '<symbol id="rp-C" viewBox="0 0 100 100"><g fill="currentColor"><circle cx="50" cy="27" r="21"/><circle cx="27" cy="62" r="21"/><circle cx="73" cy="62" r="21"/><path d="M50 50C50 72 46 85 37 96H63C54 85 50 72 50 50Z"/></g></symbol>'+
 '<symbol id="rp-K" viewBox="0 0 100 80"><path fill="currentColor" d="M10 64L5 19L30 40L50 12L70 40L95 19L90 64Z"/><path fill="'+GOLD+'" d="M9 67H91V76H9Z"/><g fill="'+GOLDHI+'"><circle cx="5" cy="14" r="5.5"/><circle cx="50" cy="7" r="5.5"/><circle cx="95" cy="14" r="5.5"/></g><g fill="#fbf6ea"><circle cx="30" cy="71.5" r="2.6"/><circle cx="50" cy="71.5" r="2.6"/><circle cx="70" cy="71.5" r="2.6"/></g></symbol>'+
 '<symbol id="rp-Q" viewBox="0 0 100 80"><path fill="currentColor" d="M12 64C7 42 16 24 30 17C36 30 42 34 50 15C58 34 64 30 70 17C84 24 93 42 88 64Z"/><path fill="'+GOLD+'" d="M10 67H90V76H10Z"/><g fill="'+GOLDHI+'"><circle cx="30" cy="12" r="5"/><circle cx="50" cy="9" r="5"/><circle cx="70" cy="12" r="5"/></g><g fill="#fbf6ea"><circle cx="32" cy="71.5" r="2.6"/><circle cx="50" cy="71.5" r="2.6"/><circle cx="68" cy="71.5" r="2.6"/></g></symbol>'+
 '<symbol id="rp-J" viewBox="0 0 100 80"><path fill="currentColor" d="M14 64C11 40 28 20 52 22C68 24 80 34 85 47L92 47V64Z"/><path fill="'+GOLD+'" d="M10 67H94V76H10Z"/><path fill="'+GOLDHI+'" d="M58 24C67 5 88 1 98 7C92 11 88 19 80 26C74 31 65 31 58 24Z"/><circle cx="30" cy="71.5" r="2.6" fill="#fbf6ea"/><circle cx="50" cy="71.5" r="2.6" fill="#fbf6ea"/><circle cx="70" cy="71.5" r="2.6" fill="#fbf6ea"/></symbol>'+
 '<symbol id="rp-JK" viewBox="0 0 100 80"><path fill="currentColor" d="M10 64C4 46 6 28 20 15C22 31 32 42 43 46C43 31 45 18 50 6C55 18 57 31 57 46C68 42 78 31 80 15C94 28 96 46 90 64Z"/><path fill="'+GOLD+'" d="M8 67H92V76H8Z"/><g fill="'+GOLDHI+'"><circle cx="20" cy="11" r="6.5"/><circle cx="50" cy="5" r="6.5"/><circle cx="80" cy="11" r="6.5"/></g></symbol>'+
 '<symbol id="rp-star" viewBox="0 0 100 100"><path fill="currentColor" d="M50 5L62 37L96 38L69 59L79 92L50 72L21 92L31 59L4 38L38 37Z"/></symbol>'+
 '</defs></svg>';
var PIPS={ /* [x, y] of each pip in a 100 x 142 card, as t (0..1 down the pip zone) for the side columns; C = the centre column */
  2:[["C",0],["C",1]], 3:[["C",0],["C",.5],["C",1]], 4:[["L",0],["R",0],["L",1],["R",1]], 5:[["L",0],["R",0],["C",.5],["L",1],["R",1]],
  6:[["L",0],["R",0],["L",.5],["R",.5],["L",1],["R",1]], 7:[["L",0],["R",0],["C",.25],["L",.5],["R",.5],["L",1],["R",1]],
  8:[["L",0],["R",0],["C",.25],["L",.5],["R",.5],["C",.75],["L",1],["R",1]],
  9:[["L",0],["R",0],["L",1/3],["R",1/3],["C",.5],["L",2/3],["R",2/3],["L",1],["R",1]],
  10:[["L",0],["R",0],["C",1/6],["L",1/3],["R",1/3],["L",2/3],["R",2/3],["C",5/6],["L",1],["R",1]]};
var XCOL={L:33,C:50,R:67};
function pip(s,x,y,w,flip){ var h=w/2; return '<use href="#rp-'+s+'" x="'+(x-h)+'" y="'+(y-h)+'" width="'+w+'" height="'+w+'"'+(flip?' transform="rotate(180 '+x+' '+y+')"':'')+'/>'; }
function artSVG(c){
  var s=c.s, body="", r=c.r===14?1:c.r;
  if(c.joker){
    body='<ellipse cx="50" cy="76" rx="36" ry="46" fill="#f4e4ff" opacity=".7"/><use href="#rp-JK" x="17" y="42" width="66" height="53"/>'+
         '<use href="#rp-star" x="19" y="100" width="10" height="10" style="color:#c99f5e"/><use href="#rp-star" x="45" y="103" width="10" height="10" style="color:#c99f5e"/><use href="#rp-star" x="71" y="100" width="10" height="10" style="color:#c99f5e"/>';
  } else if(r===1){
    body='<circle cx="50" cy="84" r="34" fill="none" stroke="#c99f5e" stroke-width="1.6" opacity=".7"/>'+pip(s,50,84,50);
  } else if(r>=11){
    var K=r===13?"K":r===12?"Q":"J";
    body='<rect x="22" y="52" width="56" height="82" rx="9" fill="#c99f5e" fill-opacity=".14" stroke="#c99f5e" stroke-width="2"/><rect x="26" y="56" width="48" height="74" rx="6" fill="none" stroke="#c99f5e" stroke-width="1" opacity=".7"/>'+
         '<use href="#rp-'+K+'" x="29" y="62" width="42" height="33.6"/>'+pip(s,50,111,22)+'<path d="M32 121H68" stroke="#c99f5e" stroke-width="1.2" opacity=".8"/>';
  } else {
    var P=PIPS[r]||[], w=r<=3?24:17.5;
    for(var i=0;i<P.length;i++){ var y=P[i][1]*64+60; body+=pip(s,XCOL[P[i][0]],y,w,y>92); }
  }
  return '<svg class="art" viewBox="0 0 100 142" aria-hidden="true" focusable="false">'+body+'</svg>';
}
function cornerHTML(c,k){
  return '<i class="'+k+'">'+(c.joker?'<svg class="pp st" viewBox="0 0 100 100" aria-hidden="true" focusable="false"><use href="#rp-star"/></svg>':
    '<b>'+R.rankLabel(c.r)+'</b><svg class="pp" viewBox="0 0 100 100" aria-hidden="true" focusable="false"><use href="#rp-'+c.s+'"/></svg>')+'</i>';
}
function cardHTML(c,o){
  o=o||{};
  var cls="pc"+(c.joker?" jk":(R.RED[c.s]?" red":""))+(o.cls?" "+o.cls:"");
  var inner=cornerHTML(c,"tl")+cornerHTML(c,"tr")+artSVG(c)+(c.joker?'<u class="jt">JOKER</u>':'');
  if(o.sub) inner+='<u class="sb">'+o.sub+'</u>';
  return '<div class="'+cls+'" data-id="'+c.id+'"'+(o.attrs?' '+o.attrs:'')+(o.style?' style="'+o.style+'"':'')+'>'+inner+'</div>';
}
function backHTML(o){ o=o||{}; return '<div class="pc back'+(o.cls?" "+o.cls:"")+'"'+(o.attrs?' '+o.attrs:'')+(o.style?' style="'+o.style+'"':'')+'><b class="mid">'+(o.label||"")+'</b></div>'; }
/* a meld entry {c,r,s}: wild jokers show what they stand for */
function meldCardHTML(e,o){
  o=o||{};
  var sub=(e.c.joker&&e.s!=="J")?"="+R.rankLabel(e.r)+'<svg class="sbp'+(R.RED[e.s]?" r":"")+'" viewBox="0 0 100 100" aria-hidden="true" focusable="false"><use href="#rp-'+e.s+'"/></svg>':"";
  return cardHTML(e.c,{cls:((o.cls||"")+(o.lay?" lay":"")).replace(/^ /,""),sub:sub,attrs:o.attrs,style:(o.style||"")+(o.lay?"--lc:"+o.lay+";":"")||undefined});
}
function esc(s){ return String(s==null?"":s).replace(/[&<>"]/g,function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]; }); }
function shortName(n){ n=String(n==null?"":n); return n.length>9?n.slice(0,8)+"…":n; }
/* ---- a card laid off on SOMEONE ELSE'S meld (brief 61, the CEO, 2026-12-21: "that belongs in my pile, but underneath it should say it's played off of the king") ----
   In the game the card stays part of that meld (meld.cards, e.lay = who laid it, e.by = who scores it): later lay-offs, Undo, the scores and the AI all see it there.
   Only the DRAWING moves: the card is shown in the LAYER'S own zone, as on a real table, in a small group per target meld (the cards, ringed in the layer's colour, one
   footnote "played off Carrie's K♦" and the points it scored), and the owner's meld box shows only the owner's own cards. Display only: nothing here changes the game. */
function isOwn(m,e,G){ return e.lay==null||e.lay===m.owner||!G.players[e.lay]; }   /* in the owner's box: laid by the owner, or by nobody we can name */
function boxCards(m,G){ return m.cards.filter(function(e){ return isOwn(m,e,G); }); }
function poss(G,i){ var q=G.players[i], n=q?String(q.name):""; return n==="You"?"your":esc(shortName(n))+"'s"; }
function plainPoss(G,i){ var q=G.players[i], n=q?String(q.name):""; return n==="You"?"your":shortName(n)+"'s"; }
function chipHTML(e){   /* the card the footnote names, written like a card face: the rank and the suit sign (ivory chip, red suits red) */
  return '<span class="lo-chip">'+R.rankLabel(e.r)+'<svg class="sbp'+(R.RED[e.s]?" r":"")+'" viewBox="0 0 100 100" aria-hidden="true" focusable="false"><use href="#rp-'+e.s+'"/></svg></span>';
}
function setName(rank){ return !rank?"set":rank===1?"Aces":R.rankLabel(rank)+"s"; }
function W(t){ return '<span class="lo-w">'+t+'</span>'; }   /* the words of the footnote (a crowded TV zone shows only the chips) */
/* the footnote of one group. A set: "played off Carrie's 8s". A run: the card each stretch of laid cards was played NEXT TO ("played off Carrie's K♦"; two ends:
   "Carrie's 10♦ and K♦"; a neighbour that is itself a laid card is named by its holder: "Dee's A♦"). Which side a stretch was played from is read from the run:
   a stretch at an end of the run was played off its inner neighbour; one in the middle (cards on both sides) off the side the owner's own longest stretch is on.
   Anything unclear (more than two stretches, no own cards) says "played off Carrie's run". Returns {html,txt,chips}; txt is the same words with the suit signs */
function layCaption(m,idx,G){
  var N=m.cards, ow=poss(G,m.owner), pw=plainPoss(G,m.owner), k;
  if(m.kind==="set") return {html:W("played off "+ow+" ")+'<span class="lo-chip">'+setName(m.rank)+'</span>',txt:"played off "+pw+" "+setName(m.rank),chips:1};
  var laid={}; idx.forEach(function(x){ laid[x]=1; });
  var chains=[], c=null; idx.forEach(function(x){ if(c&&x===c[1]+1) c[1]=x; else { c=[x,x]; chains.push(c); } });
  var bl=0, best=0, st=-1;   /* the owner's longest stretch of own cards: the meld as it was first laid down (plus the owner's own later cards) */
  for(k=0;k<=N.length;k++){ var own=k<N.length&&isOwn(m,N[k],G); if(own&&st<0) st=k; if(!own&&st>=0){ if(k-st>best){ best=k-st; bl=st; } st=-1; } }
  var nb=chains.map(function(ch){ var a=ch[0], b=ch[1], ni=a===0?b+1:(b===N.length-1?a-1:(b+1<=bl?b+1:a-1)); return (ni>=0&&ni<N.length&&!laid[ni])?ni:-1; });
  if(!best||chains.length>2||nb.indexOf(-1)>=0) return {html:W("played off "+ow+" run"),txt:"played off "+pw+" run",chips:0};
  var segs=[], chips=0; nb.forEach(function(ni){ var e=N[ni], who=isOwn(m,e,G)?m.owner:e.lay, last=segs[segs.length-1]; if(last&&last.who===who) last.es.push(e); else segs.push({who:who,es:[e]}); chips++; });
  return {html:segs.map(function(s,i){ return W((i?" and ":"played off ")+poss(G,s.who)+" ")+s.es.map(chipHTML).join(W(" and ")); }).join(""),
          txt:"played off "+segs.map(function(s){ return plainPoss(G,s.who)+" "+s.es.map(function(e){ return R.rankLabel(e.r)+R.SYM[e.s]; }).join(" and "); }).join(" and "),chips:chips};
}
/* the groups player p has on the table: one per meld of someone else that holds cards p laid off, in table order */
function layGroups(G,p,o){
  o=o||{}; var cg=o.cg||G, out=[];
  if(!cg.players[p]) return out;
  G.melds.forEach(function(m){
    if(m.owner===p) return;
    var idx=[], pts=0, to=null;
    m.cards.forEach(function(e,k){ if(e.lay===p){ idx.push(k); pts+=R.meldCardValue(G.o,e,m.kind)*(e.dbl?2:1); if(to==null) to=e.by; } });
    if(!idx.length) return;
    var col=colorOf(cg,p), cap=layCaption(m,idx,cg), cr=(to!=null&&to!==p&&cg.players[to])?" to "+shortName(cg.players[to].name):"", pill="+"+pts+cr;
    var fl=o.cls&&/(^|\s)flash(\s|$)/.test(o.cls(m)||"")&&o.turn===p;   /* the group of the card just laid flashes, as the meld it was laid on does */
    out.push({m:m,p:p,n:idx.length,cap:cap.txt.length,pill:pill.length,chips:cap.chips,
      html:'<div class="lo-grp'+(fl?" flash":"")+'" role="group" aria-label="'+esc(cap.txt+", "+pill)+'" data-lay="'+p+'" data-to="'+m.id+'" style="--lc:'+col+'"><div class="lo-cards">'+
        idx.map(function(k){ return meldCardHTML(m.cards[k],{lay:col}); }).join("")+'</div><div class="lo-txt"><span class="lo-cap" data-txt="'+esc(cap.txt)+'">'+cap.html+'</span> '+
        '<span class="lopill" data-lay="'+p+'" data-credit="'+to+'" style="--lc:'+col+'">+'+pts+esc(cr)+'</span></div></div>'});
  });
  return out;
}
/* a meld, with its owner's colour: the owner's own cards only (a card laid off by someone else is drawn in that player's zone, layGroups) */
function meldHTML(m,G,o){
  o=o||{};
  return '<div class="meld'+(o.cls?" "+o.cls:"")+'" data-m="'+m.id+'" style="--oc:'+colorOf(G,m.owner)+'">'+boxCards(m,G).map(function(e){ return meldCardHTML(e); }).join("")+'</div>';
}
var FD='var(--font-display,"DM Serif Display","Iowan Old Style",Georgia,serif)', FU='var(--font-ui,Manrope,system-ui,sans-serif)';
var CW='var(--cw,54px)';
var CSS=[
".pc{position:relative;display:inline-block;flex:none;width:"+CW+";height:calc("+CW+"*1.42);border-radius:calc("+CW+"*.115);color:#1d2142;"+
  "background:radial-gradient(95% 70% at 50% 14%,var(--paper-50,#fbf6ea) 0%,var(--paper-100,#f1e8d4) 62%,var(--paper-200,#e5d9bf) 100%);"+
  "border:1px solid #a89570;box-shadow:inset 0 0 0 calc("+CW+"*.035) var(--paper-50,#fbf6ea),inset 0 0 0 calc("+CW+"*.035 + 1px) rgba(107,81,36,.4),0 2px 5px #0009;box-sizing:border-box;overflow:hidden}",
".pc.red{color:#b3263a}",
".pc .tl,.pc .tr{position:absolute;top:calc("+CW+"*.05);display:flex;flex-direction:column;align-items:center;gap:calc("+CW+"*.02);font-style:normal;line-height:1;pointer-events:none}",
".pc .tl{left:calc("+CW+"*.075)}.pc .tr{right:calc("+CW+"*.075)}",
".pc .tl b,.pc .tr b{font:400 calc("+CW+"*.3)/1 "+FD+";letter-spacing:-.02em;font-variant-numeric:lining-nums}",
".pc .pp{display:block;width:calc("+CW+"*.19);height:calc("+CW+"*.19);fill:currentColor}",
".pc .pp.st{width:calc("+CW+"*.2);height:calc("+CW+"*.2);color:#c99f5e}",
".pc .art{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;fill:currentColor}",
".pc.jk{color:#5b2a86;background:radial-gradient(95% 70% at 50% 14%,#fffaf0 0%,#f6ecff 64%,#e4d3f3 100%)}",
".pc .jt{position:absolute;left:0;right:0;bottom:calc("+CW+"*.045);text-align:center;text-decoration:none;font:400 max(12px,calc("+CW+"*.19))/1 "+FD+";letter-spacing:.04em;color:#5b2a86;white-space:nowrap}",
".pc .sb{position:absolute;left:calc("+CW+"*.045);bottom:calc("+CW+"*.045);display:inline-flex;align-items:center;gap:1px;padding:0 3px;border-radius:5px;text-decoration:none;white-space:nowrap;font:800 max(12px,calc("+CW+"*.2))/1.25 "+FU+";color:#14172c;background:#fffaf0;box-shadow:0 0 0 1px #c99f5e}",
".pc .sbp{width:.85em;height:.85em;fill:currentColor;color:#14172c}.pc .sbp.r{color:#b3263a}",
".meld .pc.jk .jt{display:none}",
".pc.back{border:1px solid #c99f5e;color:#e7ca90;box-shadow:inset 0 0 0 calc("+CW+"*.05) #0c1030,inset 0 0 0 calc("+CW+"*.05 + 1px) rgba(231,202,144,.7),0 2px 5px #0009;"+
  "background:radial-gradient(70% 46% at 50% 50%,rgba(231,202,144,.26),transparent 72%),repeating-linear-gradient(45deg,rgba(231,202,144,.2) 0 1px,transparent 1px calc("+CW+"*.115)),repeating-linear-gradient(-45deg,rgba(231,202,144,.2) 0 1px,transparent 1px calc("+CW+"*.115)),linear-gradient(160deg,#27326a,#0f1436)}",
".pc.back::before{content:'';position:absolute;left:50%;top:50%;width:calc("+CW+"*.42);height:calc("+CW+"*.42);transform:translate(-50%,-50%) rotate(45deg);border:calc("+CW+"*.035) solid #e7ca90;background:#10153a;box-shadow:0 0 0 calc("+CW+"*.03) #10153a,0 0 0 calc("+CW+"*.045) rgba(231,202,144,.6)}",
".pc.back .mid{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;text-align:center;z-index:1;font:800 calc("+CW+"*.2)/1 "+FU+";letter-spacing:0;color:#f4e3b8;text-shadow:0 1px 3px #000}",
".pc.sel{transform:translateY(-14px);box-shadow:0 0 0 3px #e7ca90,0 0 0 5px #0b0a12,0 8px 14px #000b;z-index:5}",
".pc.pf{transform:translateY(-10px);box-shadow:0 0 0 3px #4fd8d2,0 0 0 5px #0b0a12,0 6px 12px #000b}",
".pc.flash{animation:pcflash 1.2s ease-out 1}",
"@keyframes pcdrawn{0%,55%{box-shadow:0 0 0 4px #e7ca90,0 0 20px 7px #e7ca90}100%{box-shadow:0 0 0 4px #e7ca9000,0 0 20px 7px #e7ca9000}}",
"#hand .pc,.hd .pc{touch-action:none}",
"@keyframes pcflash{0%{box-shadow:0 0 0 4px #fff,0 0 22px 8px #e7ca90}100%{box-shadow:0 2px 5px #0009}}",
".meld{display:flex;align-items:center;padding:6px 10px 6px 8px;margin:3px;border-radius:14px;background:linear-gradient(180deg,rgba(0,0,0,.2),rgba(0,0,0,.38));border:2px solid var(--oc,#888);--cw:42px;box-shadow:0 0 10px -2px var(--oc,#888),inset 0 1px 0 rgba(255,255,255,.06)}",
".meld .pc{margin-left:-17px}.meld .pc:first-child{margin-left:0}",
".meld.fit{position:relative;cursor:pointer}",
".meld.fit:not(.flash)::after{content:'';position:absolute;inset:-2px;border-radius:inherit;pointer-events:none;opacity:0;box-shadow:0 0 0 4px #e7ca90,0 0 18px 4px #e7ca90;animation:fitbeat 1s ease-in-out infinite}",
"@keyframes fitbeat{50%{opacity:1}}",
"@media (prefers-reduced-motion: reduce){.meld.fit:not(.flash)::after{animation:none;opacity:1}}",
"html[data-motion=reduce] .meld.fit:not(.flash)::after,html[data-effects=reduced] .meld.fit:not(.flash)::after{animation:none;opacity:1}",
".meld.flash{animation:pcflash 1.4s ease-out 1}",
".pc.lay{box-shadow:inset 0 0 0 calc("+CW+"*.035) var(--paper-50,#fbf6ea),0 0 0 max(2px,calc("+CW+"*.07)) var(--lc,#fff),0 2px 5px #0009}",
".lopill{display:inline-block;white-space:nowrap;padding:0 .5em;border-radius:99px;background:var(--lc,#888);color:#10142a;font:800 max(11px,calc("+CW+"*.36))/1.35 "+FU+"}",
/* the cards a player laid off on other players' melds (layGroups): a dashed box in the LAYER'S colour (a meld is a solid one), in the layer's own zone, with the footnote under the cards */
".lo-grp{flex:none;display:flex;flex-direction:column;align-items:flex-start;box-sizing:border-box;max-width:100%;--cw:42px;padding:6px 10px 5px 8px;margin:3px;border-radius:14px;border:2px dashed var(--lc,#888);background:rgba(0,0,0,.16)}",
".lo-cards{display:flex;align-items:center}",
".lo-grp .pc{margin-left:-17px}.lo-grp .pc:first-child{margin-left:0}.lo-grp .pc.jk .jt{display:none}",
".lo-txt{margin-top:3px;max-width:100%;font:700 max(11px,calc("+CW+"*.3))/1.4 "+FU+";color:#d6ecdd}",
".lo-txt .lopill{margin-left:.2em;vertical-align:baseline}",
".lo-chip{display:inline-flex;align-items:center;gap:1px;padding:0 .3em;border-radius:.3em;white-space:nowrap;font-weight:800;color:#14172c;background:#fffaf0;box-shadow:0 0 0 1px #c99f5e}",
".lo-chip .sbp{width:.85em;height:.85em;fill:currentColor;color:#14172c}.lo-chip .sbp.r{color:#b3263a}",
".lo-grp.flash{animation:pcflash 1.4s ease-out 1}",
/* ---- the seat table (job 43): one zone per player, in the owner's colour; the melds of a zone only ever hold that owner's melds ---- */
".tzs{display:flex;min-width:0;min-height:0;gap:5px;padding:2px}",
".tzs.t{grid-area:t;flex-direction:row}.tzs.b{grid-area:b;flex-direction:row}.tzs.l{grid-area:l;flex-direction:column}.tzs.r{grid-area:r;flex-direction:column}",
/* a zone is one wrapping row of the owner's name pill and their melds (no header row of its own: a phone has no height to spare); --mcw is the card width fitZones measured */
".tz{flex:1 1 0;min-width:0;min-height:0;display:flex;flex-wrap:wrap;align-content:flex-start;align-items:flex-start;position:relative;overflow:hidden;border-radius:12px;background:rgba(0,0,0,.2);box-shadow:inset 0 0 0 2px rgba(255,255,255,.12);padding:3px 4px}",
".tz.act{box-shadow:inset 0 0 0 2px var(--c,#fff)}",
".tz.scroll{overflow-y:auto;scrollbar-width:thin}",
".tzm{display:contents}",
".tzn{flex:none;display:inline-flex;align-items:center;gap:5px;align-self:center;max-width:100%;margin:2px 6px 2px 2px;padding:1px 9px 1px 7px;min-height:24px;box-sizing:border-box;border-radius:99px;background:rgba(0,0,0,.42);box-shadow:inset 0 0 0 2px var(--c,#fff);font:800 14px/1.2 "+FU+";color:#fff;white-space:nowrap}",
".tzn .rd{flex:none;width:10px;height:10px;border-radius:50%}.tzn .nm{min-width:0;max-width:7.5em;overflow:hidden;text-overflow:ellipsis}",
/* the Meld button floats over the bottom right of the player's own zone (melds fill a zone from the top left, so the corner is the last place they reach; it covers no layout: it only appears while the selection is a valid meld) */
".tzact{position:absolute;right:6px;bottom:4px;z-index:6;display:flex}",
".tzact:empty{display:none}.tzact .bg-btn{padding:0 .9rem;white-space:nowrap;box-shadow:0 3px 10px #000a}",
".tz .empty{align-self:center;padding:2px 4px;font:600 14px/1.3 "+FU+";color:#bfe3cc;opacity:.8}",
".tz .meld{--cw:var(--mcw,32px);padding:calc(var(--mcw,32px)*.1) calc(var(--mcw,32px)*.2) calc(var(--mcw,32px)*.1) calc(var(--mcw,32px)*.16);margin:calc(var(--mcw,32px)*.07);border-radius:calc(var(--mcw,32px)*.28)}",
".tz .meld .pc{margin-left:calc(var(--mcw,32px)*-.4)}.tz .meld .pc:first-child{margin-left:0}",
/* the cards of the melds are small: their rank and suit in the corner are a quarter bigger than on a hand card (the 60 % of each card that shows still holds a "10") */
".tz .meld .pc .tl b,.tz .meld .pc .tr b,.tz .lo-grp .pc .tl b,.tz .lo-grp .pc .tr b{font-size:calc("+CW+"*.38)}.tz .meld .pc .pp,.tz .lo-grp .pc .pp{width:calc("+CW+"*.24);height:calc("+CW+"*.24)}",
".tz .lo-grp{--cw:var(--mcw,32px);padding:calc(var(--mcw,32px)*.1) calc(var(--mcw,32px)*.2) calc(var(--mcw,32px)*.08) calc(var(--mcw,32px)*.16);margin:calc(var(--mcw,32px)*.07);border-radius:calc(var(--mcw,32px)*.28)}",
".tz .lo-grp .pc{margin-left:calc(var(--mcw,32px)*-.4)}.tz .lo-grp .pc:first-child{margin-left:0}",
".tz .lo-txt{margin-top:2px}",
/* the tighter shapes fitZones may pick for a crowded zone: g1 the footnote beside the cards, g2 the card chip + points only, g3 the points only */
".tz.g1 .lo-grp,.tz.g2 .lo-grp,.tz.g3 .lo-grp{flex-direction:row;align-items:center}.tz.g1 .lo-txt,.tz.g2 .lo-txt,.tz.g3 .lo-txt{margin:0 0 0 calc(var(--mcw,32px)*.12)}",
".tz.g2 .lo-w{display:none}.tz.g3 .lo-cap{display:none}",
".tz.g2 .lo-grp,.tz.g3 .lo-grp{padding:calc(var(--mcw,32px)*.05) calc(var(--mcw,32px)*.12);margin:calc(var(--mcw,32px)*.05);border-width:1.5px}",
"html[data-tv] .tz .lo-txt,html[data-tv] .tz .lopill{font-size:max(var(--fs-micro,.875rem),calc("+CW+"*.3))}",   /* the solo page on a TV: the footnote is never under the TV's 21 px floor */
/* the little controls: Discard beside the pile, the move arrows under the hand */
".dscbtn{flex:none;align-self:center;margin-left:8px;padding:0 .9rem;white-space:nowrap}",
".hmv{position:relative;min-height:44px;width:100%}.hmv .hmvp{position:absolute;top:0;left:var(--mx,0px);display:flex;gap:8px}.hmv .hmvp[hidden]{display:none}.hmv.inline{min-height:0}.hmv.inline .hmvp{position:static;justify-content:center}",
".hmv .hmvb{min-width:52px;padding:0 .5rem}.hmv .hmvb svg{width:1.2em;height:1.2em;fill:currentColor}.hmv .hmvb[aria-disabled=true]{opacity:.4}"
].join("\n");
function injectCSS(){
  if(typeof document==="undefined"||document.getElementById("rummyCardCss")) return;
  var s=document.createElement("style"); s.id="rummyCardCss"; s.textContent=CSS; document.head.appendChild(s);
  var d=document.createElement("div"); d.id="rummyCardSprite"; d.setAttribute("aria-hidden","true"); d.style.cssText="position:absolute;width:0;height:0;overflow:hidden"; d.innerHTML=SPRITE;
  (document.body||document.documentElement).insertBefore(d,(document.body||document.documentElement).firstChild);
}
/* press-and-hold any card to see it big */
function enablePeek(root){
  var t=null, ov=null;
  function hide(){ if(ov){ ov.remove(); ov=null; } }
  function show(node){
    hide(); var id=node.getAttribute("data-id"); if(id==null) return;
    ov=document.createElement("div"); ov.style.cssText="position:fixed;inset:0;z-index:9999;background:#000a;display:flex;align-items:center;justify-content:center;flex-direction:column;gap:10px";
    var big=node.cloneNode(true); big.className=big.className.replace(/\b(sel|pf|flash)\b/g,""); big.style.cssText="--cw:min(62vw,260px);margin:0;transform:none";
    ov.appendChild(big); var x=document.createElement("div"); x.textContent="tap anywhere to close"; x.style.cssText="color:#cfd8ff;font:600 13px system-ui"; ov.appendChild(x);
    ov.addEventListener("click",hide); document.body.appendChild(ov);
  }
  var px=0,py=0;
  root.addEventListener("pointerdown",function(e){ root.__peeked=false; px=e.clientX; py=e.clientY; var n=e.target.closest&&e.target.closest(".pc:not(.back)"); if(!n) return; clearTimeout(t); t=setTimeout(function(){ t=null; root.__peeked=true; show(n); },520); });
  root.addEventListener("pointermove",function(e){ if(t&&Math.hypot(e.clientX-px,e.clientY-py)>8){ clearTimeout(t); t=null; } });
  ["pointerup","pointercancel","pointerleave","scroll"].forEach(function(ev){ root.addEventListener(ev,function(){ clearTimeout(t); t=null; },true); });
  root.addEventListener("click",function(e){ if(root.__peeked){ root.__peeked=false; e.stopPropagation(); e.preventDefault(); } },true);
}
function sortHand(hand,mode,order){
  var so={S:0,H:1,D:2,C:3,J:4};
  if(mode==="custom"){
    var pos={}; (order||[]).forEach(function(id,i){ pos[id]=i; });
    return hand.slice().sort(function(a,b){ var pa=pos[a.id]==null?1e6+a.id:pos[a.id], pb=pos[b.id]==null?1e6+b.id:pos[b.id]; return pa-pb; });
  }
  return hand.slice().sort(function(a,b){
    if(mode==="rank") return (a.r-b.r)||(so[a.s]-so[b.s]);
    return (so[a.s]-so[b.s])||(a.r-b.r);
  });
}
/* a card you just drew gets an outline that fades out over 3 seconds (survives re-renders by using the time already elapsed) */
function drawnStyle(map,id){
  var t=map&&map[id]; if(!t) return "";
  var el=Date.now()-t; if(el>3000){ delete map[id]; return ""; }
  return "animation:pcdrawn 3s linear forwards;animation-delay:-"+(el/1000).toFixed(2)+"s;z-index:4";
}
/* drag a card in your hand to a new place; onReorder(ids) gets the new left-to-right order */
function enableDragSort(root,sel,onReorder){
  var st=null;
  root.addEventListener("pointerdown",function(e){
    var c=e.target.closest&&e.target.closest(sel+" .pc"); if(!c||(e.button||0)>0) return;
    st={node:c,id:+c.getAttribute("data-id"),sx:e.clientX,sy:e.clientY,started:false,pid:e.pointerId,clone:null,box:null};
  });
  root.addEventListener("pointermove",function(e){
    if(!st||e.pointerId!==st.pid) return;
    var dx=e.clientX-st.sx, dy=e.clientY-st.sy;
    if(!st.started){
      if(Math.hypot(dx,dy)<10) return;
      st.started=true; root.__dragged=true;
      var r=st.node.getBoundingClientRect(); st.box=r;
      var cl=st.node.cloneNode(true); cl.className=cl.className.replace(/\b(sel|pf|flash)\b/g,"");
      cl.style.cssText="position:fixed;left:"+r.left+"px;top:"+r.top+"px;width:"+r.width+"px;height:"+r.height+"px;margin:0;z-index:9998;pointer-events:none;transform:scale(1.15) rotate(4deg);opacity:.96;box-shadow:0 10px 24px #000c";
      document.body.appendChild(cl); st.clone=cl; st.node.style.opacity=".25";
    }
    st.clone.style.left=(st.box.left+dx)+"px"; st.clone.style.top=(st.box.top+dy)+"px";
    if(e.preventDefault) e.preventDefault();
  });
  function finish(e,cancel){
    if(!st||e.pointerId!==st.pid) return;
    var s=st; st=null;
    if(!s.started) return;
    if(s.clone&&s.clone.parentNode) s.clone.parentNode.removeChild(s.clone); s.node.style.opacity="";
    if(cancel) return;
    var host=s.node.parentNode, nodes=Array.prototype.slice.call(host.querySelectorAll(".pc")).filter(function(n){ return n!==s.node; });
    var best=null,bd=1e12,x=e.clientX,y=e.clientY;
    nodes.forEach(function(n){ var r=n.getBoundingClientRect(), cx=r.left+r.width/2, cy=r.top+r.height/2, d=Math.pow(cx-x,2)+Math.pow((cy-y)*1.6,2); if(d<bd){ bd=d; best={n:n,cx:cx}; } });
    var ids=nodes.map(function(n){ return +n.getAttribute("data-id"); });
    var at=best?ids.indexOf(+best.n.getAttribute("data-id"))+(x>best.cx?1:0):ids.length;
    ids.splice(at,0,s.id);
    onReorder(ids);
    setTimeout(function(){ root.__dragged=false; },80);
  }
  root.addEventListener("pointerup",function(e){ finish(e,false); });
  root.addEventListener("pointercancel",function(e){ finish(e,true); });
  root.addEventListener("click",function(e){ if(root.__dragged){ root.__dragged=false; e.stopPropagation(); e.preventDefault(); } },true);
}
/* ======================= the CEO's starting rules + the seat table (job 43, 2026-12-19) ======================= */
/* The starting rules of Standard 500 Rum (his 7 changes, read from his pictures). The solo page and Party Mode both start from this; the
   Version presets themselves (engine.js) are untouched, and every other Version starts with no overrides.
   2026-12-21 (his Round 8): "Taking from the pile = Any card must be used" (pickup "always", the Classic rule: even the top card may only be taken when it
   can be used right away) replaces "Deepest pile card needs a NEW meld": the deepest card taken may now go into a lay-off on any meld that takes it, and
   the turn carries on. Still 7 changes: the count did not move (one rule swapped for another). OLD_START is the old set, kept so a saved game still on it can be moved over once.
   2026-12-21 (his Round 1, brief 62): "Lay off your last card (then draw and discard to go out)" is added (goOutFloat): with "Must discard to go out" on, the last card may be laid off or
   melded (you then hold no cards, your turn ends, next turn you draw and go out by discarding) and a last card that could be laid off may not be discarded to go out.
   That is 8 changes from Standard 500 Rum (was 7). */
var START_OVER={jokers:0,cardValues:"five",pickup:"always",goOutNeedsDiscard:true,goOutFloat:true,mustGoOut:true,minNat:2,handSize:7};
var OLD_START={jokers:0,cardValues:"five",deepestNewMeld:true,goOutNeedsDiscard:true,mustGoOut:true,minNat:2,handSize:7};
function startOver(version){ var o={}; if(version==="standard") for(var k in START_OVER) o[k]=START_OVER[k]; return o; }
function startCfg(){ return {version:"standard",over:startOver("standard")}; }
/* the choices of the "Starting cards per player" row: the engine lists "Standard deal (N)" and 7.. only when 7 is not the standard deal, so
   for 3+ players (standard deal = 7) a chosen 7 would not be in its list; then the one 7-card entry reads "7 cards" and carries the value 7 */
function handChoices(n,o){
  var ch=R.handSizeChoices(n,o).map(function(c){ return [c[0],c[1]]; });
  if(+o.handSize===7&&!ch.some(function(c){ return c[0]===7; })) ch=ch.map(function(c){ return c[0]===0?[7,"7 cards"]:c; });
  return ch;
}
/* sides clockwise from the bottom: [bottom, left, top, right] seat counts per player count (2 face each other, 4 = one per side, 5-8 share sides) */
var SIDE_COUNTS={2:[1,0,1,0],3:[1,1,0,1],4:[1,1,1,1],5:[1,1,2,1],6:[2,1,2,1],7:[2,1,3,1],8:[2,2,2,2]};
var SIDE_NAMES=["b","l","t","r"];
function seatSides(n){
  var cnt=SIDE_COUNTS[n]||SIDE_COUNTS[4], out=[], pos=[];
  for(var sd=0;sd<4;sd++) for(var k=0;k<cnt[sd];k++){ out.push(SIDE_NAMES[sd]); pos.push(k); }
  return {side:out.slice(0,n),pos:pos.slice(0,n),cnt:cnt};
}
/* the side a seat sits on for a viewer at the bottom: seats go round the table clockwise (left, top, right) in seat order from the viewer */
function seatSide(n,seat,viewer){ return seatSides(n).side[(seat-(viewer||0)+n)%n]; }
/* the Party TV draws its table from a string (it cannot measure): the biggest card width (in vh) at which a player's melds AND laid-off groups fit their zone
   (w x h in vh); greedy row packing, the same as the wrapping flex row. items: {n: cards drawn} for a meld, {n, cap, pill, chips: footnote / points-pill characters
   and chips} for a group. A group is drawn in the first of four shapes that fits with big enough cards: "u" the footnote under the cards, "s" the footnote beside the cards (one row high),
   "b" bare (cards, the chips of the footnote and the points), "p" the points only (the last resort: cards may then go down to 2.6 vh). Returns {cw, wl, gm}: the card
   width, the widest a group may grow (vh) before its footnote wraps, and the shape (the TV sets --mcw / --lgw and data-gm from it, so the lines counted here are the
   lines drawn). A zone that fits none of them gets the smallest ("p" at 2.6) */
function fitZone(items,w,h){
  var CPV=1.64, EX=3.1, LH=3.8, PV=2.1, wl=Math.max(12,Math.min(40,w-2));   /* vh per footnote / pill character, side padding+border+margin, one footnote line (the footnote is 2.6 vh, the pill 2.8 vh) */
  function height(cw,gm){
    var x=0,hh=0,tot=0;
    for(var i=0;i<items.length;i++){
      var it=items[i], cwid=cw*(1+.6*(it.n-1))+EX, wid=cwid, ht=cw*1.42+2.2;
      if(it.cap){
        var pw=it.pill*PV+2.4, tw=(it.cap+1)*CPV+pw;
        if(gm==="u"){ wid=Math.max(cwid,Math.min(tw+EX,wl)); ht+=Math.ceil(tw/Math.max(wid-EX,1))*LH+.4; }
        else if(gm==="s"){ var room=Math.max(wl-cwid-.6,8); wid=cwid+.6+Math.min(tw,room); ht=Math.max(ht,Math.ceil(tw/room)*LH+2.4); }
        else if(gm==="b") wid=cwid+.6+it.chips*6.4+pw;
        else wid=cwid+.6+pw;
      }
      if(x>0&&x+wid>w-1){ tot+=hh; x=0; hh=0; }
      x+=wid; if(ht>hh) hh=ht;
    }
    return tot+hh;
  }
  var gms=["u","s","b","p"], MIN={u:3.6,s:3.4,b:3.2,p:2.6}, cw, g;   /* the first shape that keeps the cards at least this big wins: the footnote is the point, so it is dropped only when the cards would get smaller */
  for(g=0;g<4;g++) for(cw=11;cw>=MIN[gms[g]]-.001;cw-=.2) if(height(cw,gms[g])<=h-4) return {cw:Math.round(cw*10)/10,wl:Math.round(wl*10)/10,gm:gms[g]};
  return {cw:2.6,wl:Math.round(wl*10)/10,gm:"p"};
}
function fitCw(melds,w,h){ return fitZone(melds.map(function(m){ return {n:m.cards.length}; }),w,h).cw; }
/* one player's zone: the owner's colour and name, the owner's own melds, then the groups of cards this player laid off on other players' melds (layGroups). opts: side,
   me (the viewer's own zone, which also gets the slot for the table's Meld button), act (their turn), turn (whose turn it is), cls(m) (extra meld classes), style */
function zoneHTML(G,i,o){
  o=o||{}; var cg=o.cg||G, q=G.players[i], col=colorOf(cg,i), ms=G.melds.filter(function(m){ return m.owner===i; }), gs=layGroups(G,i,{cg:cg,cls:o.cls,turn:o.turn});
  return '<div class="tz'+(o.act?" act":"")+(o.me?" me":"")+'" data-seat="'+i+'" data-side="'+o.side+'" style="--c:'+col+(o.style?";"+o.style:"")+'"><span class="tzn"><span class="rd" style="background:'+col+'"></span><span class="nm">'+esc(q.name)+'</span></span>'+
    '<div class="tzm">'+(ms.length||gs.length?ms.map(function(m){ return meldHTML(m,cg,{cls:o.cls?o.cls(m):""}); }).join("")+gs.map(function(x){ return x.html; }).join(""):'<span class="empty">no melds</span>')+'</div>'+(o.me?'<span class="tzact" id="tzAct"></span>':"")+'</div>';
}
/* every zone, grouped on the table's four sides for the viewer at the bottom: returns the markup of the non-empty sides and which sides there are.
   opts: viewer (the seat shown at the bottom, default 0), turn (whose turn: highlights that zone), cls(m), cg (a game-like object whose .colors give the seat
   colours, for the pages that draw in the Luxe seat colours) */
function tableHTML(G,o){
  o=o||{}; var n=G.players.length, v=o.viewer||0, ss=seatSides(n), zones={b:[],l:[],t:[],r:[]};
  for(var j=0;j<n;j++){ var i=(v+j)%n, side=ss.side[j];
    zones[side].push(zoneHTML(G,i,{side:side,me:j===0,act:!G.roundOver&&o.turn===i,turn:o.turn,cls:o.cls,cg:o.cg})); }
  var html="", has={};
  ["t","l","r","b"].forEach(function(sd){ if(zones[sd].length){ has[sd]=zones[sd].length; html+='<div class="tzs '+sd+'" data-side="'+sd+'">'+zones[sd].join("")+'</div>'; } });
  return {html:html,has:has,cnt:ss.cnt,n:n};
}
/* the grid of the table for a screen: mode "tv" (zones round the piles, as the Party TV), "phone" (top, left | right, the piles strip, bottom) or "side" (a
   phone on its side: the same zones, the piles in a column at the right). gridParts gives the three template strings; tableGrid the inline style for a
   page that knows its mode; tableGridVars the same as CSS variables for the phone and the sideways phone at once (the page's CSS picks, so a turned phone needs no redraw) */
function gridParts(t,mode){
  var h=t.has, lr=!!(h.l||h.r), tall=(h.l||0)>1||(h.r||0)>1||t.n>=7, tr, areas, cols;
  if(mode==="tv"){
    if(!lr){ areas='"t" "p" "b"'; cols="minmax(0,1fr)"; tr=(h.t?"minmax(0,1fr)":"0")+" auto "+(h.b?"minmax(0,1fr)":"0"); }
    else { areas=tall?'"l t r" "l p r" "l b r"':'"t t t" "l p r" "b b b"'; cols="minmax(0,1fr) minmax(0,1.5fr) minmax(0,1fr)";   /* the side zones: 29 % of the width each (23 % before: too narrow for two melds on the TV) */
      tr=(h.t?"minmax(0,.8fr)":"0")+" minmax(0,"+(tall?"1.6":"1.3")+"fr) "+(h.b?"minmax(0,.8fr)":"0"); }
  } else if(mode==="side"){
    areas='"t t p" "l r p" "b b p"'; cols="minmax(0,1fr) minmax(0,1fr) auto";
    tr=(h.t?"minmax(0,"+(lr&&!tall?".85":"1")+"fr)":"0")+" "+(lr?"minmax(0,"+(tall?"1.8":"1.5")+"fr)":"0")+" "+(h.b?"minmax(0,"+(lr&&!tall?".85":"1")+"fr)":"0");
  } else {
    areas='"t t" "l r" "p p" "b b"'; cols="minmax(0,1fr) minmax(0,1fr)";
    tr=(h.t?"minmax(0,"+(lr&&!tall?".85":"1")+"fr)":"0")+" "+(lr?"minmax(0,"+(tall?"1.9":"1.5")+"fr)":"0")+" auto "+(h.b?"minmax(0,"+(lr&&!tall?".85":"1")+"fr)":"0");   /* the side zones are only half the width, so they get the height */
  }
  return {a:areas,c:cols,r:tr};
}
function tableGrid(t,mode){ var p=gridParts(t,mode); return "grid-template-areas:"+p.a+";grid-template-columns:"+p.c+";grid-template-rows:"+p.r; }
function tableGridVars(t){ var p=gridParts(t,"phone"), s=gridParts(t,"side"), q=function(x){ return x.replace(/"/g,"'"); };   /* single quotes: the string goes into a style="..." attribute */
  return "--ga-p:"+q(p.a)+";--gc-p:"+p.c+";--gr-p:"+p.r+";--ga-s:"+q(s.a)+";--gc-s:"+s.c+";--gr-s:"+s.r; }
/* after the zones are on screen: give each zone the biggest card size at which its melds and laid-off groups still fit THEIR zone (measured, not guessed). A zone
   with groups that cannot fit at the smallest card size tries tighter group shapes first (class g1: footnote beside the cards, g2: only the card chip and the points,
   g3: only the points, which may also take the cards a fifth under the smallest size; the words stay in the group's aria-label), each over the whole range of card sizes, and only a zone that fits none of them scrolls inside itself
   (its melds stay together). o: max / min card width in rem (default 2.7 / 1.4). The answer is kept per seat on root (key: the zone's size and what it holds), so a
   redraw that only rewrote the markup is fitted again without measuring */
function fitZones(root,o){
  if(!root||!root.querySelectorAll||typeof getComputedStyle==="undefined") return;
  o=o||{}; var rem=parseFloat(getComputedStyle(document.documentElement).fontSize)||16, hi0=Math.floor((o.max||2.7)*rem), lo0=Math.floor((o.min||1.4)*rem);
  var zs=root.querySelectorAll(".tz"), zc=root.__zc||(root.__zc={});
  if(o.fresh) zc=root.__zc={};
  for(var i=0;i<zs.length;i++){
    var z=zs[i], box=z, seat=z.getAttribute("data-seat");
    if(!box.querySelector(".meld,.lo-grp")){ z.style.removeProperty("--mcw"); z.classList.remove("scroll","g1","g2","g3"); continue; }
    if(!z.clientWidth||!z.clientHeight) continue;
    var caps=0, cl=box.querySelectorAll(".lo-txt"); for(var q=0;q<cl.length;q++) caps+=cl[q].textContent.length;   /* the footnotes' length is part of the zone's content; so is the width of the name label (a longer name pushes the first meld onto the next line) */
    var key=[z.clientWidth,z.clientHeight,box.querySelectorAll(".meld").length,box.querySelectorAll(".lo-grp").length,box.querySelectorAll(".pc").length,caps,(box.querySelector(".tzn")||{}).offsetWidth||0,lo0,hi0].join("x"), c=zc[seat];
    var shape=function(t){ ["g1","g2","g3"].forEach(function(x){ z.classList.toggle(x,x===t); }); };
    if(c&&c.k===key){ shape(c.t); z.style.setProperty("--mcw",c.cw+"px"); z.classList.toggle("scroll",c.sc); continue; }
    var fits=function(cw){ z.style.setProperty("--mcw",cw+"px"); return z.scrollHeight<=z.clientHeight&&z.scrollWidth<=z.clientWidth; };
    z.classList.remove("scroll");
    var SH=box.querySelector(".lo-grp")?["","g1","g2","g3"]:[""], res=[], t=0, top=0, pick=null;
    for(t=0;t<SH.length;t++){
      shape(SH[t]); var lo=(t>0&&t===SH.length-1)?Math.floor(lo0*.8):lo0, hi=hi0, b;   /* the last shape may go a little under the smallest card size: better a small card than a scrolled-off one */
      if(fits(hi)) b=hi; else { while(hi-lo>1){ var mid=(lo+hi)>>1; if(fits(mid)) lo=mid; else hi=mid; } b=lo; }
      var ok=fits(b); res.push({t:SH[t],cw:b,ok:ok}); if(ok&&b>top) top=b;
      if(ok&&b>=hi0) break;   /* the biggest cards already: a tighter shape cannot do better */
    }
    /* the first (wordiest) shape whose cards are at least 85 % of the biggest any shape allows: a footnote never costs the zone's cards more than that.
       Nothing fits: the tightest shape at the smallest cards, scrolling */
    for(t=0;t<res.length&&!pick;t++) if(res[t].ok&&res[t].cw>=top*.85) pick=res[t];
    if(!pick) pick=res[res.length-1];
    shape(pick.t); var best=pick.cw, sc=!fits(best); z.classList.toggle("scroll",sc);
    zc[seat]={k:key,cw:best,sc:sc,t:pick.t};
  }
}
/* the order of a hand after the card with this id moves one place (dir -1 left, +1 right) in the order it is shown in; null when it is at that end already */
function moveCard(ids,id,dir){
  var i=ids.indexOf(id), j=i+dir; if(i<0||j<0||j>=ids.length) return null;
  var o=ids.slice(); o.splice(i,1); o.splice(j,0,id); return o;
}
/* the two move buttons (Move left / Move right), as one pair; the page positions the pair under the selected card */
var ARROW_L='<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M15.5 4.5 6.5 12l9 7.5z"/></svg>', ARROW_R='<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M8.5 4.5 17.5 12l-9 7.5z"/></svg>';
function moveBarHTML(){
  return '<button type="button" class="bg-btn bg-btn--secondary hmvb" data-mv="-1" aria-label="Move left" title="Move left">'+ARROW_L+'</button>'+
         '<button type="button" class="bg-btn bg-btn--secondary hmvb" data-mv="1" aria-label="Move right" title="Move right">'+ARROW_R+'</button>';
}
g.Rummy.UI={START_OVER:START_OVER,OLD_START:OLD_START,startOver:startOver,startCfg:startCfg,handChoices:handChoices,SIDE_COUNTS:SIDE_COUNTS,seatSides:seatSides,seatSide:seatSide,fitCw:fitCw,fitZone:fitZone,layGroups:layGroups,boxCards:boxCards,zoneHTML:zoneHTML,tableHTML:tableHTML,tableGrid:tableGrid,tableGridVars:tableGridVars,fitZones:fitZones,moveCard:moveCard,moveBarHTML:moveBarHTML,drawnStyle:drawnStyle,enableDragSort:enableDragSort,COLORS:COLORS,CN:CN,colorOf:colorOf,cardHTML:cardHTML,backHTML:backHTML,meldCardHTML:meldCardHTML,meldHTML:meldHTML,injectCSS:injectCSS,enablePeek:enablePeek,sortHand:sortHand,CSS:CSS};
})(typeof window!=="undefined"?window:globalThis);
