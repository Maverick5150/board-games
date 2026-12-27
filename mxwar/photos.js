/* MOTOCROSS WAR - THE LOOK BACK'S PICTURES (number 14, helper 14-pre; the CEO's pre-race show "discusses and shows highlights of the previous race").
   While the post-race show plays a moment at its best the page asks the view for a still (V.photo(): JPEG 960x540 (never more than the picture itself has), ~110 KB, taken after a rendered frame without a stall) and keeps it here: in memory and in a small store of
   its own beside the save (localStorage "bg_mxwar_photos"; the last race's three or four, older ones dropped), so a season continued tomorrow still has them. The pre-race show of the next place shows them with a slow push-in
   and a lower third ("Last week at RedBud"). Nothing here touches the race or the save.
     MXWar.Photos.begin({key, venue, label, year})        a new race's set starts (the older set is dropped when its first picture is kept)
     MXWar.Photos.keep({src, who, k, cap})                one picture (src = dataURL); at most 4 a race (a 5th replaces the weakest kind only when k==="finish")
     MXWar.Photos.last() -> {key, venue, label, year, items:[{src,who,k,cap}]} | null
     MXWar.Photos.grab(V, meta) -> Promise(bool)          V.photo() + keep, in one call (meta = {who, k, cap})
     MXWar.Photos.show(el, item, ms, head)                fills el with the picture (push-in over ms) and the lower third; head = "Last week at RedBud"
     MXWar.Photos.clear() */
(function(g){
"use strict";
var MX=g.MXWar=g.MXWar||{}, doc=g.document, KEY="bg_mxwar_photos", MAXN=4, CSSID="mxPhotosCss", cur=null, loaded=false;
var CSS=[".mxph{position:absolute;left:0;top:0;right:0;bottom:0;overflow:hidden;background:#000}",
".mxph img{position:absolute;left:0;top:0;width:100%;height:100%;object-fit:cover;transform-origin:var(--ox,50%) var(--oy,55%)}",
".mxph-lt{position:absolute;left:0;bottom:11.5vh;display:flex;flex-direction:column;font-family:'MXW Barlow Condensed','Barlow Condensed','Arial Narrow',Arial,sans-serif;text-transform:uppercase;white-space:nowrap}",
".mxph-lt b{background:rgba(255,255,255,.96);color:#0b1020;font-weight:800;font-size:6vh;padding:1.1vh 3vh .9vh}",
".mxph-lt i{font-style:normal;background:#d4111c;color:#fff;font-weight:700;font-size:3.8vh;padding:.9vh 3vh}"].join("\n");
function css(){ if(!doc||doc.getElementById(CSSID)) return; var s=doc.createElement("style"); s.id=CSSID; s.textContent=CSS; doc.head.appendChild(s); }
function esc(s){ return String(s==null?"":s).replace(/[&<>"]/g,function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]; }); }
function load(){ if(loaded) return; loaded=true; try{ var t=g.localStorage&&g.localStorage.getItem(KEY); if(t){ var o=JSON.parse(t); if(o&&o.items) cur=o; } }catch(e){ cur=null; } }
function store(){ try{ if(!g.localStorage) return; if(!cur){ g.localStorage.removeItem(KEY); return; } var js=JSON.stringify(cur); while(js.length>760000&&cur.items.length>1){ cur.items.pop(); js=JSON.stringify(cur); }   /* (the stills are sharp, 960x540: the store keeps under about 0.75 MB, never at the cost of the save) */ g.localStorage.setItem(KEY,js); }catch(e){ try{ if(cur&&cur.items.length>1){ cur.items.pop(); g.localStorage.setItem(KEY,JSON.stringify(cur)); } }catch(x){} } }
var pend=null;
function begin(m){ load(); m=m||{}; pend={key:m.key||"",venue:m.venue||"",label:m.label||"",year:m.year||null,items:[]}; if(cur&&cur.key===pend.key&&pend.key){ pend=cur; } }
function keep(it){ load(); if(!it||!it.src) return false; if(!pend) pend={key:"",venue:"",label:"",year:null,items:[]};
  var a=pend.items; if(a.length>=MAXN){ if(it.k!=="finish") return false; var w=-1,i; for(i=a.length-1;i>=0;i--) if(a[i].k!=="finish"){ w=i; break; } if(w<0) return false; a.splice(w,1); }
  a.push({src:it.src,who:it.who||"",k:it.k||"",cap:it.cap||""}); cur=pend; store(); return true; }
function last(){ load(); return cur&&cur.items&&cur.items.length?cur:null; }
/* a still that is black, or nearly one colour (a lost frame, an empty sky), is never kept: it is looked at (a 32x18 copy: its brightness and its spread) before it goes in */
function goodStill(src){ return new Promise(function(res){ try{ var im=new g.Image(); im.onload=function(){ try{ var c=doc.createElement("canvas"); c.width=32; c.height=18; var x=c.getContext("2d"); x.drawImage(im,0,0,32,18); var d=x.getImageData(0,0,32,18).data, n=576, s=0, s2=0, i; for(i=0;i<d.length;i+=4){ var l=(d[i]*0.3+d[i+1]*0.59+d[i+2]*0.11)/255; s+=l; s2+=l*l; } var m=s/n, sd=Math.sqrt(Math.max(0,s2/n-m*m)); res(m>0.07&&sd>0.045); }catch(e){ res(true); } }; im.onerror=function(){ res(false); }; im.src=src; }catch(e){ res(true); } }); }
function grab(V,meta){ if(!V||!V.photo) return Promise.resolve(false); return V.photo({w:960,h:540,q:0.76}).then(function(src){ if(!src) return false; var m=meta||{}; return goodStill(src).then(function(ok){ return ok?keep({src:src,who:m.who,k:m.k,cap:m.cap}):false; }); },function(){ return false; }); }
function show(el,it,ms,head){ if(!el||!it) return; css(); var p=last(), where=head||(p&&p.venue?"Last week at "+p.venue:"Last race"); ms=ms||3000;
  el.innerHTML='<div class="mxph"><img alt="" src="'+it.src+'"><div class="mxph-lt"><b>'+esc(it.who||it.cap||"")+'</b><i>'+esc(it.who&&it.cap?it.cap+" · "+where:where)+'</i></div></div>';
  var im=el.querySelector("img"); if(im&&im.animate){ try{ im.animate([{transform:"scale(1.0)"},{transform:"scale(1.13)"}],{duration:ms+600,easing:"linear",fill:"forwards"}); }catch(e){} } }
function clear(){ cur=null; pend=null; loaded=true; store(); }
MX.Photos={begin:begin,keep:keep,last:last,grab:grab,show:show,clear:clear,css:CSS};
})(typeof window!=="undefined"?window:this);
