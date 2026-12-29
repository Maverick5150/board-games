/* MOTOCROSS WAR - THE PROGRAMME'S LOOK (the package "the programme before and after the race, as a picture", 2026-12-27). ES5, one file for the solo page and the Party TV.
   ONE family of television graphics for the show before and after the race (show-ui.js), the interviews (interview-ui.js) and the riders' names at the gate (r3d-pregate.js #mxIntro):
   dark glass, one accent colour per maker (the number plate), numbers in a clear narrow type (Barlow Condensed, figures of one width), every move 0.25 s; nothing in the middle of the
   picture and nothing over a face (names and tables stand in the lower left third, the bug in the top left corner, the rider of an interview stands in the right third), letters at
   least 16 px at 960 x 540 (3 vh), the same on a phone held upright (390 x 844: 4.2 vw).
   The wipe before a replay carries the game's own sign (MXW, white on the show's red) and covers the cut for a tenth of a second; it is never a dark or black picture.
   A style sheet only: it wins over the files' own rules by naming the roots by their ids (#mxShow, #mxIv, #mxIntro), so their own sheets can stay as they are. Nothing here touches the race. */
(function(g){
"use strict";
var MX=g.MXWar=g.MXWar||{}, doc=g.document; if(MX.ShowLook) return;
var RED="#e3262e", INK="#f4f6fa", SUB="#cfd7e6", GLASS="linear-gradient(180deg,rgba(26,32,46,.88) 0%,rgba(11,14,22,.90) 100%)", GLASS2="linear-gradient(180deg,rgba(14,18,28,.92) 0%,rgba(7,9,15,.92) 100%)", EDGE="inset 0 1px 0 rgba(255,255,255,.14),0 .4vh 1.6vh rgba(0,0,0,.35)", MOVE=".25s cubic-bezier(.2,.8,.2,1)";
var F="'MXW Barlow Condensed','Barlow Condensed','Roboto Condensed','Arial Narrow',Arial,sans-serif";
var CSS=[
/* ---------- the show (show-ui.js) ---------- */
"#mxShow{font-family:"+F+";font-variant-numeric:tabular-nums;letter-spacing:.01em}",
"#mxShow .mxs-top{left:3.2vw;top:4vh;height:5.6vh;transition:opacity "+MOVE+"}",
"#mxShow .mxs-bug{background:"+RED+";font-weight:700;font-size:3.2vh;letter-spacing:.1em;padding:0 1.8vh 0 1vh;box-shadow:"+EDGE+"}",
"#mxShow .mxs-bug::before,#mxIv .mxiv-bug::before{content:'MXW';display:inline-block;margin-right:1.2vh;padding:0 .7vh;background:#fff;color:"+RED+";font-weight:700;letter-spacing:.02em;line-height:3.8vh;border-radius:.4vh}",
"#mxShow .mxs-where{background:"+GLASS+";color:"+INK+";font-weight:600;font-size:3.2vh;letter-spacing:.03em;padding:0 2vh;box-shadow:"+EDGE+"}",
"#mxShow .mxs-tag{right:3.2vw;top:4vh;height:5.6vh;background:"+GLASS+";border-bottom:.45vh solid "+RED+";font-size:3.1vh;letter-spacing:.1em;box-shadow:"+EDGE+"}",
"#mxShow.is-3d .mxs-bg,#mxShow.is-clip:not(.is-still) .mxs-bg{background:linear-gradient(180deg,rgba(0,0,0,.30) 0%,rgba(0,0,0,0) 20%,rgba(0,0,0,0) 56%,rgba(0,0,0,.50) 100%)}",
"#mxShow.is-quiet .mxs-main,#mxShow.is-quiet .mxs-top{opacity:0}#mxShow.is-quiet .mxs-lt{transform:translateX(-120%);opacity:0}",
"#mxShow .mxs-prog{height:.6vh}#mxShow .mxs-prog i.is-on{background:"+RED+"}",
/* the words of a segment: in the lower left, on glass; the middle of the picture stays free */
"#mxShow .mxs-main{left:3.2vw;right:auto;top:auto;bottom:16vh;max-width:50vw;transition:opacity "+MOVE+",transform "+MOVE+"}",
"#mxShow.has-tick .mxs-main{bottom:20vh}",
"#mxShow .mxs-eye{display:inline-block;background:"+RED+";color:#fff;padding:.5vh 1.5vh;margin-bottom:.8vh;font-size:3.1vh;font-weight:700;letter-spacing:.12em}",
"#mxShow .mxs-big,#mxShow .mxs-big.is-mid{display:inline-block;background:"+GLASS+";padding:.5vh 2.2vh .7vh 1.8vh;font-size:7vh;font-weight:700;line-height:1.04;text-shadow:none;box-shadow:"+EDGE+";max-width:50vw}",
"#mxShow .mxs-big.is-mid{font-size:6vh}",
"#mxShow .mxs-small{display:block;width:fit-content;max-width:50vw;margin-top:.6vh;background:"+GLASS2+";padding:.7vh 1.8vh;font-weight:600;font-size:3.4vh;line-height:1.25;color:"+SUB+";box-shadow:"+EDGE+"}",
"#mxShow .mxs-small:empty{display:none}",
"#mxShow .mxs-pl{min-width:6.6vh;height:5.2vh;padding:0 1.1vh;margin-right:1.6vh;border-radius:.6vh;font-weight:700;font-size:3.8vh;font-variant-numeric:tabular-nums;box-shadow:inset 0 -.4vh 0 rgba(0,0,0,.22)}",
/* the tables: the points, who goes through */
"#mxShow .mxs-rows{margin-top:.6vh;gap:0;background:"+GLASS+";box-shadow:"+EDGE+";width:fit-content;min-width:34vw;max-width:46vw}",
"#mxShow .mxs-row{background:transparent;font-size:3.7vh;font-weight:700;padding:.45vh 1.8vh;max-width:none;border-bottom:1px solid rgba(255,255,255,.07)}",
"#mxShow .mxs-row:nth-child(even){background:rgba(255,255,255,.035)}",
"#mxShow .mxs-row em{flex:none;width:4.4vh;color:#9fb0cf;font-weight:700}",
"#mxShow .mxs-row .mxs-pl{flex:none;width:7.2vh;min-width:0;padding:0;justify-content:center;text-align:center;height:4.4vh;font-size:3.2vh;margin-right:1.6vh}",
"#mxShow .mxs-row .mxs-nm{font-weight:700;flex:1 1 auto;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
"#mxShow .mxs-row span{color:"+INK+";margin-left:auto;padding-left:3vh;min-width:6.4vh;text-align:right;font-variant-numeric:tabular-nums}",
"#mxShow .mxs-row .mxs-gap{font-style:normal;color:#8d9ab3;font-weight:600;width:7.4vh;text-align:right;font-variant-numeric:tabular-nums;flex:none;position:static;height:auto;margin-top:0}",   /* (2026-12-29: show-ui.js gives .mxs-gap, the close-finish picture, 15vh and a 3vh margin: every row of the standings was 103 px tall and the card rose 160-194 px above the screen, the leader never seen) */
"#mxShow .mxs-main.is-champ .mxs-row:first-child .mxs-gap{width:auto;margin-left:1.6vh}",
"#mxShow .mxs-main.is-champ .mxs-row:first-child .mxs-gap:empty::before{content:\"CHAMPION\";display:inline-block;background:#e9be4c;color:#1a1408;font-size:2.2vh;font-weight:700;letter-spacing:.08em;padding:.2vh .8vh;vertical-align:middle}",
"#mxShow .mxs-main.is-pts{top:auto;width:fit-content}",
"#mxShow .mxs-main.is-pts .mxs-big{display:block;max-width:none}",
"#mxShow .mxs-main.is-pts .mxs-rows{width:auto;max-width:none}",
/* the season's last table: its first row in gold (the champion) */
"#mxShow .mxs-main.is-champ .mxs-row:first-child{background:linear-gradient(90deg,rgba(233,190,76,.78),rgba(214,168,58,.42) 62%,rgba(214,168,58,.22));box-shadow:inset .6vh 0 0 #ffd76a}",
"#mxShow .mxs-main.is-champ .mxs-row:first-child .mxs-nm{color:#fff6dc}",
"#mxShow .mxs-main.is-champ .mxs-row:first-child em,#mxShow .mxs-main.is-champ .mxs-row:first-child span{color:#ffe6a1}",
"#mxShow .mxs-main.is-champ .mxs-eye{background:#c99a2e;color:#1a1408}",
"#mxShow .mxs-cols{margin-top:.6vh;padding:1vh 2vh;background:"+GLASS+";box-shadow:"+EDGE+";gap:.4vh 3.4vh;font-size:3.9vh;font-weight:700;text-shadow:none;width:fit-content;max-width:50vw}",
"#mxShow .mxs-cols em{width:4.2vh;color:#ff6b70;font-size:3.2vh}",
/* the name of a clip: lower third */
"#mxShow .mxs-lt{left:3.2vw;bottom:14vh;max-width:56vw;transform:translateX(-120%);opacity:0;transition:transform "+MOVE+",opacity "+MOVE+"}",
"#mxShow .mxs-lt.is-on{transform:none;opacity:1}",
"#mxShow.has-tick .mxs-lt{bottom:17.5vh}",
"#mxShow .mxs-lt1{background:"+GLASS+";color:"+INK+";font-weight:700;font-size:5.4vh;padding:1vh 2.6vh 1vh 1.2vh;border-bottom:.5vh solid "+RED+";box-shadow:"+EDGE+"}",
"#mxShow .mxs-lt1 .mxs-pl{height:5vh;font-size:3.6vh;margin-right:1.6vh}",
"#mxShow .mxs-lt2{background:"+GLASS2+";color:"+SUB+";font-weight:600;font-size:3.3vh;padding:.8vh 2.2vh .9vh 1.4vh;letter-spacing:.01em}",
/* the ticker, the announcers' line, the hint */
"#mxShow .mxs-tick{height:6.2vh;background:"+GLASS2+";border-top:0;box-shadow:inset 0 1px 0 rgba(255,255,255,.12);font-size:3.2vh;font-weight:700;gap:2.6vh;padding:0 3.2vw}",
"#mxShow .mxs-tick u{background:"+RED+";color:#fff;padding:.3vh 1.2vh;letter-spacing:.1em;margin-right:.6vh}",
"#mxShow .mxs-cap{left:3.2vw;bottom:3vh;max-width:70vw;background:"+GLASS2+";border-left:.5vh solid "+RED+";font-size:3.2vh;font-weight:600;padding:.6vh 1.6vh;color:"+INK+";box-shadow:"+EDGE+"}",
"#mxShow.has-tick .mxs-cap{bottom:8vh}",
"#mxShow .mxs-hint{right:3.2vw;bottom:3vh;background:"+GLASS2+";border-radius:0;font-size:3vh;color:"+SUB+";padding:.5vh 1.4vh}",
"#mxShow.has-tick .mxs-hint{bottom:8vh}",
"#mxShow.is-3d .mxs-hint{bottom:3vh}#mxShow.is-3d.has-tick .mxs-hint{bottom:8vh}",
/* the wipe: the game's sign on the show's red, a band that covers the cut a moment and runs on; is-go: it covers at once and runs off (a clip after words) */
"#mxShow .mxs-wipe{left:0;top:0;width:170vw;height:100%;opacity:0;background:linear-gradient(90deg,#fff 0,#fff 2.2%,"+RED+" 2.2%,"+RED+" 97.8%,#fff 97.8%,#fff 100%);transform:translateX(-180vw) skewX(-14deg);z-index:5}",
"#mxShow .mxs-wipe b{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%) skewX(14deg);font:700 24vh/1 "+F+";color:#fff;letter-spacing:.02em;text-shadow:0 .8vh 2.6vh rgba(0,0,0,.25)}",
"#mxShow .mxs-wipe.is-st{animation:mxwSt .52s linear forwards}",
"#mxShow .mxs-wipe.is-go{animation:mxwGo .40s cubic-bezier(.55,0,.8,.3) forwards}",
"#mxShow .mxs-wipe.is-dip,#mxShow .mxs-wipe.is-cut{animation:none;opacity:0}",
"#mxShow .mxs-wipe.is-soft{left:0;width:100%;background:#04060b;transform:none;animation:mxwSoft .42s ease-in-out forwards}#mxShow .mxs-wipe.is-soft b{display:none}",
"@keyframes mxwSoft{0%{opacity:0}38%{opacity:.92}100%{opacity:0}}",
"@keyframes mxwSt{0%{opacity:1;transform:translateX(-178vw) skewX(-14deg)}26%{opacity:1;transform:translateX(-63vw) skewX(-14deg)}38%{opacity:1;transform:translateX(-8vw) skewX(-14deg)}100%{opacity:1;transform:translateX(112vw) skewX(-14deg)}}",
"@keyframes mxwGo{0%{opacity:1;transform:translateX(-36vw) skewX(-14deg)}100%{opacity:1;transform:translateX(112vw) skewX(-14deg)}}",
/* the pits behind a table after the race (show-pics.js post): the table in the left third, the rider in the right */
"#mxShow.is-pits .mxs-bg{background:linear-gradient(90deg,rgba(0,0,0,.38) 0%,rgba(0,0,0,.12) 46%,rgba(0,0,0,0) 60%),linear-gradient(180deg,rgba(0,0,0,.25) 0%,rgba(0,0,0,0) 20%,rgba(0,0,0,0) 62%,rgba(0,0,0,.45) 100%)}",
/* ---------- the interview (interview-ui.js) ---------- */
"#mxIv{font-family:"+F+";font-variant-numeric:tabular-nums}",
"#mxIv .mxiv-bug{left:3.2vw;right:auto;top:4vh;height:5.6vh;display:flex;align-items:center;background:"+RED+";color:#fff;font-weight:700;font-size:3.2vh;letter-spacing:.1em;padding:0 1.8vh 0 1vh;box-shadow:"+EDGE+"}",
"#mxIv .mxiv-note{left:3.2vw;top:10.6vh;font-size:3vh;color:"+SUB+";background:"+GLASS2+";padding:.4vh 1.4vh;text-shadow:none}",
"#mxIv .mxiv-lt{left:3.2vw;bottom:12.5vh;max-width:46vw;background:"+GLASS+";border-left:0;border-bottom:.5vh solid var(--acc,"+RED+");padding:.9vh 2.4vh 1vh 1.6vh;box-shadow:"+EDGE+";transition:transform "+MOVE+",opacity "+MOVE+"}",
"#mxIv .mxiv-lt b{font-weight:700;font-size:5.2vh;letter-spacing:.01em}",
"#mxIv .mxiv-lt i{font-size:3.2vh;color:"+SUB+";line-height:1.22;margin-top:.3vh}",
"#mxIv .mxiv-cap{height:auto;min-height:8.6vh;background:"+GLASS2+";box-shadow:inset 0 1px 0 rgba(255,255,255,.12);font-size:3.4vh;line-height:1.28;padding:1.3vh calc(3.2vw + 19vh) 1.3vh 3.2vw;color:"+INK+";text-wrap:balance}",
"#mxIv .mxiv-cap em{color:#ff6b70;font-size:3vh;font-weight:700;letter-spacing:.1em}",
"#mxIv .mxiv-sk{right:3.2vw;bottom:2.4vh;font-size:3vh;background:rgba(255,255,255,.08);color:"+SUB+";padding:.4vh 1.2vh}",
"#mxIv .mxiv-clip{left:3.2vw;top:4vh;background:"+GLASS+";border-left:.5vh solid "+RED+";font-size:3.2vh}",
/* ---------- the names at the gate (r3d-pregate.js) ---------- */
"html #mxIntro.mx-fly,html #mxIntro.mxp-fly{left:3.2vw;bottom:14vh;display:flex;align-items:center;flex-wrap:nowrap;gap:0;max-width:56vw;padding:1vh 2.6vh 1vh 1.2vh;background:"+GLASS+";border-left:0;border-bottom:.5vh solid "+RED+";border-radius:0;box-shadow:"+EDGE+";color:"+INK+";font-family:"+F+";transform:translateX(-120%);opacity:0;transition:transform "+MOVE+",opacity "+MOVE+"}",
"html #mxIntro.is-on{transform:none;opacity:1}",
"html #mxIntro .mxw-pl{display:inline-flex;align-items:center;justify-content:center;min-width:6.6vh;height:5.2vh;padding:0 1.1vh;margin-right:1.6vh;border-radius:.6vh;font:700 3.8vh/1 "+F+";font-style:normal;font-variant-numeric:tabular-nums}",
"html #mxIntro b{flex:none;font:700 5.4vh/1.05 "+F+";text-transform:uppercase;letter-spacing:.01em}",
"html #mxIntro span{display:none}",
/* ---------- a phone held upright ---------- */
"@media (max-aspect-ratio:1/1){",
"#mxShow .mxs-top{left:3vw;top:3vw;height:8.4vw}#mxShow .mxs-bug,#mxIv .mxiv-bug{font-size:4.4vw;padding:0 2vw 0 1.2vw}#mxShow .mxs-bug::before,#mxIv .mxiv-bug::before{line-height:5.6vw;padding:0 1vw;margin-right:1.6vw}",
"#mxShow .mxs-where{font-size:4.2vw;padding:0 2.4vw;max-width:52vw}",
"#mxShow .mxs-top{height:auto;flex-wrap:wrap;max-width:70vw}#mxShow .mxs-top .mxs-bug,#mxShow .mxs-top .mxs-where{height:8.4vw;box-sizing:border-box}#mxShow .mxs-top .mxs-where{max-width:70vw}",   /* (2026-12-29: "Tap to skip" stands in the top right corner: "Los Angeles · Main Event" ran under it ("Los Angeles · Main Ev"); a place that does not fit beside the bug goes under it) */
"#mxShow .mxs-tag{right:3vw;top:13vw;height:7.6vw;font-size:4.2vw}",
"#mxShow .mxs-main{left:3vw;right:3vw;bottom:34vw;max-width:94vw}#mxShow.has-tick .mxs-main{bottom:40vw}",
"#mxShow .mxs-eye{font-size:4.2vw;padding:.8vw 2vw}",
"#mxShow .mxs-big,#mxShow .mxs-big.is-mid{font-size:8.4vw;max-width:94vw;padding:1vw 3vw}",
"#mxShow .mxs-small{font-size:4.4vw;max-width:94vw;padding:1.2vw 2.6vw}",
"#mxShow .mxs-rows{min-width:0;max-width:94vw}#mxShow .mxs-row{font-size:4.6vw;padding:.8vw 2.4vw}#mxShow .mxs-row .mxs-pl{height:6.4vw;min-width:9vw;font-size:4.2vw}#mxShow .mxs-row em{width:7vw}",
"#mxShow .mxs-row .mxs-pl{width:10vw}#mxShow .mxs-row .mxs-gap{width:11vw}#mxShow .mxs-main.is-champ .mxs-row:first-child .mxs-gap:empty::before{font-size:3vw;padding:.3vw 1.2vw}",   /* (2026-12-29: on a phone held upright the plate, the gap and the CHAMPION badge kept their screen-height sizes: the champion read "Jeremy Mc...") */
"#mxShow .mxs-cols{font-size:4.8vw;max-width:94vw;gap:1vw 4vw;padding:1.6vw 3vw}#mxShow .mxs-cols em{width:5.4vw;font-size:4.2vw}",
"#mxShow .mxs-lt{left:3vw;bottom:34vw;max-width:94vw}#mxShow.has-tick .mxs-lt{bottom:40vw}",
"#mxShow .mxs-lt1{font-size:6.4vw;white-space:normal;padding:1.6vw 3vw 1.6vw 2vw}#mxShow .mxs-lt1 .mxs-pl{height:7.4vw;min-width:9.6vw;font-size:5vw;flex:none}",
"#mxShow .mxs-lt2{font-size:4.4vw;white-space:normal;padding:1.4vw 3vw}",
"#mxShow .mxs-tick{height:10vw;font-size:4.4vw;padding:0 3vw}",
"#mxShow .mxs-cap,#mxShow.has-tick .mxs-cap{left:3vw;max-width:94vw;font-size:4.2vw;white-space:normal;padding:1.2vw 2.4vw}#mxShow .mxs-cap{bottom:3vw}#mxShow.has-tick .mxs-cap{bottom:12vw}",
"#mxShow .mxs-hint,#mxShow.has-tick .mxs-hint,#mxShow.is-3d .mxs-hint,#mxShow.is-3d.has-tick .mxs-hint{top:3vw;bottom:auto;right:3vw;height:auto;line-height:1.3;font-size:4.2vw;padding:1.4vw 2vw}",
"#mxShow .mxs-wipe b{font-size:18vw}",
"#mxIv .mxiv-bug{top:3vw;height:8.4vw}#mxIv .mxiv-note{left:3vw;top:13vw;font-size:4.2vw}#mxIv .mxiv-clip{left:3vw;top:13vw}",
"#mxIv .mxiv-lt{left:3vw;bottom:30vw;max-width:94vw}#mxIv .mxiv-lt b{font-size:6.4vw}#mxIv .mxiv-lt i{font-size:4.4vw}",
"#mxIv .mxiv-cap{height:auto;min-height:22vw;font-size:4.4vw;padding:2vw 3vw;flex-wrap:wrap;align-content:center}#mxIv .mxiv-cap em{font-size:4.2vw}",
"#mxIv .mxiv-sk{bottom:auto;top:3vw;right:3vw;font-size:4.2vw;line-height:1.3;padding:1.4vw 2vw;background:"+GLASS2+"}",   /* (2026-12-29: at the top the hint stands over the picture, not over the caption's dark bar: "Tap to skip" was lost in the stadium's lights) */
"html #mxIntro.mx-fly,html #mxIntro.mxp-fly{left:3vw;bottom:30vw;max-width:94vw}html #mxIntro b{font-size:6.4vw}html #mxIntro .mxw-pl{height:7.4vw;min-width:9.6vw;font-size:5vw}",
"}",
"@media (prefers-reduced-motion: reduce){#mxShow .mxs-wipe{display:none}html #mxIntro,#mxShow .mxs-lt{transition:none}}"
].join("\n");
function css(){ if(!doc||!doc.head||doc.getElementById("mxwLookCss")) return; var s=doc.createElement("style"); s.id="mxwLookCss"; s.textContent=CSS; doc.head.appendChild(s); }
/* a number plate in the maker's colours (MX.Art.mk), for the pages' own cards */
function plate(color,num){ var bg=color||RED, fg="#fff"; try{ var c=String(bg).replace("#",""); if(c.length===6){ var r=parseInt(c.slice(0,2),16), gg=parseInt(c.slice(2,4),16), b=parseInt(c.slice(4,6),16); if(0.2126*r+0.7152*gg+0.0722*b>150) fg="#11151d"; } }catch(e){} return '<em class="mxw-pl" style="background:'+bg+';color:'+fg+'">'+String(num==null?"":num).replace(/[<>&"]/g,"")+"</em>"; }
css(); if(doc&&doc.readyState==="loading") doc.addEventListener("DOMContentLoaded",css);
MX.ShowLook={css:css,plate:plate,RED:RED};
if(typeof module!=="undefined"&&module.exports) module.exports=MX.ShowLook;
})(typeof window!=="undefined"?window:this);
