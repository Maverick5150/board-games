/* MOTOCROSS WAR - THE PICTURES BEHIND THE PRE-RACE SHOW (number 14, helper 14-pre): glue between show-ui.js and the view's V.pre (r3d-preshow.js).
   MXWar.ShowPics.seg(V, G, api, seg, el) -> true when the 3D picture is on behind this segment (the words then sit as a lower third on a see-through card: class "is-3d" on the show's root), false = the dark card stays.
   MXWar.ShowPics.off(V) ends the pictures (the gate shot returns). Nothing here touches the race. */
(function(g){
"use strict";
var MX=g.MXWar=g.MXWar||{}, doc=g.document, CSSID="mxShowPicsCss";
var CSS=[
".mxs.is-3d .mxs-bg{background:linear-gradient(180deg,rgba(0,0,0,.35) 0%,rgba(0,0,0,0) 22%,rgba(0,0,0,0) 52%,rgba(0,0,0,.78) 100%)}",
".mxs.is-3d .mxs-main{top:auto;bottom:11vh;left:4vh;right:4vh}",
".mxs.is-3d .mxs-eye{display:inline-block;background:#d4111c;color:#fff;padding:.6vh 1.8vh;font-size:3vh;margin-bottom:1vh}",
".mxs.is-3d .mxs-big,.mxs.is-3d .mxs-big.is-mid{font-size:8vh;line-height:1.02}",
".mxs.is-3d .mxs-small{margin-top:1vh;font-size:3.6vh}",
".mxs.is-3d .mxs-tag{display:none}",
".mxs.is-3d .mxs-hint{bottom:2.2vh}",
"@media (max-aspect-ratio:1/1){.mxs.is-3d .mxs-hint{bottom:auto;top:10vh}.mxs .mxs-cap{white-space:normal;max-width:94vw;font-size:2.3vh;overflow:visible}}"   /* (audit: on a phone the hint sat on the announcer's line) */
].join("\n");
function css(){ if(!doc||doc.getElementById(CSSID)) return; var s=doc.createElement("style"); s.id=CSSID; s.textContent=CSS; doc.head.appendChild(s); }
function hv(s){ var h=2166136261; for(var i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,16777619)>>>0; } return h%7; }
function seatOf(api,G,id){ var r=(api&&api.race)||(G&&G.race); if(!r||!r.r) return -1; for(var s=0;s<r.r.length;s++) if(r.r[s].id===id) return s; return -1; }
function seg(V,G,api,sg,el){
  try{
    if(!V||!V.pre||!V.preInfo||!el) return false; css();
    var spec=null, ms=sg.ms||4000;
    if(sg.k==="title") spec={k:"venue",ms:ms,scene:sg.scene||"air",seed:String(sg.big||"")+"|"+(G&&G.year)+"|"+(G&&G.ri),v:hv(String(sg.big||"")+(G&&G.ri)+(sg.scene||""))};
    else if(sg.k==="spot"){ var seats=[], i; for(i=0;sg.ids&&i<sg.ids.length;i++){ var s=seatOf(api,G,sg.ids[i]); if(s>=0) seats.push(s); }
      if(sg.cam==="venue") spec={k:"venue",ms:ms,scene:sg.scene||"air",seed:String(sg.big||"")+"|"+(G&&G.year)+"|"+(G&&G.ri)+"|2",v:hv(String(sg.big||"")+(G&&G.ri)+(sg.scene||"")+"2")}; else if(sg.cam==="crowd") spec={k:"crowd",ms:ms}; else if(sg.cam==="gate"||!seats.length&&sg.cam==="gate") spec={k:"gate",ms:ms}; else if(sg.cam==="pair"&&seats.length>1) spec={k:"pair",seats:seats,ms:ms}; else if(seats.length) spec={k:"rider",seats:seats,ms:ms}; else spec={k:"venue",ms:ms}; }
    if(PRE){ PRE=false; try{ V.interviewStop(); }catch(e){} }
    if(spec&&spec.k==="rider"&&spec.seats.length===1&&!PRE_DONE&&V.interview&&(MX.ShowLook||{}).pits!==false){   /* (the programme: the first rider of the show at his pit, earlier in the day; the interview's own set and wide lens, no microphone) */
      PRE_DONE=true; try{ V.preStop(); }catch(e){} var r=null; try{ r=V.interview({seat:spec.seats[0],shot:"wide",quiet:true,id:"pre|"+spec.seats[0],len:30}); }catch(e){ r=false; }
      if(r!==false){ PRE=true; el.classList.add("is-3d"); MX.ShowPics.last={k:"pits",seats:spec.seats,ids:sg.ids||null,on:true}; return true; } }
    if(!spec) return false; if(sg.cv) spec.v=sg.cv|0;
    var p=V.pre(spec); if(p&&p.then) p.then(function(){},function(){});
    var on=!!V.preInfo(); el.classList.toggle("is-3d",on); MX.ShowPics.last={k:spec.k,seats:spec.seats||null,ids:sg.ids||null,on:on,mode:V.preInfo&&V.preInfo(),dbg:V.preDbg?V.preDbg():null}; return on;
  }catch(e){ return false; }
}
/* the programme after the race (2026-12-27): behind a table (who goes through, the points) the winner stands at his team's pit, the interview's own set and close lens with no
   microphone (V.interview quiet: r3d-interview.js, r3d-pits.js); a clip or the end of the show ends it. -> true when the pits are behind this segment (class "is-pits") */
var PITS=false, PRE=false, PRE_DONE=false;
function post(V,G,api,sg,el){
  try{
    if(!V||!V.interview||!el) return false;
    if(sg.k==="clip"||sg.k==="photo"||(sg.k==="next"&&sg.m)){ if(PITS){ PITS=false; el.classList.remove("is-pits"); try{ V.interviewStop(); }catch(e){} } return false; }
    if(sg.k!=="next"&&sg.k!=="points"){ if(PITS) el.classList.add("is-pits"); return PITS; }
    var Kp=MX.Show&&MX.Show.last&&MX.Show.last(), seat=Kp&&Kp.rows&&Kp.rows.length?Kp.rows[0].s:-1; if(seat==null||seat<0) return false;
    if(!PITS){ var tall=false; try{ tall=g.innerHeight>g.innerWidth*1.05; }catch(e){} var r=V.interview({seat:seat,shot:tall?"wide":"close",quiet:true,id:"pits|"+seat,len:40}); if(r===false) return false; PITS=true; }
    el.classList.add("is-pits"); return true;
  }catch(e){ return false; }
}
function off(V){ try{ if(V&&V.preStop) V.preStop(); }catch(e){} if(PITS||PRE){ PITS=false; PRE=false; try{ if(V&&V.interviewStop) V.interviewStop(); }catch(e){} } PRE_DONE=false; }
MX.ShowPics={seg:seg,post:post,off:off,css:CSS};
})(typeof window!=="undefined"?window:this);
