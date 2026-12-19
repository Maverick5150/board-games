/* GOLF - card art (original; no commercial deck's faces or back), for the Party plugin on the TV and on the phones (firestick/games/golf.js, golf-phone.js) and, later, the solo page.
   It BUILDS ON ../crazy8s/cards.js (window.Crazy8s.Cards, load that file first) and fixes what Golf needs:
   - a JOKER face (card ids with id % 54 >= 52: rank 0, "Jo" + a star in the corners, an original jester-hat design in plum and gold; never mistaken for a suit card);
   - NO gold "wild 8": Crazy 8s gives every 8 a gold frame and a faint figure 8 behind its pips. Here an 8 is an ordinary number card (the King scores 0, the Two -2):
     faceHTML() re-uses the Crazy 8s face art for the other cards but removes the figure 8 and never adds the w8 class;
   - the BACK of a face-down card: the same felt-green gold lattice, with a small golf-flag emblem where Crazy 8s has its figure 8 (so the back carries no "8");
   - a COMPACT face (compactHTML): a big rank and a big suit pip, for the many small cards of a Golf table (up to 72 on a TV, 9 per seat); the text is never under the page's
     --fs-micro floor (12 px phone, 21 px TV) and the suit is always a shape as well as a colour;
   - an optional score hint (o.val) on any face: a small number ("-2", "0", "10") in the lower left corner, absolutely positioned so it never moves the layout.
   Card ids are the engine's (golf/engine.js, the same as crazy8s): id = copy*54 + base; base 0..51 = suit*13 + rank-2 (suits S H D C, Ace = 14); base 52 and 53 = the two Jokers of a deck.
   Every size comes from --cw (the card width). Own namespace and prefix: window.Golf.Cards, classes gfc*, sprite ids gf-* (the engine shares window.Golf, this file adds Cards).
   A table card (tableCard) is a face/back pair on a plain 3D wrapper: a flip is ONE rotateY of .gfc-in (transform only).
   API (window.Golf.Cards and module.exports): info, rankLabel, name, faceHTML, faceInner, faceClass, compactHTML, backHTML, tableCard, setFace, suitHTML, pipText, valueText, SUITNAME,
   injectCSS, hasWild8 (a test helper: does this html carry the Crazy 8s gold 8?). */
(function(g){
"use strict";
var GF=g.Golf=g.Golf||{};
var C8=(g.Crazy8s&&g.Crazy8s.Cards)||null;
if(!C8&&typeof module!=="undefined"&&module.exports&&typeof require==="function"){ try{ C8=require("../crazy8s/cards.js"); }catch(e){ C8=null; } }
var SUITS=["S","H","D","C"], RED={H:1,D:1}, SUITNAME={S:"Spades",H:"Hearts",D:"Diamonds",C:"Clubs"};
var GOLD="#c99f5e", GOLDHI="#f0d48a", PLUM="#6b2f85";
function rankLabel(r){ return r===0?"Jo":r===14?"A":r===13?"K":r===12?"Q":r===11?"J":String(r); }
function info(id){
  id=+id; var b=((id%54)+54)%54, jk=b>=52, r=jk?0:2+b%13, s=jk?"J":SUITS[(b/13)|0];
  return {id:id,base:b,copy:Math.floor(id/54),r:r,s:s,joker:jk,red:!!RED[s],label:rankLabel(r)};
}
function name(id){ var c=info(id); return c.joker?"Joker":(({14:"Ace",13:"King",12:"Queen",11:"Jack"})[c.r]||String(c.r))+" of "+SUITNAME[c.s]; }
function valueText(v){ return v>0?String(v):v<0?"-"+(-v):"0"; }
function star(cx,cy,R,r){ var p=[],k,a; for(k=0;k<10;k++){ a=(-90+k*36)*Math.PI/180; var rr=k%2?r:R; p.push((cx+rr*Math.cos(a)).toFixed(1)+" "+(cy+rr*Math.sin(a)).toFixed(1)); } return "M"+p.join("L")+"Z"; }
var SPRITE='<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false" style="position:absolute;width:0;height:0;overflow:hidden"><defs>'+
 '<symbol id="gf-S" viewBox="0 0 100 100"><path fill="currentColor" d="M50 5C50 5 13 38 13 62C13 76 24 85 36 85C42 85 47 82 49 79C48 89 44 94 35 97H65C56 94 52 89 51 79C53 82 58 85 64 85C76 85 87 76 87 62C87 38 50 5 50 5Z"/></symbol>'+
 '<symbol id="gf-H" viewBox="0 0 100 100"><path fill="currentColor" d="M50 94C19 68 7 49 7 32C7 17 18 7 31 7C40 7 47 12 50 20C53 12 60 7 69 7C82 7 93 17 93 32C93 49 81 68 50 94Z"/></symbol>'+
 '<symbol id="gf-D" viewBox="0 0 100 100"><path fill="currentColor" d="M50 3C60 22 76 38 90 50C76 62 60 78 50 97C40 78 24 62 10 50C24 38 40 22 50 3Z"/></symbol>'+
 '<symbol id="gf-C" viewBox="0 0 100 100"><g fill="currentColor"><circle cx="50" cy="27" r="21"/><circle cx="27" cy="62" r="21"/><circle cx="73" cy="62" r="21"/><path d="M50 50C50 72 46 85 37 96H63C54 85 50 72 50 50Z"/></g></symbol>'+
 '<symbol id="gf-J" viewBox="0 0 100 100"><path fill="currentColor" d="'+star(50,54,46,19)+'"/><circle cx="50" cy="54" r="9" fill="'+GOLDHI+'"/></symbol>'+
 /* the back's emblem: a pennant on a pole standing in a hole (no 8, no brand) */
 '<symbol id="gf-flag" viewBox="0 0 100 100"><g fill="currentColor"><rect x="45" y="12" width="6" height="68" rx="2"/><path d="M51 12L86 26L51 42Z"/><ellipse cx="48" cy="84" rx="26" ry="8"/></g></symbol>'+
 '</defs></svg>';
function pip(s,x,y,w){ var h=w/2; return '<use href="#gf-'+s+'" x="'+(x-h)+'" y="'+(y-h)+'" width="'+w+'" height="'+w+'"/>'; }
/* the Joker's art (viewBox 100 x 142): a jester's cap with three bells over a plum and gold band, a star above; shapes only (no text, so no tiny text on a TV) */
function jokerArt(){
  return '<svg class="gfc-art" viewBox="0 0 100 142" aria-hidden="true" focusable="false"><g>'+
    '<path d="M26 98Q10 74 15 48Q36 62 45 98Z" fill="'+PLUM+'"/><path d="M55 98Q64 62 85 48Q90 74 74 98Z" fill="'+PLUM+'"/><path d="M37 98Q40 58 50 30Q60 58 63 98Z" fill="'+GOLD+'"/>'+
    '<circle cx="15" cy="46" r="6.5" fill="'+GOLDHI+'"/><circle cx="50" cy="28" r="6.5" fill="'+GOLDHI+'"/><circle cx="85" cy="46" r="6.5" fill="'+GOLDHI+'"/>'+
    '<rect x="22" y="96" width="56" height="14" rx="3.5" fill="'+PLUM+'"/><rect x="22" y="96" width="56" height="14" rx="3.5" fill="none" stroke="'+GOLD+'" stroke-width="1.6"/>'+
    '<g fill="'+GOLDHI+'"><circle cx="34" cy="103" r="2.6"/><circle cx="50" cy="103" r="2.6"/><circle cx="66" cy="103" r="2.6"/></g>'+
    '<path d="'+star(50,126,11,4.6)+'" fill="'+GOLD+'"/></g></svg>';
}
function corner(c,k){
  return '<i class="'+k+'"><b>'+c.label+'</b><svg class="c8-pp" viewBox="0 0 100 100" aria-hidden="true" focusable="false"><use href="#gf-'+c.s+'"/></svg></i>';
}
/* the inside of a full face (corners + art). Suit cards re-use the Crazy 8s art with its figure 8 taken out; the Joker has its own. */
function faceInner(id){
  var c=info(id);
  if(c.joker) return corner(c,"tl")+corner(c,"tr")+jokerArt();
  var inner=C8&&C8.faceInner?C8.faceInner(c.base):corner(c,"tl")+corner(c,"tr");
  return inner.replace(/<use href="#c8-8"[^>]*>/g,"");
}
function faceClass(id){ var c=info(id); return "c8f gfc-f"+(c.red?" red":"")+(c.joker?" gfc-jk":""); }
function hint(o){ return (o&&o.val!=null)?'<em class="gfc-v" aria-hidden="true">'+valueText(o.val)+'</em>':""; }
function faceHTML(id,o){ o=o||{}; return '<div class="'+faceClass(id)+(o.cls?" "+o.cls:"")+'" data-id="'+id+'"'+(o.attrs?" "+o.attrs:"")+'>'+faceInner(id)+hint(o)+'</div>'; }
/* a compact face: a big rank (top left) and a big suit pip (lower right); the index text is max(--fs-micro, .42 * the card's width) */
function compactHTML(id,o){
  o=o||{}; var c=info(id);
  return '<div class="gfc gfc-k'+(c.red?" red":"")+(c.joker?" gfc-jk":"")+(o.cls?" "+o.cls:"")+'" data-id="'+id+'"'+(o.attrs?" "+o.attrs:"")+'><b class="gfc-r">'+c.label+'</b><svg class="gfc-s" viewBox="0 0 100 100" aria-hidden="true" focusable="false"><use href="#gf-'+c.s+'"/></svg>'+hint(o)+'</div>';
}
function backHTML(o){ o=o||{}; return '<div class="c8f c8-back gfc-back'+(o.cls?" "+o.cls:"")+'"'+(o.attrs?" "+o.attrs:"")+'><svg class="c8-em gfc-em" viewBox="0 0 100 100" aria-hidden="true" focusable="false"><use href="#gf-flag"/></svg></div>'; }
function faceFor(id,o){ return (o&&o.compact)?compactHTML(id,o):faceHTML(id,o); }
/* a table card: <div class="gfcard [is-up]"><div class="gfc-in"><face class="gfc-face"/><back class="gfc-bk"/></div></div>. id null = a face that is not known (blank) */
function tableCard(id,up,compact){
  var d=document.createElement("div"); d.className="gfcard"+(up?" is-up":""); if(compact) d.setAttribute("data-k","1");
  d.innerHTML='<div class="gfc-in">'+(id!=null?faceFor(id,{compact:compact,cls:"gfc-face"}):'<div class="c8f gfc-blank gfc-face"></div>')+backHTML({cls:"gfc-bk"})+'</div>';
  if(id!=null) d.setAttribute("data-id",id);
  return d;
}
function setFace(card,id){
  var f=card.querySelector(".gfc-face"); if(!f) return; var cp=card.getAttribute("data-k")==="1", t=document.createElement("div");
  t.innerHTML=faceFor(id,{compact:cp,cls:"gfc-face"}); f.replaceWith(t.firstChild); card.setAttribute("data-id",id);
}
var SYMS={"♠":"S","♥":"H","♦":"D","♣":"C"};
function pipHTML(s){ return '<svg class="gfc-ipip'+(RED[s]?" red":"")+'" viewBox="0 0 100 100" role="img" aria-label="'+SUITNAME[s].toLowerCase()+'"><use href="#gf-'+s+'"/></svg>'; }
/* suit symbols in log text become the sprite's pips (the font subsets have no suit glyphs) */
function pipText(html){ return String(html).replace(/[♠♥♦♣]/g,function(ch){ return pipHTML(SYMS[ch]); }); }
function suitHTML(x,o){ o=o||{}; var s=SUITS[x]; return pipHTML(s)+(o.word===false?"":'<span>'+SUITNAME[s]+'</span>'); }
function hasWild8(html){ return /\bw8\b|#c8-8|c8-8"/.test(String(html)); }
var CW='var(--cw,64px)', FM='var(--fs-micro,12px)', FD='var(--font-display,"DM Serif Display",Georgia,serif)';
var CSS=[
".gfc{position:relative;display:block;flex:none;width:"+CW+";height:calc("+CW+"*1.42);border-radius:calc("+CW+"*.115);color:#1d2142;box-sizing:border-box;overflow:hidden;"+
  "background:radial-gradient(95% 70% at 50% 14%,var(--paper-50,#fbf6ea) 0%,var(--paper-100,#f1e8d4) 62%,var(--paper-200,#e5d9bf) 100%);border:1px solid #a89570;"+
  "box-shadow:inset 0 0 0 calc("+CW+"*.035) var(--paper-50,#fbf6ea),inset 0 0 0 calc("+CW+"*.035 + 1px) rgba(107,81,36,.4),0 2px 5px #0009}",
".gfc.red{color:#b3263a}.gfc.gfc-jk,.c8f.gfc-jk{color:"+PLUM+"}",
".gfc-r{position:absolute;left:calc("+CW+"*.1);top:calc("+CW+"*.03);font:400 max("+FM+",calc("+CW+"*.44))/1 "+FD+";letter-spacing:-.03em;font-variant-numeric:lining-nums;pointer-events:none}",
".gfc-s{position:absolute;right:calc("+CW+"*.08);bottom:calc("+CW+"*.07);width:calc("+CW+"*.52);height:calc("+CW+"*.52);fill:currentColor;pointer-events:none}",
".gfc-v{position:absolute;left:calc("+CW+"*.09);bottom:calc("+CW+"*.05);font:700 max("+FM+",calc("+CW+"*.2))/1 var(--font-ui,system-ui,sans-serif);font-style:normal;color:rgba(29,33,66,.72);pointer-events:none}",
".c8f.gfc-f .gfc-v{left:calc("+CW+"*.09);bottom:calc("+CW+"*.05)}",
".gfc-art{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}",
".c8f.gfc-jk .tl b,.c8f.gfc-jk .tr b{font-size:max("+FM+",calc("+CW+"*.26))}",
".gfc-blank{background:var(--paper-100,#f1e8d4)}",
".gfc-ipip{display:inline-block;width:.85em;height:.85em;margin:0 .05em;vertical-align:-.08em;fill:currentColor;color:var(--text-1,#f6efe0)}",
".gfc-ipip.red{color:#ff8a98}",
".gfcard{position:absolute;left:0;top:0;width:"+CW+";height:calc("+CW+"*1.42);perspective:calc("+CW+"*7);will-change:transform;pointer-events:none}",
".gfc-in{position:relative;width:100%;height:100%;transform-style:preserve-3d;transform:rotateY(180deg)}",
".gfcard.is-up .gfc-in{transform:none}",
".gfc-in > .c8f,.gfc-in > .gfc{position:absolute;left:0;top:0;width:100%;height:100%;backface-visibility:hidden;-webkit-backface-visibility:hidden}",
".gfc-in > .gfc-bk{transform:rotateY(180deg)}"
].join("\n");
function injectCSS(){
  if(typeof document==="undefined") return;
  if(C8&&C8.injectCSS) C8.injectCSS();
  if(document.getElementById("gfCardCss")) return;
  var s=document.createElement("style"); s.id="gfCardCss"; s.textContent=CSS; document.head.appendChild(s);
  var d=document.createElement("div"); d.id="gfCardSprite"; d.setAttribute("aria-hidden","true"); d.style.cssText="position:absolute;width:0;height:0;overflow:hidden"; d.innerHTML=SPRITE;
  (document.body||document.documentElement).insertBefore(d,(document.body||document.documentElement).firstChild);
}
GF.Cards={info:info,rankLabel:rankLabel,name:name,faceHTML:faceHTML,faceInner:faceInner,faceClass:faceClass,compactHTML:compactHTML,backHTML:backHTML,tableCard:tableCard,setFace:setFace,suitHTML:suitHTML,pipText:pipText,valueText:valueText,
  SUITNAME:SUITNAME,injectCSS:injectCSS,hasWild8:hasWild8,CSS:CSS,SPRITE:SPRITE};
if(typeof module!=="undefined"&&module.exports) module.exports=GF.Cards;
})(typeof window!=="undefined"?window:globalThis);
