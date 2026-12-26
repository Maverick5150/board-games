/* Motocross War: THE PICTURE OF A PLACE (number 35 of his list; the CEO, 2026-12-26: "When you're selecting the year or the supercross or motocross, the picture of the track should be incredible."):
   a real picture of the game's own 3D world at that venue (shot with the game's best picture tier, golden light, the crowd and the real field of a real round of that place on its first turn),
   a webp of about 960x540 in mxwar/places/<key>.webp. Shared by the solo page and the Party TV: the season card, the year list, the race card and the race list.   MXWar.PlacePic
     PlacePic.key(series, round) -> "sx-angel-stadium"      PlacePic.has(key) -> true when that picture exists      PlacePic.img(series, round, alt) -> an <img> or null
     PlacePic.season(D) -> the picture of the season's first round that has one (a round object) or null      PlacePic.fill(el, D, round) -> puts the picture into el (the first round with a picture when round is left out)
     PlacePic.over(el, D, round) -> the picture under the <b> of a thumbnail      PlacePic.card(btn, D, round) -> the picture as the last row of a .mx-scard      PlacePic.src(series, round) -> its address or "" */
(function(g){
"use strict";
var MX=g.MXWar=g.MXWar||{};
var HAVE={"mx-high-point-raceway":1,"mx-redbud-mx":1,"mx-unadilla-mx":1,"mx-washougal-mx-park":1,"sx-anaheim-stadium":1,"sx-angel-stadium":1,"sx-astrodome":1,"sx-at-t-stadium":1,"sx-bank-one-ballpark":1,"sx-centurylink-field":1,"sx-chase-field":1,"sx-daytona-international-speedway":1,"sx-dome-at-americas-center":1,"sx-edward-jones-dome":1,"sx-georgia-dome":1,"sx-giants-stadium":1,"sx-kingdome":1,"sx-los-angeles-memorial-coliseum":1,"sx-lucas-oil-stadium":1,"sx-memorial-stadium":1,"sx-metlife-stadium":1,"sx-nrg-stadium":1,"sx-oakland-alameda-county-coliseum":1,"sx-petco-park":1,"sx-qualcomm-stadium":1,"sx-qwest-field":1,"sx-rice-eccles-stadium":1,"sx-rogers-centre":1,"sx-rose-bowl":1,"sx-sam-boyd-stadium":1,"sx-silverdome":1,"sx-spartan-stadium":1,"sx-state-farm-stadium":1,"sx-sun-devil-stadium":1,"sx-tampa-stadium":1,"sx-texas-stadium":1,"sx-trans-world-dome":1};
var BASE=(function(){ try{ var s=g.document&&document.currentScript&&document.currentScript.src; return s?s.replace(/[^\/]*$/,""):""; }catch(e){ return ""; } })();
function slug(s){ return String(s).toLowerCase().replace(/['\u2019]/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,""); }
function key(series,r){ var nm=r&&(r.venue||r.city||r.name); return nm?series+"-"+slug(nm):""; }
function has(k){ return !!(k&&HAVE[k]); }
function img(series,r,alt){ var k=key(series,r); if(!has(k)||!g.document) return null; var e=g.document.createElement("img"); e.src=BASE+"places/"+k+".webp"; e.alt=alt||""; e.decoding="async"; e.draggable=false; e.style.cssText="display:block;width:100%;height:100%;object-fit:cover"; return e; }
function pick(D){ var L=D&&D.rounds||[]; for(var i=0;i<L.length;i++) if(has(key(D.series,L[i]))) return L[i]; return null; }
function src(series,r){ var k=key(series,r); return has(k)?BASE+"places/"+k+".webp":""; }
function over(el,D,r){ if(!el||!D) return false; r=r||pick(D); var e=r&&img(D.series,r,""); if(!e) return false; e.style.cssText="position:absolute;inset:0;width:100%;height:100%;object-fit:cover"; e.setAttribute("aria-hidden","true"); var b=el.querySelector("b"); if(b) el.insertBefore(e,b); else el.appendChild(e); return true; }
function card(btn,D,r){ if(!btn||!D) return false; r=r||pick(D); var e=r&&img(D.series,r,(r.venue||r.city||"")+" in the game"); if(!e) return false; var o=btn.querySelector(".mx-scard__pic"); if(o) o.parentNode.removeChild(o); var w=g.document.createElement("span"); w.className="mx-scard__pic"; w.appendChild(e); btn.appendChild(w); return true; }
function fill(el,D,r){ if(!el||!D) return false; r=r||pick(D); var e=r&&img(D.series,r,(r.venue||r.city||"")+" in the game"); if(!e) return false; el.innerHTML=""; el.appendChild(e); if(el.parentNode&&el.parentNode.classList) el.parentNode.classList.add("has-pic"); return true; }
MX.PlacePic={key:key,has:has,img:img,src:src,season:pick,fill:fill,over:over,card:card,HAVE:HAVE};
if(typeof module!=="undefined"&&module.exports) module.exports=MX.PlacePic;
})(typeof window!=="undefined"?window:globalThis);
