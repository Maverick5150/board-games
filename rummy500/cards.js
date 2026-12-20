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
/* a meld, with its owner's colour. A card laid off by someone ELSE gets a ring in that player's colour, and a tag under the cards says who
   laid how many points: "Ann +10" (they score it), or "Ann > Bob +10" when the house rule gives the points to the meld's owner */
function esc(s){ return String(s==null?"":s).replace(/[&<>"]/g,function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]; }); }
function shortName(n){ n=String(n==null?"":n); return n.length>9?n.slice(0,8)+"…":n; }
function meldHTML(m,G,o){
  o=o||{};
  var col=colorOf(G,m.owner), lays={}, order=[];
  m.cards.forEach(function(e){
    if(e.lay==null||e.lay===m.owner||!G.players[e.lay]) return;
    var d=lays[e.lay]; if(!d){ d=lays[e.lay]={p:e.lay,pts:0,to:e.by}; order.push(e.lay); }
    d.pts+=R.meldCardValue(G.o,e,m.kind)*(e.dbl?2:1);
  });
  var inner=m.cards.map(function(e){ return meldCardHTML(e,{lay:(e.lay!=null&&e.lay!==m.owner&&G.players[e.lay])?colorOf(G,e.lay):null}); }).join("");
  var tags=order.map(function(p){
    var d=lays[p], cr=(d.to!=null&&d.to!==p&&G.players[d.to])?' &gt; '+esc(shortName(G.players[d.to].name)):"";
    return '<span class="lopill" data-lay="'+p+'" data-credit="'+d.to+'" style="--lc:'+colorOf(G,p)+'">'+esc(shortName(G.players[p].name))+cr+' +'+d.pts+'</span>';
  }).join("");
  return '<div class="meld'+(tags?" has-lo":"")+(o.cls?" "+o.cls:"")+'" data-m="'+m.id+'" style="--oc:'+col+'">'+(tags?'<div class="mc">'+inner+'</div><div class="lotags">'+tags+'</div>':inner)+'</div>';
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
".meld.has-lo{flex-direction:column;align-items:flex-start}.meld .mc{display:flex;align-items:center}",
".pc.lay{box-shadow:inset 0 0 0 calc("+CW+"*.035) var(--paper-50,#fbf6ea),0 0 0 max(2px,calc("+CW+"*.07)) var(--lc,#fff),0 2px 5px #0009}",
".lotags{display:flex;flex-wrap:wrap;gap:3px;margin-top:3px}",
".lopill{display:inline-block;white-space:nowrap;padding:0 .5em;border-radius:99px;background:var(--lc,#888);color:#10142a;font:800 max(11px,calc("+CW+"*.36))/1.35 "+FU+"}",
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
".tz .lotags{margin-top:2px;gap:2px}",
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
   Version presets themselves (engine.js) are untouched, and every other Version starts with no overrides. */
var START_OVER={jokers:0,cardValues:"five",deepestNewMeld:true,goOutNeedsDiscard:true,mustGoOut:true,minNat:2,handSize:7};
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
/* the biggest card width (in vh) at which a player's melds fit their zone (w x h in vh); greedy row packing, the same as the wrapping flex row (the Party TV table) */
function fitCw(melds,w,h){
  for(var cw=7.6;cw>=3.2;cw-=.2){
    var rows=1,x=0,rowH=cw*1.42+2.6, avail=h-3.4;
    for(var i=0;i<melds.length;i++){
      var mw=cw*(1+.6*(melds[i].cards.length-1))+2.4+(melds[i].lo?Math.max(0,5-cw*.6*melds[i].cards.length):0);
      if(x>0&&x+mw>w){ rows++; x=0; } x+=mw;
    }
    if(rows*(rowH+(melds.some(function(m){ return m.lo; })?2.8:0))<=avail) return Math.round(cw*10)/10;
  }
  return 3.2;
}
/* one player's zone: the owner's colour and name, ONLY the owner's melds (a laid-off card stays on the meld it grew, in its owner's zone). opts: side, me
   (the viewer's own zone, which also gets the slot for the table's Meld button), act (their turn), cls(m) (extra meld classes), style */
function zoneHTML(G,i,o){
  o=o||{}; var cg=o.cg||G, q=G.players[i], col=colorOf(cg,i), ms=G.melds.filter(function(m){ return m.owner===i; });
  return '<div class="tz'+(o.act?" act":"")+(o.me?" me":"")+'" data-seat="'+i+'" data-side="'+o.side+'" style="--c:'+col+(o.style?";"+o.style:"")+'"><span class="tzn"><span class="rd" style="background:'+col+'"></span><span class="nm">'+esc(q.name)+'</span></span>'+
    '<div class="tzm">'+(ms.length?ms.map(function(m){ return meldHTML(m,cg,{cls:o.cls?o.cls(m):""}); }).join(""):'<span class="empty">no melds</span>')+'</div>'+(o.me?'<span class="tzact" id="tzAct"></span>':"")+'</div>';
}
/* every zone, grouped on the table's four sides for the viewer at the bottom: returns the markup of the non-empty sides and which sides there are.
   opts: viewer (the seat shown at the bottom, default 0), turn (whose turn: highlights that zone), cls(m), cg (a game-like object whose .colors give the seat
   colours, for the pages that draw in the Luxe seat colours) */
function tableHTML(G,o){
  o=o||{}; var n=G.players.length, v=o.viewer||0, ss=seatSides(n), zones={b:[],l:[],t:[],r:[]};
  for(var j=0;j<n;j++){ var i=(v+j)%n, side=ss.side[j];
    zones[side].push(zoneHTML(G,i,{side:side,me:j===0,act:!G.roundOver&&o.turn===i,cls:o.cls,cg:o.cg})); }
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
    else { areas=tall?'"l t r" "l p r" "l b r"':'"t t t" "l p r" "b b b"'; cols="minmax(0,.8fr) minmax(0,1.9fr) minmax(0,.8fr)";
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
/* after the zones are on screen: give each zone the biggest card size at which its melds still fit THEIR zone (measured, not guessed). A zone that cannot
   fit even at the smallest size scrolls inside itself (its melds stay together). o: max / min card width in rem (default 2.7 / 1.4). The answer is kept per
   seat on root (key: the zone's size and what it holds), so a redraw that only rewrote the markup is fitted again without measuring */
function fitZones(root,o){
  if(!root||!root.querySelectorAll||typeof getComputedStyle==="undefined") return;
  o=o||{}; var rem=parseFloat(getComputedStyle(document.documentElement).fontSize)||16, hi0=Math.floor((o.max||2.7)*rem), lo0=Math.floor((o.min||1.4)*rem);
  var zs=root.querySelectorAll(".tz"), zc=root.__zc||(root.__zc={});
  if(o.fresh) zc=root.__zc={};
  for(var i=0;i<zs.length;i++){
    var z=zs[i], box=z, seat=z.getAttribute("data-seat");
    if(!box.querySelector(".meld")){ z.style.removeProperty("--mcw"); z.classList.remove("scroll"); continue; }
    if(!z.clientWidth||!z.clientHeight) continue;
    var key=[z.clientWidth,z.clientHeight,box.querySelectorAll(".meld").length,box.querySelectorAll(".pc").length,box.querySelectorAll(".lopill").length,lo0,hi0].join("x"), c=zc[seat];
    if(c&&c.k===key){ z.style.setProperty("--mcw",c.cw+"px"); z.classList.toggle("scroll",c.sc); continue; }
    var fits=function(cw){ z.style.setProperty("--mcw",cw+"px"); return z.scrollHeight<=z.clientHeight&&z.scrollWidth<=z.clientWidth; };
    z.classList.remove("scroll");
    var lo=lo0, hi=hi0, best=lo0;
    if(fits(hi)) best=hi; else { while(hi-lo>1){ var mid=(lo+hi)>>1; if(fits(mid)) lo=mid; else hi=mid; } best=lo; }
    var sc=!fits(best); z.classList.toggle("scroll",sc);
    zc[seat]={k:key,cw:best,sc:sc};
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
g.Rummy.UI={START_OVER:START_OVER,startOver:startOver,startCfg:startCfg,handChoices:handChoices,SIDE_COUNTS:SIDE_COUNTS,seatSides:seatSides,seatSide:seatSide,fitCw:fitCw,zoneHTML:zoneHTML,tableHTML:tableHTML,tableGrid:tableGrid,tableGridVars:tableGridVars,fitZones:fitZones,moveCard:moveCard,moveBarHTML:moveBarHTML,drawnStyle:drawnStyle,enableDragSort:enableDragSort,COLORS:COLORS,CN:CN,colorOf:colorOf,cardHTML:cardHTML,backHTML:backHTML,meldCardHTML:meldCardHTML,meldHTML:meldHTML,injectCSS:injectCSS,enablePeek:enablePeek,sortHand:sortHand,CSS:CSS};
})(typeof window!=="undefined"?window:globalThis);
