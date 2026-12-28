/* MOTOCROSS WAR in Party Mode: the phone side (firestick/games/README.md; the TV side is games/mxwar.js).
   Each phone is a rider. The sign-up: a team (the makes that season raced) and a number free that season (the taken numbers are listed:
   the season's real riders keep theirs, and two phones never share one; empty = the TV picks a free one). The race: this rider's place,
   cards held and the lap, the Auto switch (the TV flips for you every lap), a big Flip each lap (it turns as the leader starts the lap)
   and in a war ("3 down, the 4th decides"), the card this rider turned, the war (the 3 down + the 4th up), the crash and the yellow flag,
   the timing (every rider: place, plate, name, the gap in seconds or the laps down, DNF; two compact columns for a big gate), and the YOU readout
   (mxtime: this rider's place and gap now, the last and best lap, and after every lap what it was worth: seconds against a typical lap, the places,
   the reasons). The TV computes it all from the time model (mxwar/time.js) and sends it in the snapshot: the phone only draws it.
   Between races: the result, the podium, the season place and points.
   The cards are mxwar/art.js's own faces. Text >= 12 px, targets >= 44 px. */
(function () {
  "use strict";
  var P = window.PartyGames; if (!P) return;
  var ID = "mxwar", MXA = window.MXWar && window.MXWar.Art;
  /* the stage behind this phone: helmets, wheels and the chequered flag, never the dice and cards of the Party default (the same registry line as games/mxwar.js) */
  (function () {
    try {
      var B = window.BGUI; if (!B) return;
      var G = { helmet: '<path d="M4 14a8 8 0 0 1 16-1.5V15h-6.5L12 18H6.5A2.5 2.5 0 0 1 4 15.5z"/><path d="M13.5 12.5H20"/><path d="M8 8.5l3 1"/>', wheel: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2.2"/><path d="M12 4v5.8M12 14.2V20M4 12h5.8M14.2 12H20"/>', checkflag: '<path d="M5 21V4"/><path d="M5 4h13l-2.5 4L18 12H5"/><path d="M9 4v8M13 4v8M5 8h11"/>' };
      if (B.icon && B.icon.add) Object.keys(G).forEach(function (k) { if (!B.icon.has || !B.icon.has(k)) B.icon.add(k, G[k]); });
      if (B.stage && B.stage.register) B.stage.register(ID, { motifs: ["helmet", "wheel", "checkflag", "helmet"] });
    } catch (e) { }
  })();
  var sentStep = "", autoLocal = null, autoAt = 0, su = { key: "", num: "", bike: "" }, LKEY = "bg_mxwar_party";
  var camLocal = null, camAt = 0, camOpen = false;   /* fix46b: the "TV camera" control: the mode this phone just asked for (until the TV confirms it), the list open */
  function css() {
    if (document.getElementById("mxph-css")) return;
    var st = document.createElement("style"); st.id = "mxph-css";
    var Q = ".mxph ";
    st.textContent = [
      /* the second look: no letter on a phone is under 12 px (the page's own scale made the small tokens 10 to 11.7 px) */
      ".mxph,.mxr-bar,.mxph-say,.mxph-nst{--fs-micro:max(12px,.75rem);--fs-xs:max(12px,.8125rem);--fs-sm:max(12px,.875rem)}",
      ".mxph-say summary small,.mxph-nst{font-size:13px}",
      ".mxph{width:100%;max-width:26rem;margin:0 auto;display:grid;gap:.7rem;text-align:center}",
      /* brief 95 B: this rider's rivals */
      Q + ".mxph-rvs{display:grid;gap:.5rem;text-align:left}",
      Q + ".mxph-rv{display:grid;gap:.3rem;padding:.6rem .8rem .65rem;border-radius:.8rem;background:rgba(11,16,32,.86);box-shadow:inset 0 0 0 1px rgba(231,202,144,.4)}",
      Q + ".mxph-rv.is-blood{box-shadow:inset 0 0 0 1.5px #ff8d86}",
      Q + ".mxph-rv__who{display:flex;align-items:center;gap:.5rem;min-width:0;font-size:1.05rem}",
      Q + ".mxph-rv__who b{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
      Q + ".mxph-rv__who em{flex:none;padding:.12rem .55rem .15rem;border-radius:999px;background:rgba(231,202,144,.16);color:#f3dfae;font-style:normal;font-weight:700;font-size:.78rem}",
      Q + ".mxph-rv.is-blood em{background:#4a1016;color:#ffd3cf}",
      Q + ".mxph-rv__h{position:relative;height:.32rem;border-radius:999px;background:rgba(255,255,255,.12);overflow:hidden}",
      Q + ".mxph-rv__h i{position:absolute;left:0;top:0;bottom:0;border-radius:inherit;background:linear-gradient(90deg,#c9a55a,#f3dfae)}",
      Q + ".mxph-rv.is-blood .mxph-rv__h i{background:linear-gradient(90deg,#a3151f,#ff6a5e)}",
      Q + ".mxph-rv__y{font-size:.95rem;line-height:1.35}",
      Q + ".mxph-rv__s{font-size:.82rem;line-height:1.4;opacity:.9}",
      Q + ".mxph-rv__s b{color:#f3dfae}",
      Q + ".mxph-rv1{display:flex;align-items:center;gap:.6rem;padding:.55rem .8rem;border-radius:.8rem;background:rgba(11,16,32,.86);box-shadow:inset 0 0 0 1px rgba(231,202,144,.4);text-align:left;font-size:.95rem;line-height:1.3}",
      Q + ".mxph-rv1.is-blood{box-shadow:inset 0 0 0 1px #ff8d86}",
      Q + ".mxph-rv1.is-near{background:#4a1016}",
      Q + ".mxph-tw li.is-rival{box-shadow:inset 0 0 0 1.5px #ff8d86}",
      Q + ".mxph-tw li.is-rival .mxph-n::after{content:\" rival\";font-weight:800;color:#ff9d94}",
      Q + ".mx-mk{display:inline-flex;align-items:center;flex:none;padding:.1rem .45rem;border-radius:var(--r-xs);font:var(--fw-caps) var(--fs-micro)/1.25 var(--font-ui);color:var(--mk-ink,#fff);background:var(--mk,#3a3a44);box-shadow:inset 0 0 0 1px rgba(255,255,255,.18);white-space:nowrap}",
      Q + ".mx-pl{display:inline-grid;place-items:center;flex:none;min-width:2.6em;padding:.1rem .3rem .1rem .55em;border-radius:var(--r-xs);font:800 var(--fs-sm)/1.1 var(--font-ui);font-variant-numeric:tabular-nums;color:#121216;background:#f4f1e8;box-shadow:inset .3em 0 0 var(--mk,#3a3a44),inset 0 0 0 1px rgba(0,0,0,.4)}",
      Q + ".mx-pl.is-red{color:#fff;background:#c8101c;box-shadow:inset .3em 0 0 var(--mk,#3a3a44),inset 0 0 0 1px rgba(255,255,255,.35)}",
      Q + ".mx-card{width:var(--cw,3.6rem);height:calc(var(--cw,3.6rem) * 1.4);perspective:40rem;flex:none}",
      Q + ".mx-ci{position:relative;width:100%;height:100%;transform-style:preserve-3d}",
      Q + ".mx-cf," + Q + ".mx-cb{position:absolute;inset:0;border-radius:calc(var(--cw,3.6rem) * .1);backface-visibility:hidden;-webkit-backface-visibility:hidden;box-shadow:0 .25rem .6rem rgba(0,0,0,.5)}",
      Q + ".mx-cf{background:linear-gradient(180deg,#fffdf7,#ece2cb);color:#1d1a24}",
      Q + ".mx-cf.is-red{color:#b3202a}",
      Q + ".mx-card:not(.is-up) .mx-cf{transform:rotateY(180deg)}",
      Q + ".mx-card.is-up .mx-cb{transform:rotateY(-180deg)}",
      Q + ".mx-cb{background:repeating-conic-gradient(#1d1b22 0 25%,#34313b 0 50%) 0 0/calc(var(--cw,3.6rem) * .22) calc(var(--cw,3.6rem) * .22);box-shadow:inset 0 0 0 calc(var(--cw,3.6rem) * .05) #2a2730,inset 0 0 0 calc(var(--cw,3.6rem) * .065) #c99f5e}",
      Q + ".mx-ck{position:absolute;left:calc(var(--cw,3.6rem) * .07);top:calc(var(--cw,3.6rem) * .05);display:grid;justify-items:center;line-height:1}",
      Q + ".mx-ck.is-b{left:auto;top:auto;right:calc(var(--cw,3.6rem) * .07);bottom:calc(var(--cw,3.6rem) * .05);transform:rotate(180deg)}",
      Q + ".mx-ck b{font:800 max(var(--fs-micro), calc(var(--cw,3.6rem) * .26))/1 var(--font-ui)}",
      Q + ".mx-ck svg{width:max(.7rem, calc(var(--cw,3.6rem) * .17));height:max(.7rem, calc(var(--cw,3.6rem) * .17))}",
      Q + ".mx-cs{position:absolute;left:50%;top:50%;width:calc(var(--cw,3.6rem) * .48);height:calc(var(--cw,3.6rem) * .48);transform:translate(-50%,-50%)}",
      Q + ".mx-cf.is-jk .mx-cs{color:#c99f5e}",
      Q + ".mx-card.is-win .mx-cf{box-shadow:0 0 0 3px #f0d48a,0 0 0 5px #0b0a12}",
      Q + ".mx-tw__c{display:inline-flex;align-items:center;gap:.1rem;padding:.1rem .3rem;border-radius:.3rem;font:800 var(--fs-micro)/1 var(--font-ui);color:#1d1a24;background:#f3ead6}",
      Q + ".mx-tw__c.is-red{color:#b3202a}",
      Q + ".mx-tw__c svg{width:.8em;height:.8em}",
      Q + ".mxph-who{display:flex;align-items:center;gap:.65rem;margin:0;text-align:left}",
      Q + ".mxph-who .mx-pl{font-size:var(--fs-xl);min-width:2.4em;padding:.25rem .4rem .25rem .6em}",
      Q + ".mxph-who .mxph-tok{flex:none;display:grid;place-items:center;width:2.75rem;height:2.75rem;border-radius:50%;background:var(--seat,#e7ca90);color:#0b0a12;font:var(--fw-caps) var(--fs-md)/1 var(--font-ui)}",
      Q + ".mxph-who.is-turn .mx-pl," + Q + ".mxph-who.is-turn .mxph-tok{box-shadow:0 0 0 2px var(--ink-1),0 0 0 4px var(--seat,#e7ca90),0 0 0 6px #fff3d1}",
      Q + ".mxph-who h1{margin:0;font:400 var(--fs-2xl)/1.1 var(--font-display);color:var(--text-1)}",
      Q + ".mxph-who p{margin:.15rem 0 0;font:var(--fw-body) var(--fs-sm)/1.35 var(--font-ui);color:var(--text-2)}",
      Q + ".mxph-stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:.5rem}",
      /* the audit: the "Phone graphics on the TV" bar (mxwar-remote.js) took a fifth of every screen with a long sentence; it is one slim row now, and while a race runs it is only there when the phone really draws */
      ".mxr-bar{margin:.35rem auto 0 !important;padding:.35rem .6rem !important;gap:.5rem !important}.mxr-bar .mxr-txt b{font-size:.95rem !important}.mxr-bar:not(.is-on) .mxr-say{display:none}",
      "body.mxph-racing .mxr-bar:not(.is-on){display:none}",
      /* the audit: the page sat in the middle of the screen with a dead quarter above it; it starts at the top now */
      "#main.big:has(.mxph){justify-content:flex-start;padding-top:.6rem}",
      "html[data-mxw] .bg-motifs{display:none !important}",
      Q + ".mxph-doing{margin:0;padding:.5rem .7rem;border-radius:var(--r-md);background:rgba(231,202,144,.1);box-shadow:inset 0 0 0 1px rgba(231,202,144,.3);font:var(--fw-ui-strong) var(--fs-sm)/1.3 var(--font-ui);color:var(--text-1);text-align:left}",
      Q + ".mxph-stat{display:grid;gap:.15rem;padding:.55rem .4rem;border-radius:var(--r-md);background:var(--ink-2);box-shadow:var(--well-edge)}",
      Q + ".mxph-stat b{font:400 var(--fs-2xl)/1 var(--font-display);color:var(--gold-100);font-variant-numeric:tabular-nums}",
      Q + ".mxph-stat span{font:var(--fw-caps) var(--fs-micro)/1.2 var(--font-ui);letter-spacing:.06em;text-transform:uppercase;color:var(--text-2)}",
      Q + ".mxph-go{flex-direction:column;gap:.15rem;min-height:5.5rem !important;font-size:var(--fs-2xl) !important}",
      Q + ".mxph-go small{display:block;margin-top:.15rem;font:var(--fw-ui) var(--fs-sm)/1.2 var(--font-ui);opacity:.92}",
      Q + ".mxph-alt{min-height:3rem !important}",
      Q + ".mxph-nx{display:grid;gap:.7rem}",   /* brief 107 fix: the season-end buttons never touch (a thumb a little low must not hit The Victory) */
      Q + ".mxph-auto{display:flex;align-items:center;justify-content:space-between;gap:.75rem;width:100%;min-height:3rem;padding:.5rem .85rem;border:0;border-radius:var(--r-md);background:var(--ink-2);box-shadow:inset 0 0 0 1px var(--line-1);color:var(--text-1);font:var(--fw-ui-strong) var(--fs-md)/1.2 var(--font-ui);text-align:left;cursor:pointer}",
      Q + ".mxph-auto small{display:block;font:var(--fw-ui) var(--fs-xs)/1.3 var(--font-ui);color:var(--text-2)}",
      Q + ".mxph-auto[aria-checked=true]{box-shadow:inset 0 0 0 2px var(--gold-300)}",
      Q + ".mxph-auto:focus-visible{outline:none;box-shadow:var(--focus-ring)}",
      /* fix46b: TV camera (asks the TV to change its 3D camera) */
      Q + ".mxph-cam{display:grid;gap:.4rem}",
      Q + ".mxph-camb{display:flex;align-items:center;justify-content:space-between;gap:.75rem;width:100%;min-height:3rem;padding:.5rem .85rem;border:0;border-radius:var(--r-md);background:var(--ink-2);box-shadow:inset 0 0 0 1px var(--line-1);color:var(--text-1);font:var(--fw-ui-strong) var(--fs-md)/1.2 var(--font-ui);text-align:left;cursor:pointer;-webkit-tap-highlight-color:transparent}",
      Q + ".mxph-camb small{display:block;font:var(--fw-ui) var(--fs-xs)/1.3 var(--font-ui);color:var(--text-2)}",
      Q + ".mxph-camv{font:var(--fw-caps) var(--fs-micro)/1 var(--font-ui);letter-spacing:.06em;text-transform:uppercase;color:var(--gold-200)}",
      Q + ".mxph-camb:focus-visible," + Q + ".mxph-camo:focus-visible{outline:none;box-shadow:var(--focus-ring)}",
      Q + ".mxph-camlist{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.4rem}",
      Q + ".mxph-camlist[hidden]{display:none}",
      Q + ".mxph-rg{display:flex;flex-direction:column;gap:.5rem;padding:.6rem;border-radius:var(--r-md);box-shadow:inset 0 0 0 2px #ecb967;margin:.5rem 0}" + Q + ".mxph-rgb{display:flex;gap:.5rem}" + Q + ".mxph-rgb .bg-btn{flex:1;min-height:3.4rem;font-weight:700}",   /* number 10 */
      Q + ".mxph-camo{min-height:2.75rem;padding:.4rem .6rem;border:0;border-radius:var(--r-md);background:var(--ink-3);box-shadow:inset 0 0 0 1px var(--line-1);color:var(--text-1);font:var(--fw-ui-strong) var(--fs-sm)/1.2 var(--font-ui);cursor:pointer;-webkit-tap-highlight-color:transparent}",
      Q + ".mxph-camo.is-on{box-shadow:inset 0 0 0 2px var(--gold-300);color:var(--gold-100)}",
      Q + ".mxph-box{display:flex;align-items:center;justify-content:center;gap:.85rem;min-height:5.5rem;margin:0;padding:.75rem 1rem;border-radius:var(--r-lg);background:var(--ink-2);box-shadow:var(--well-edge);font:var(--fw-ui-strong) var(--fs-md)/1.35 var(--font-ui);color:var(--text-1);text-align:left}",
      Q + ".mxph-tw li.is-cut{position:relative;border-bottom:2px solid #f0d48a}",
      Q + ".mxph-tw li.is-cut2{border-bottom-color:#9fd6ff;border-bottom-style:dashed}",
      Q + ".mxph-cutrule{margin:.35rem 0 0;font:var(--fw-ui) var(--fs-xs)/1.3 var(--font-ui);color:#f0d48a;text-align:left}",
      Q + ".mxph-you__red{margin:.3rem 0 0;display:flex;align-items:center;justify-content:center;gap:.35rem;font:var(--fw-ui) var(--fs-xs)/1.3 var(--font-ui);color:var(--text-2)}",
      Q + ".mxph-you__red .mx-pl{font-size:var(--fs-micro)}",
      Q + ".mxph-hand{flex-direction:column;align-items:stretch;gap:.45rem;padding:.6rem .7rem}",
      Q + ".mxph-hand__row{display:grid;grid-template-columns:auto minmax(0,1fr) auto;align-items:center;gap:.55rem}",
      Q + ".mxph-hand__s{margin:0;display:grid;justify-items:center;gap:.25rem}",
      Q + ".mxph-hand__s .mx-card{--cw:3.1rem}",
      Q + ".mxph-hand__s figcaption{display:flex;align-items:center;justify-content:center;gap:.3rem;max-width:6.2rem;font:var(--fw-caps) var(--fs-micro)/1.2 var(--font-ui);letter-spacing:.05em;text-transform:uppercase;color:var(--text-2)}",
      Q + ".mxph-hand__s figcaption span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
      Q + ".mxph-hand__s figcaption .mx-pl{font-size:var(--fs-micro);min-width:2.2em}",
      Q + ".mxph-hand__mid{display:grid;gap:.15rem;text-align:center}",
      Q + ".mxph-hand__res{font:400 var(--fs-3xl)/1 var(--font-display);letter-spacing:.03em;color:var(--gold-100)}",   /* fix15 (the CEO, 2026-12-21): ONE big word: green WIN, red LOSE, amber WAR */
      Q + ".mxph-hand__mid span{font:var(--fw-ui) var(--fs-xs)/1.25 var(--font-ui);color:var(--text-2)}",
      "@media (max-height:700px){" + Q + ".mxph-hand__s .mx-card{--cw:2.45rem}" + Q + ".mxph-hand{padding:.4rem .55rem;gap:.25rem}" + Q + ".mxph-hand__res{font-size:var(--fs-lg,1.25rem)}}",   /* a small phone (360x640): a lower panel */
      Q + ".mxph-hand.is-won{box-shadow:inset 0 0 0 2px #46d17c}",
      Q + ".mxph-hand.is-won .mxph-hand__res{color:#46d17c}",
      Q + ".mxph-hand.is-lost{box-shadow:inset 0 0 0 2px #ff5a4d}",
      Q + ".mxph-hand.is-lost .mxph-hand__res{color:#ff5a4d}",
      Q + ".mxph-hand.is-war{background:linear-gradient(180deg,#3a2a08,#1c1404);box-shadow:inset 0 0 0 2px #f5b53d}",
      Q + ".mxph-hand.is-war .mxph-hand__res{color:#f5b53d}",
      Q + ".mxph-hand.is-none .mxph-hand__res{font-size:var(--fs-xl);color:var(--text-2)}",
      Q + ".mxph-hand__stack{margin:0;font:var(--fw-caps) var(--fs-sm)/1.2 var(--font-ui);font-variant-numeric:tabular-nums;color:var(--text-1)}",
      Q + ".mxph-hand__note{margin:0;font:var(--fw-ui) var(--fs-xs)/1.3 var(--font-ui);color:#ffb59e}",
      Q + ".mxph-hand__why{margin:0;font:var(--fw-ui) var(--fs-sm)/1.35 var(--font-ui);color:var(--text-2)}",
      Q + ".mxph-box.is-war{background:linear-gradient(180deg,#4a1216,#22080a);box-shadow:inset 0 0 0 1.5px #ff9d8a}",
      Q + ".mxph-box.is-yellow{background:linear-gradient(180deg,#4f3f06,#231b02);box-shadow:inset 0 0 0 1.5px #ffd21f}",
      Q + ".mxph-pile{position:relative;flex:none;width:calc(var(--cw) * 1.7);height:calc(var(--cw) * 1.4);--cw:3rem}",
      Q + ".mxph-pile > span{position:absolute;top:0}",
      Q + ".mxph-pile .mx-card{--cw:3rem}",
      Q + ".mxph-lbl{margin:0;font:var(--fw-caps) var(--fs-micro)/1.2 var(--font-ui);letter-spacing:.08em;text-transform:uppercase;color:var(--gold-200)}",
      Q + ".mxph-last{margin:0;font:var(--fw-ui) var(--fs-sm)/1.4 var(--font-ui);color:var(--text-2)}",
      Q + ".mxph-foot{margin:0;font:var(--fw-ui) var(--fs-xs)/1.35 var(--font-ui);color:var(--text-2)}",
      Q + ".mxph-run{list-style:none;margin:0;padding:.4rem;display:grid;gap:.25rem;border-radius:var(--r-md);background:var(--ink-2);box-shadow:var(--well-edge)}",
      Q + ".mxph-run li{display:flex;align-items:center;gap:.5rem;min-height:2rem;padding:0 .5rem;border-radius:.5rem;background:var(--ink-3);font:var(--fw-ui-strong) var(--fs-sm)/1.2 var(--font-ui);color:var(--text-1);text-align:left}",
      Q + ".mxph-run li.is-me{box-shadow:inset 0 0 0 2px var(--gold-300)}",
      Q + ".mxph-run li.is-gap{min-height:.8rem;background:none;justify-content:center;color:var(--text-2)}",
      Q + ".mxph-run .mxph-p{flex:none;min-width:1.6rem;font:400 var(--fs-lg)/1 var(--font-display);color:var(--gold-100);text-align:center}",
      Q + ".mxph-run .mxph-n{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
      Q + ".mxph-run .mxph-k{flex:none;color:var(--gold-100);font-variant-numeric:tabular-nums}",
      Q + ".mxph-you{display:grid;gap:.3rem;padding:.6rem .7rem .65rem;border-radius:var(--r-lg);background:linear-gradient(180deg,rgba(231,202,144,.16),rgba(231,202,144,.05));box-shadow:inset 0 0 0 1.5px var(--gold-300);text-align:left}",
      Q + ".mxph-you.is-down{background:linear-gradient(180deg,rgba(232,119,90,.22),rgba(232,119,90,.06));box-shadow:inset 0 0 0 1.5px #e8775a}",
      Q + ".mxph-you.is-out{opacity:.88}",
      Q + ".mxph-you__top{display:flex;flex-wrap:wrap;align-items:baseline;gap:.15rem .6rem}",
      Q + ".mxph-you__top b{font:400 var(--fs-xl)/1 var(--font-display);color:var(--gold-100);white-space:nowrap}",
      Q + ".mxph-you__top span{flex:1 1 9rem;min-width:0;font:var(--fw-ui-strong) var(--fs-sm)/1.25 var(--font-ui);color:var(--text-1);font-variant-numeric:tabular-nums}",
      Q + ".mxph-you__laps{margin:0;font:var(--fw-ui) var(--fs-xs)/1.25 var(--font-ui);color:var(--text-2);font-variant-numeric:tabular-nums}",
      Q + ".mxph-you__line{margin:0;font:var(--fw-ui-strong) var(--fs-sm)/1.3 var(--font-ui);color:var(--text-1)}",
      Q + ".mxph-why{list-style:none;margin:0;padding:0;display:flex;flex-wrap:wrap;gap:.3rem}",
      Q + ".mxph-why li{display:inline-flex;align-items:baseline;gap:.4rem;padding:.18rem .6rem;border-radius:999px;background:var(--ink-3);box-shadow:inset 0 0 0 1px var(--line-1);font:var(--fw-ui-strong) var(--fs-micro)/1.25 var(--font-ui);color:var(--text-1)}",
      Q + ".mxph-why li b{font-variant-numeric:tabular-nums}",
      Q + ".mxph-why li.is-up b{color:#8fe3a3}",
      Q + ".mxph-why li.is-dn b{color:#ff9a8a}",
      Q + ".mxph-tw{list-style:none;margin:0;padding:.4rem;display:grid;gap:.18rem;border-radius:var(--r-md);background:var(--ink-2);box-shadow:var(--well-edge)}",
      Q + ".mxph-tw.is-two{grid-auto-flow:column;grid-template-rows:repeat(var(--rows,20),auto);grid-template-columns:repeat(2,minmax(0,1fr));column-gap:.35rem}",
      Q + ".mxph-tw li{display:grid;grid-template-columns:1.5rem auto minmax(0,1fr) auto;align-items:center;gap:.35rem;min-height:1.75rem;padding:0 .4rem;border-radius:.4rem;background:var(--ink-3);font:var(--fw-ui-strong) var(--fs-micro)/1.2 var(--font-ui);color:var(--text-1);text-align:left}",
      Q + ".mxph-tw:not(.is-two) li{grid-template-columns:1.5rem auto minmax(0,1fr) auto auto;gap:.45rem}",
      Q + ".mxph-tw .mxph-ll{min-width:3.3rem;text-align:right;color:var(--text-2);font-variant-numeric:tabular-nums}",
      Q + ".mxph-tw .mxph-ll.is-fl{color:#d9b3ff}",
      Q + ".mxph-tw .mxph-g{min-width:3.6rem;text-align:right;font-variant-numeric:tabular-nums}",
      Q + ".mxph-stat.is-t b{font:700 var(--fs-lg)/1.15 var(--font-ui)}",
      Q + ".mxph-stat.is-fl b{color:#d9b3ff}",
      Q + ".mxph-flagl{padding:.6rem .8rem;border-radius:var(--r-md);background:#4a1f14;font:var(--fw-ui-strong) var(--fs-md)/1.3 var(--font-ui);color:var(--text-1)}",
      Q + ".mxph-flagl.is-yellow{background:#ffd21f;color:#1a1408}",
      Q + ".mxph-say{margin:0;padding:.55rem .75rem;border-radius:var(--r-md);background:var(--ink-2);font:var(--fw-ui) var(--fs-sm)/1.35 var(--font-ui);color:var(--text-1);text-align:left}",
      Q + ".mxph-say b{margin-right:.35rem;color:#8ec5ff;font:var(--fw-caps) var(--fs-micro)/1.2 var(--font-ui);letter-spacing:.08em;text-transform:uppercase}",
      Q + ".mxph-log{list-style:none;margin:0;padding:.5rem .75rem;display:grid;gap:.3rem;border-radius:var(--r-md);background:var(--ink-2);font:var(--fw-ui) var(--fs-xs)/1.35 var(--font-ui);color:var(--text-2);text-align:left}",
      Q + ".mxph-log li:first-child{color:var(--text-1)}",
      Q + ".mxph-tw.is-two li{grid-template-columns:1.05rem auto minmax(0,1fr) auto;gap:.2rem;padding:0 .3rem 0 .15rem}",
      /* mxfix1 (review fix): the condensed face ships with the game (mxwar/assets/fonts/, SIL OFL 1.1; the same files and family name as mxwar/index.html) */
      '@font-face{font-family:"MXW Barlow Condensed";src:url("../mxwar/assets/fonts/barlowcondensed-600-latin.woff2") format("woff2");font-weight:600;font-style:normal;font-display:swap;unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD}',
      '@font-face{font-family:"MXW Barlow Condensed";src:url("../mxwar/assets/fonts/barlowcondensed-700-latin.woff2") format("woff2");font-weight:700;font-style:normal;font-display:swap;unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD}',
      Q + ".mxph-tw.is-two .mxph-n," + Q + ".mxph-tw.is-two .mxph-g," + Q + ".mxph-tw.is-two .mxph-p{font-family:\"MXW Barlow Condensed\",\"Barlow Condensed\",\"Roboto Condensed\",\"sans-serif-condensed\",\"Arial Narrow\",\"Avenir Next Condensed\",\"Bahnschrift Condensed\",sans-serif;font-size:.8125rem}",
      Q + ".mxph-tw.is-two .mxph-n{font-weight:600;letter-spacing:.01em}",
      Q + ".mxph-tw.is-two .mxph-p{font-weight:700}",
      Q + ".mxph-tw.is-two .mx-pl{min-width:1.85em;padding:.06rem .16rem .06rem .45em}",
      Q + ".mxph-tw li.is-me{box-shadow:inset 0 0 0 2px var(--gold-300)}",
      Q + ".mxph-tw li.is-down{background:#4a1f14;box-shadow:inset 0 0 0 1.5px #e8775a}",
      Q + ".mxph-tw li.is-out{opacity:.6}",
      Q + ".mxph-tw .mxph-p{font:400 var(--fs-micro)/1 var(--font-display);color:var(--gold-100);text-align:right;font-variant-numeric:tabular-nums}",
      Q + ".mxph-tw .mx-pl{font-size:var(--fs-micro);min-width:2em;padding:.05rem .2rem .05rem .5em}",
      Q + ".mxph-tw .mxph-n{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
      Q + ".mxph-tw .mxph-g{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}",
      Q + ".mxph-tw li.is-down .mxph-g{color:#ffb4a3;font-weight:800}",
      Q + ".mxph-tw li.is-fight{background:#4a1418;box-shadow:inset 0 0 0 1.5px #d9453b}",
      Q + ".mxph-tw li.is-fight .mxph-g{color:#ffb4a3;font-weight:800;letter-spacing:.04em}",
      Q + ".mxph-teams{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.5rem}",
      Q + ".mxph-team{display:flex;align-items:center;justify-content:center;gap:.4rem;min-height:3rem;padding:.4rem .5rem;border:0;border-radius:var(--r-md);background:var(--ink-2);box-shadow:inset 0 0 0 1px var(--line-1);color:var(--text-1);font:var(--fw-ui-strong) var(--fs-sm)/1.2 var(--font-ui);cursor:pointer}",
      Q + ".mxph-team[aria-pressed=true]{box-shadow:inset 0 0 0 2.5px var(--gold-300);background:var(--ink-3)}",
      Q + ".mxph-team i{display:block;width:1.1rem;height:1.1rem;border-radius:.25rem;background:var(--mk,#888);box-shadow:inset 0 0 0 1px rgba(255,255,255,.3)}",
      Q + ".mxph-team:focus-visible{outline:none;box-shadow:var(--focus-ring)}",
      Q + ".mxph-num{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:.5rem;align-items:center}",
      Q + ".mxph-num input{min-height:3rem;font:800 var(--fs-xl)/1 var(--font-ui);text-align:center;letter-spacing:.05em}",
      Q + ".mxph-num input[aria-invalid=true]{box-shadow:inset 0 0 0 2px #ff9d8a}",
      Q + ".mxph-nst{margin:0;min-height:1.2em;font:var(--fw-ui) var(--fs-sm)/1.35 var(--font-ui);color:var(--text-2)}",
      Q + ".mxph-nst.is-bad{color:#ffb4a6}",
      Q + ".mxph-nst.is-ok{color:#9fe0a8}",
      Q + ".mxph-free{display:flex;flex-wrap:wrap;justify-content:center;gap:.4rem}",
      Q + ".mxph-free:empty{display:none}",
      Q + ".mxph-free button{min-width:3.2rem;min-height:2.75rem !important}",
      Q + ".mxph-taken{margin:0;text-align:left;border-radius:var(--r-md);background:var(--ink-2);box-shadow:var(--well-edge)}",
      Q + ".mxph-taken summary{min-height:2.75rem;display:flex;align-items:center;padding:0 .85rem;font:var(--fw-ui-strong) var(--fs-sm)/1.2 var(--font-ui);color:var(--text-1);cursor:pointer}",
      Q + ".mxph-taken ul{list-style:none;margin:0;padding:.2rem .7rem .7rem;display:flex;flex-wrap:wrap;gap:.3rem .5rem;max-height:12rem;overflow:auto}",
      Q + ".mxph-taken li{font:var(--fw-ui) var(--fs-xs)/1.35 var(--font-ui);color:var(--text-2)}",
      Q + ".mxph-taken li b{color:var(--text-1)}",
      Q + ".mxph-rs{list-style:none;margin:0;padding:0;display:grid;gap:.3rem;text-align:left}",
      Q + ".mxph-rs li{display:flex;align-items:center;gap:.5rem;min-height:2rem;padding:.2rem .5rem;border-radius:.5rem;background:var(--ink-2);font:var(--fw-ui) var(--fs-sm)/1.2 var(--font-ui);color:var(--text-1)}",
      Q + ".mxph-rs li i{flex:none;width:.85rem;height:.85rem;border-radius:50%;background:var(--seat,#888)}",
      Q + ".mxph-rs li span{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
      Q + ".mxph-rs li em{flex:none;font-style:normal;color:var(--text-2)}"
    ].join("\n");
    document.head.appendChild(st);
  }
  function ord(n) { var t = n % 100; return n + ((t >= 11 && t <= 13) ? "th" : (["th", "st", "nd", "rd"][n % 10] || "th")); }
  function plural(n, w) { return n + " " + w + (n === 1 ? "" : "s"); }
  function mkStyle(mk) { return mk ? "--mk:" + mk[0] + ";--mk-ink:" + mk[1] : ""; }
  /* number 19: a tap on a rider's name in the timing or the running order opens his card (mxwar/rcard.js: picture, bars, sentence, form); the TV sends the year and the forms (st.yr, st.fm) */
  function rcAt(nm, pl, mk) { return nm && mk ? ' data-rcn="' + String(nm).replace(/"/g, "&quot;") + '" data-rcp="' + pl + '" data-rck="' + mk[0] + "|" + mk[1] + '"' : ""; }
  document.addEventListener("click", function (e) {
    var li = e.target.closest && e.target.closest("[data-rcn]"), RC = window.MXWar && window.MXWar.RCard; if (!li || !RC) return;
    var k = li.getAttribute("data-rck").split("|"), nm = li.getAttribute("data-rcn"), S = RC.state || {}, f = S.fm && S.fm[nm];
    RC.overlay({ name: nm, num: li.getAttribute("data-rcp"), color: k[0], accent: RC.accent(k), year: S.yr || 0, form: f ? { w: f[0], t: f[1] } : null, duels: f && f[2] });
  });
  function mkOf(b) { return MXA && MXA.mk ? MXA.mk(b) : ["#3a3a44", "#fff"]; }
  function card(id, cls) { return '<div class="mx-card' + (id != null ? " is-up" : "") + (cls ? " " + cls : "") + '">' + (MXA && MXA.cardInner ? MXA.cardInner(id) : "") + "</div>"; }
  function chip(id) { return id == null || !MXA ? "" : '<span class="mx-tw__c' + (MXA.chipRed(id) ? " is-red" : "") + '">' + MXA.chip(id) + "</span>"; }
  function plate(p, mk, red) { return p == null ? "" : '<span class="mx-pl' + (red ? " is-red" : "") + '" style="' + mkStyle(mk) + '">' + p + "</span>"; }
  function cardName(id) { if (id == null || !MXA) return ""; var c = MXA.info(id), R = { 11: "Jack", 12: "Queen", 13: "King", 14: "Ace", 15: "Joker" }; return c.r === 15 ? "a Joker" : (c.r === 14 || c.r === 8 ? "an " : "a ") + (R[c.r] || c.r) + ({ S: " of Spades", H: " of Hearts", D: " of Diamonds", C: " of Clubs", J: "" }[c.s] || ""); }
  function remember() { try { return JSON.parse(localStorage.getItem(LKEY) || "null") || {}; } catch (e) { return {}; } }
  /* number 33 (the CEO, 2026-12-26): "How do you say your name?": first, last and how each is said; kept on this phone, sent with Ready; the TV's announcers use it */
  var SAYK = "bg_mxwar_mysay", SN = function () { return window.MXWar && MXWar.SayNames || null; };
  function mySay(name) { var S = SN(), p = null; try { p = JSON.parse(localStorage.getItem(SAYK) || "null"); } catch (e) { p = null; } p = S && S.clean(p); return p || (S ? Object.assign({ sf: "", sl: "" }, S.split(name || "")) : { f: name || "", l: "", sf: "", sl: "" }); }
  function keepSay(p) { try { localStorage.setItem(SAYK, JSON.stringify(p)); } catch (e) { } }
  function sayLine(p, bike, long) { var S = SN(), c = S && S.clean(p); if (!c) return long ? "The announcers use last names, and now and then first and last." : "Tell the announcers"; if (long) return S.note(c, bike); var v = S.voice(c); return "They call you " + (v.last ? S.spoken(c) : v.first ? c.f : "the " + bike + " rider"); }
  function sayHTML(esc, p, bike, open) { var inp = function (k, lab, ph) { return "<label>" + lab + '<input class="bg-input" type="text" maxlength="60" autocomplete="off" autocapitalize="words" spellcheck="false" data-sy="' + k + '" value="' + esc(p[k] || "") + '" placeholder="' + ph + '"></label>'; };
    return '<details class="mxph-say" id="mxSay"' + (open ? " open" : "") + '><summary><b>How do you say your name?</b><small id="mxSayS">' + esc(sayLine(p, bike)) + "</small></summary>" +
      '<div class="mxph-say2">' + inp("f", "First name", "First") + inp("l", "Last name", "Last") + inp("sf", "First sounds like", "MAV-er-ick") + inp("sl", "Last sounds like", "COO-per") + '</div><p class="mxph-nst" id="mxSayN" aria-live="polite">' + esc(sayLine(p, bike, true)) + "</p>" + (window.MXWar && MXWar.SayClose ? MXWar.SayClose.html("ph", 0).replace('data-sayo role="status" aria-live="polite"></p>', 'data-sayo role="status" aria-live="polite">' + esc(sayMsg && Date.now() - sayMsg.at < 20000 ? sayMsg.t : "") + "</p>") : "") + "</details>"; }
  /* Save (the CEO, 2026-12-26: "there should be a save button, and it will literally save your name into the game right there and then"): kept on this phone and sent to the TV at once; the TV answers and says the name out loud */
  var sayCb = null, sayT = 0, sayMsg = null; if (window.MXWar && MXWar.SayClose) MXWar.SayClose.host("ph", { save: function (p, cb0) { keepSay(p); su.say = null; try { localStorage.setItem("bg_mxwar_riderset", String(Date.now())); } catch (e) { } clearTimeout(sayT);
    var cb = function (t) { sayMsg = { t: t, at: Date.now() }; cb0(t); var o = document.querySelector('[data-sayroot="ph"] [data-sayo]'); if (o && o.textContent !== t) o.textContent = t; };   /* (Save's answer outlives a new screen: the phone's screen is made again at every message from the TV, and the answer went with it, mostly within half a second) */
    sayCb = cb; cb("Saving\u2026");
    if (window.MXSaySend && MXSaySend(p)) sayT = setTimeout(function () { sayCb = null; cb("Saved on this phone. The TV takes it when the race starts."); }, 3500); else { sayCb = null; cb("Saved on this phone. The TV takes it when the race starts."); } } });
  document.addEventListener("input", function (e) { if (e.target && e.target.getAttribute && e.target.getAttribute("data-sy")) sayMsg = null; }, true);   /* (typing again: the old answer is over) */
  window.MXSayAck = function (d) { if (!sayCb) return; clearTimeout(sayT); var cb = sayCb; sayCb = null; cb(d && d.call ? "Saved in the game. The TV says it now: " + d.call + "." : "Saved in the game."); };
  function keepPick(num, bike) { try { localStorage.setItem(LKEY, JSON.stringify({ num: num, bike: bike })); } catch (e) { } }
  function cleanNum(v) { return String(v == null ? "" : v).replace(/\D/g, "").slice(0, 3); }

  var held = null, PH = null; document.addEventListener("focusout", function (e) { if (!held || !(e.target && e.target.getAttribute && e.target.getAttribute("data-sy"))) return; setTimeout(function () { var a = document.activeElement; if (!held || a && a.getAttribute && a.getAttribute("data-sy")) return; var h = held; held = null; PH.show(h[0], h[1], h[2]); }, 300); });   /* (the box is left: the screen the TV sent meanwhile; after a tap's click) */
  P.definePhone(ID, PH = {
    show: function (st, ask, api) {
      css(); if (window.MXWar && MXWar.RCard) MXWar.RCard.state = { yr: st.yr, fm: st.fm };   /* number 19: what a rider card needs from the TV */
      if (fanShow(st, api)) return;   /* fix49: qualifying, the picks and the fantasy points have screens of their own (below) */
      var esc = api.esc, me = st.me || {}, R = st.race, se = st.season, pn = st.panel;
      var A = api.ask && api.ask.st ? api.ask : null;
      var asking = !st.afk && api.asking() && !!A && A.st.step === st.step && sentStep !== st.step;
      var kind = asking ? A.st.ask : null;
      if (autoLocal != null && autoLocal === !!st.auto) autoLocal = null;
      if (autoLocal != null && Date.now() - autoAt > 2000) { autoAt = Date.now(); api.view({ auto: autoLocal }); }   // the TV has not confirmed the switch yet: say it again
      if (camLocal != null && ((st.cam && st.cam.id === camLocal) || Date.now() - camAt > 4000)) camLocal = null;   // fix46b: the TV has the camera I asked for (or did not take it)
      var isAuto = autoLocal != null ? autoLocal : !!st.auto;
      var title = "Motocross War", sub = "Watch the TV.";
      if (st.ph === "signup") {
        var my = (st.su && st.su.mine) || {};
        if (asking) { title = "Your bike"; sub = "Pick a team and a number for " + (st.su ? st.su.year + " " + st.su.series : "the season") + "."; }
        else if (my.ready) { title = "#" + my.num + " · " + (my.bike || ""); sub = "Ready. Waiting for the other riders."; }
        else { title = "Sign-up"; sub = "Pick your number and team when the TV asks."; }
      } else if (st.ph === "over" || (se && se.over)) { title = se && se.one ? "Race over" : "Season over"; sub = pn && pn.title ? pn.title : se ? "You finished " + ord(se.place) + " with " + plural(se.pts, "point") : ""; }
      else if (R && (st.ph === "race" || st.ph === "gate")) {
        if (st.cls && !R.inRace) { title = "The " + st.cls.many + " are racing"; sub = st.cls.cls + " " + R.label + (R.over ? "" : R.beat && R.head ? "" : " \u00b7 lap " + R.lap + " of " + R.len) + ". " + st.cls.next; }   /* both classes every race day: the small class races first */
        else if (!R.inRace) { title = "Watching " + R.label; sub = "You're not in this race."; }
        else if (R.gate && st.fly) { title = "Race day"; sub = "The TV flies over " + (st.fly.k === "camp" ? "the campground at " : "") + (st.fly.at || "the track") + ", then to the gate."; }   /* brief 118 */
        else if (R.gate) { title = "On the gate"; sub = R.label + " · " + R.n + " riders. The gate drops on the TV." + (R.cut && R.cut.rule ? " " + R.cut.rule + "." : ""); }
        else if (asking) { title = "Your turn"; sub = "Lap " + R.lap + " of " + R.len + "."; }   /* fix19 (the CEO, 2026-12-22: "I don't want the cards shown"): no war or card words */
        else if (R.out) { title = R.dnf === "crash" ? "Crashed out" : "Out"; sub = "Watch the rest of " + R.label + " on the TV."; }
        else if (R.over) { title = ord(R.place) + " of " + R.n; sub = st.iv ? "" : "Checkered flag. Watch the TV.";   /* (number 15: no race chip while the interview runs) */ }
        else { var py = R.you && R.you.tag === "down" ? "Down: getting going again" : ord(R.you ? R.you.place : R.place) + " of " + R.n; title = py; sub = R.label + (R.beat && R.head ? "" : " · lap " + R.lap + " of " + R.len) + (R.fast ? "" : isAuto ? " · Auto plays for you" : ""); }
        if (R.pz && !R.over) sub = (sub ? sub + (/\.$/.test(sub) ? " " : " · ") : "") + "Paused: the Menu is open on the TV.";   /* (the race stood still with no word on the phones) */
      } else if (pn) {
        var mr = pn.res && pn.res.mine ? pn.res.mine[api.color()] : null;
        if (pn.kind === "results") {   /* mxfix1: a win said like a win ("You win Moto 2!"), a podium like a podium */
          var lb = pn.res && pn.res.label ? pn.res.label : "", pod = mr && mr.p > 1 && mr.p <= 3 && pn.res && pn.res.fin;
          title = mr && mr.p === 1 ? "You win" + (lb ? " " + lb : "") + "!" : pod ? "You finished " + ord(mr.p) + "!" : pn.title;
          sub = mr ? (mr.p === 1 ? (pn.title || "") + " · 1st of " + mr.of : pod ? "On the podium in " + (lb || "the race") + " · " + pn.res.win + " wins" : "You finished " + ord(mr.p) + " of " + mr.of) + (mr.tag ? " · " + mr.tag : "") + (mr.dnf ? " · DNF: crash" : "") + (mr.pts ? " · +" + mr.pts + " pts" : "") : (pn.res ? pn.res.win + " wins" : ""); }
        else if (pn.kind === "lineup") { var ml = pn.mine ? pn.mine[api.color()] : null; title = pn.title; sub = (ml ? (/^seeded/.test(ml) ? "You're " + ml + "." : "You ride " + ml + ".") + " Watch the TV." : "Watch the TV.") + (pn.out ? " " + pn.out : ""); }
        else if (pn.kind === "podium" || pn.kind === "final") { title = pn.title; sub = (pn.pod || []).map(function (x, i) { return (i + 1) + ". " + x; }).join(" · "); }
        else { title = pn.title || "Season standings"; sub = (pn.next ? "Next: " + pn.next : pn.rows && pn.rows.length ? "" : "Watch the TV.") + (pn.out ? " " + pn.out : "") + (pn.sus ? " · " + pn.sus : ""); }
      }
      if (st.cls && !(R && (st.ph === "race" || st.ph === "gate")) && st.ph !== "signup" && st.ph !== "over") sub = (sub && sub !== "Watch the TV." ? sub + (/[.!]$/.test(sub) ? " " : ". ") : "") + (st.ph === "panel" && st.cls.next ? st.cls.next : st.cls.line);   /* (the results and the podium of the small class: no empty phone; between two races only what comes next: "Broc Hepler wins. The 125s are racing." was said after their race) */
      if (st.show) { title = (st.show.k === "pre" ? "Coming up" : "Highlights") + (st.race && st.race.label ? ": " + (st.cls && st.cls.cls ? st.cls.cls + " " : "") + st.race.label : ""); sub = (st.show.f ? st.show.f + " \u00b7 " : "") + (st.show.cap ? st.show.cap + " \u00b7 " : "") + "On the TV."; }   /* number 14: a show is on the TV */
      var who = '<div class="mxph-who' + (asking ? " is-turn" : "") + '" style="--seat:' + esc(me.hex || "#e7ca90") + '">' + (me.plate != null ? plate(me.plate, me.mk, me.red) : '<span class="mxph-tok" aria-hidden="true">' + esc(((me.name || "?").trim().charAt(0) || "?").toUpperCase()) + "</span>") +
        "<div><h1>" + esc(title) + "</h1><p>" + esc(sub) + "</p></div></div>";
      try { document.documentElement.setAttribute("data-mxw", "1"); } catch (e) { }
      try { document.body.classList.toggle("mxph-racing", !!(R && (st.ph === "race" || st.ph === "gate"))); } catch (e) { }
      var html = '<div class="pgph mxph">' + (st.afk ? api.afkHTML("mxTake") : "") + who;
      if (st.show) html += '<button type="button" class="opt bg-btn bg-btn--block opt--seat mxph-go" data-seat="' + (api.seat() || 1) + '" id="mxShowSkip">Skip<small>The TV goes straight on</small></button>';   /* number 14: any phone ends the show */
      if (st.iv) html += '<div class="mxph-box" role="status" style="display:block"><b>Interview</b><br>' + esc(st.iv.w) + ": " + esc(st.iv.t) + '</div><button type="button" class="opt bg-btn bg-btn--block mxph-go" id="mxIvSkip">Skip<small>Straight to the results on the TV</small></button>';   /* number 15: the interview on the TV: its words and Skip */
      if (st.iv) { /* number 15: during an interview the phone shows only its words and Skip (no race chips) */ }
      else if (st.ph === "signup" && st.su) html += asking && kind === "signup" ? signupHTML(st, api) : readyHTML(st, api);
      else if (R && (st.ph === "race" || st.ph === "gate")) {
        if (st.rg && R && R.inRace && !R.out && !R.over) html += rgHTML(st.rg, esc);   /* number 10: the person's choice */
        if (st.fly && st.ph === "gate") html += '<button type="button" class="opt bg-btn bg-btn--block opt--seat mxph-go" data-seat="' + (api.seat() || 1) + '" id="mxFly">Skip the flight<small>Straight to the gate on the TV</small></button>';   /* brief 118: any phone ends the flight before the race */
        if (R.inRace && R.beat) html += liveHTML(st, api);   /* brief 113: the timing page */
        else if (R.inRace) {
          html += '<div class="mxph-stats"><div class="mxph-stat"><b>' + (R.out ? "Out" : R.gate ? "-" : ord(R.you ? R.you.place : R.place)) + "</b><span>of " + R.n + '</span></div><div class="mxph-stat"><b>' + (R.out || R.gate || !R.you ? "-" : R.you.place === 1 ? "Lead" : (R.you.gap || "-")) + "</b><span>to the leader</span></div>" + '<div class="mxph-stat"><b>' + (R.gate ? 0 : R.lap) + "</b><span>lap of " + R.len + "</span></div></div>";
          var handBlock = "";   /* NO CARD BOX (the CEO, 2026-12-21: "the cards shouldn't be on the screen at all ... focus on the race"): the YOU vs TOP CARD panel and the war view are not drawn; Flip and Auto stay */   /* the CEO: always YOU vs the TOP CARD (right under the stats, above everything else); a war at your table adds the war view */
          html += handBlock;
          html += youHTML(R, api);
          if (!R.out && !R.over && !R.fast) html += '<button type="button" class="mxph-auto" role="switch" aria-checked="' + isAuto + '" id="mxAuto"><span>Auto<small>' + (isAuto ? "On: the TV plays your turn every lap" : "Off: you tap Go every lap") + '</small></span><span class="bg-toggle" aria-hidden="true"></span></button>';
          if (asking && (kind === "flip" || kind === "war")) html += '<button type="button" class="opt bg-btn bg-btn--block opt--seat mxph-go" data-seat="' + (api.seat() || 1) + '" id="mxGo">' + "Go<small>Lap " + R.lap + " of " + R.len + "</small></button>" + (!handBlock && R.war && (R.war.won || R.war.lost || R.war.won === false) ? warHTML(R.war) : "");
          else if (handBlock) { /* drawn above, under the stats */ }
          else if (R.war && (R.warOn || R.war.won || R.war.lost)) html += warHTML(R.war);
          else if (!R.gate) html += '<div class="mxph-box' + (R.yellow ? " is-yellow" : "") + '" role="status">' + "<span>" + (R.out ? (R.dnf === "crash" ? "You crashed out of the race" + (R.dw ? ": " + esc(R.dw) : "") + "." : "You're out of the race.") : R.yellow ? "Yellow flag: no passing there." : R.need && !isAuto ? "Wait for the TV to ask you..." : "Watch the TV.") + "</span></div>";
          if (R.cr && !R.out) html += '<p class="mxph-last">' + (R.cr > 1 ? "You crashed " + R.cr + " times and got back on." : "You crashed and got back on.") + "</p>";
        }
        html += rivLine(st, api) + (R.tw && R.tw.length ? timingHTML(R, api, st.rvS) : runHTML(R.top, api));   /* (brief 95 B: his rival and where he is) */
        if (R.hs) html += '<p class="mxph-last">Holeshot: ' + esc(R.hs) + "</p>";
        if (st.cam && st.cam.on && st.cam.modes && st.cam.modes.length) html += camHTML(st.cam, esc);   /* fix46b: the TV camera (phones do not run 3D: this asks the TV) */
      } else if (se) {
        if (!se.one) html += '<div class="mxph-stats"><div class="mxph-stat"><b>' + (se.place && (se.pts > 0 || se.ri > 1) ? ord(se.place) : "-") + "</b><span>season</span></div><div class=\"mxph-stat\"><b>" + se.pts + "</b><span>points</span></div><div class=\"mxph-stat\"><b>" + se.ri + "</b><span>round of " + se.nr + "</span></div></div>";
        if (st.rvR) html += '<p class="mxph-last"><b>You and your rival:</b> ' + esc(st.rvR) + "</p>";
        html += rivHTML(st, api);   /* brief 95 B: this rider's rivals */
        if (se.leader && !se.one) html += '<p class="mxph-last">Red plate (the points leader): ' + esc(se.leader) + "</p>";
      }
      if (pn && pn.kind === "final" && pn.mine && pn.mine[api.color()]) html += '<div class="mxph-stats" aria-label="Your season in numbers">' + pn.mine[api.color()].slice(1).map(function (x) { return '<div class="mxph-stat"><b>' + esc(x[1]) + "</b><span>" + esc(x[0]) + "</span></div>"; }).join("") + "</div>";   /* brief 120: titles, wins, podiums, best place, fantasy points */
      /* brief 107: the champion's panel on the TV: any phone can press Next season (or the same year's other series, or The Victory) */
      if (pn && pn.kind === "final" && pn.nx && pn.nx.length) html += '<div class="mxph-nx" role="group" aria-label="What next">' + pn.nx.map(function (b, i) { return '<button type="button" class="' + (i === 0 ? "opt bg-btn bg-btn--block opt--seat mxph-go" : "bg-btn bg-btn--secondary bg-btn--block mxph-alt") + '" data-seat="' + (api.seat() || 1) + '" data-nx="' + esc(b.id) + '">' + esc(b.label) + "</button>"; }).join("") + "</div>";
      if (pn && pn.kind === "final" && pn.fc) html += '<p class="mxph-last">' + esc(pn.fc) + "</p>";   /* fix49: the fantasy champion */
      if (pn && pn.rows && pn.rows.length && !(R && (st.ph === "race" || st.ph === "gate")) && !st.show && !st.iv) html += listHTML(pn.kind === "results" ? (pn.title || "Results") : (pn.title || "Season standings"), pn.rows, api);   /* the list the TV shows */
      if (st.fan && st.fan.m) html += fanMiniHTML(st.fan.m, api);   /* fix49: this phone's own picks, small, while the round is raced */
      if (st.carry && (st.carry.plate || st.carry.me)) html += '<p class="mxph-last">' + esc([st.carry.me, st.carry.plate].filter(Boolean).join(" ")) + "</p>";   /* the first round of a season handed on: this rider\'s career and the number 1 plate */
      if (R && (st.ph === "race" || st.ph === "gate") && st.lines) html += st.lines.length ? '<ul class="mxph-log" aria-label="What happened">' + st.lines.slice().reverse().map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul>" : "";
      else if (st.line && st.ph !== "signup" && !pn) html += '<p class="mxph-last">' + esc(st.line) + "</p>";
      var tiled = !(st.ph === "signup" && st.su) && !(R && (st.ph === "race" || st.ph === "gate"));   /* (the audit: the tiles above already say the round of 17) */
      if (se && se.pic && !se.over) html += '<img class="mxph-pic" alt="" decoding="async" src="' + esc(se.pic) + '" style="display:block;width:100%;max-width:26rem;aspect-ratio:16/9;object-fit:cover;border-radius:.7rem;margin:.6rem auto" onerror="this.style.display=\'none\'">';   /* the next round\'s photograph, the small one */
      if (se) html += '<p class="mxph-foot">' + esc(se.year + " " + se.name + (se.one ? (se.over ? " · one race" : " · one race · " + se.city) : (tiled ? "" : " · round " + se.ri + " of " + se.nr) + " · " + se.city)) + "</p>";
      html += "</div>";
      var act = document.activeElement, numFocus = act && act.id === "mxNum";
      if (act && act.getAttribute && act.getAttribute("data-sy") && st.ph === "signup" && asking && kind === "signup" && document.getElementById("mxReady")) { held = [st, ask, api]; return; }   /* (a name being typed: this screen stays until the box is left; a new screen at every message from the TV took the box, its letters and the keyboard away) */
      held = null; api.put(html);
      /* fast hands (the CEO, 2026-12-20: "card flips very fast"): the YOU vs TOP CARD panel's cards flip in 0.32 s whenever a new hand arrives (a push that lands mid-flip carries the flip on) */
      if (R && R.beat && R.fast && R.hand && !R.hand.none && !R.gate) {
        var hb = String(R.hand.b); if (flipB !== hb) { flipB = hb; flipAt = Date.now(); }
        var fe = Date.now() - flipAt;
        if (fe < 320) Array.prototype.forEach.call(document.querySelectorAll(".mxph-hand"), function (x) { x.classList.add("mxph-flip"); Array.prototype.forEach.call(x.querySelectorAll(".mx-ci"), function (ci) { ci.style.animationDelay = (-fe) + "ms"; }); });
      }
      // ---- the controls ----
      var go = document.getElementById("mxGo");
      if (go) go.onclick = function () { if (!api.act("flip", {})) return; sentStep = st.step; go.disabled = true; go.innerHTML = "Sent<small>Your turn goes in at the line</small>"; };
      var au = document.getElementById("mxAuto");
      if (au) au.onclick = function () { autoLocal = !isAuto; autoAt = Date.now(); api.view({ auto: autoLocal }); au.setAttribute("aria-checked", String(autoLocal)); au.querySelector("small").textContent = autoLocal ? "On: the TV plays your turn every lap" : "Off: you tap Go every lap"; };
      Array.prototype.forEach.call(document.querySelectorAll("[data-nx]"), function (b) { b.onclick = function () { api.view({ nx: b.getAttribute("data-nx") }); Array.prototype.forEach.call(document.querySelectorAll("[data-nx]"), function (x) { x.disabled = true; }); }; });
      var ssk = document.getElementById("mxShowSkip"); if (ssk) ssk.onclick = function () { ssk.disabled = true; api.view({ show: "skip" }); };   /* number 14 */
      var ivs = document.getElementById("mxIvSkip"); if (ivs) ivs.onclick = function () { ivs.disabled = true; api.view({ iv: "skip" }); };   /* number 15 */
      var fy = document.getElementById("mxFly"); if (fy) fy.onclick = function () { fy.disabled = true; api.view({ fly: "skip" }); setTimeout(function () { if (fy.isConnected) fy.disabled = false; }, 1500); };   /* brief 118 */
      var tk = document.getElementById("mxTake"); if (tk) tk.onclick = function () { api.take(); tk.disabled = true; };
      wireCam(api);
      Array.prototype.forEach.call(document.querySelectorAll("[data-rgl]"), function (b) { b.onclick = function () { var bx = document.getElementById("mxRg"); if (bx) bx.hidden = true; api.view({ rg: { id: +b.getAttribute("data-rgid"), l: +b.getAttribute("data-rgl") } }); }; });
      if (st.ph === "signup" && asking && kind === "signup") wireSignup(st, api, numFocus);
      else if (asking && isAuto && (kind === "flip" || kind === "war")) {   // Auto is on but the TV still asked (the switch crossed the ask): answer it
        var stepNow = st.step;
        setTimeout(function () { if (sentStep === stepNow || !api.asking()) return; if (api.act("flip", {})) sentStep = stepNow; }, 350);
      } else if (asking) api.focusFirst();
      beatDecorate(st, api, isAuto);   /* mxbeat: a beat race: the Flip button with its shot-clock ring (the TV's race clock), Auto at 0, stamped flips */
    },
    reset: function () { try { document.documentElement.removeAttribute("data-mxw"); } catch (e) { } sentStep = ""; autoLocal = null; camLocal = null; camOpen = false; su = { key: "", num: "", bike: "", say: null, sayOpen: false }; bReset(); fanStop(); fp = fanNew(); fq = null; }
  });

  /* fix46b: TV camera: the button names the TV's camera now; it opens the list (the TV's own presets, from the TV: Director, Chase, Broadcast ...); a tap sends {cam: id}
     to the TV, which applies it and shows "Camera: X (set by <name>)" (the last choice wins); the phone marks it at once and the TV's state confirms it */
  function camHTML(cam, esc) {
    var cur = camLocal != null ? camLocal : cam.id, hit = cam.modes.filter(function (m) { return m.id === cur; })[0], nm = hit ? hit.name : cam.name;
    return '<div class="mxph-cam"><button type="button" class="mxph-camb" id="mxCam" aria-expanded="' + camOpen + '" aria-controls="mxCamList"><span>TV camera<small>Now: ' + esc(nm) + '</small></span><span class="mxph-camv" aria-hidden="true">' + (camOpen ? "Close" : "Change") + "</span></button>" +
      '<div class="mxph-camlist" id="mxCamList" role="group" aria-label="TV camera"' + (camOpen ? "" : " hidden") + ">" +
      cam.modes.map(function (m) { var on = m.id === cur; return '<button type="button" class="mxph-camo' + (on ? " is-on" : "") + '" data-cam="' + esc(m.id) + '" data-nm="' + esc(m.name) + '" aria-pressed="' + on + '">' + esc(m.name) + "</button>"; }).join("") + "</div>" +
      /* brief 72: the instant replay: one line while the TV shows one, and a Replay button (the last big moment on the TV; the same {cam} message the camera uses) */
      (cam.rp ? '<p class="mxph-rpl" role="status" style="margin:.5rem 0 0;font-weight:700;letter-spacing:.04em"><span aria-hidden="true" style="display:inline-block;width:.55rem;height:.55rem;border-radius:50%;background:#e0001b;margin-right:.45rem;vertical-align:.05rem"></span>Replay on the TV</p>' : "") +
      (cam.rpOk ? '<button type="button" class="mxph-camo mxph-rpb" id="mxRp" style="margin-top:.5rem;width:100%">' + (cam.rp ? "Back to live on the TV" : "Replay on the TV") + "</button>" : "") + "</div>";
  }
  function rgHTML(rg, esc) {   /* number 10: a strip, three big buttons; no answer = ride clean */
    return '<div class="mxph-rg" id="mxRg" role="group" aria-label="What do you do?"><p class="mxph-last"><b>' + esc(rg.why === "hit" ? rg.nm + " hit you." : rg.nm + " is just ahead.") + '</b></p><div class="mxph-rgb">' +
      [["0", "Ride clean"], ["1", "Lean on him"], ["2", "Take him out"]].map(function (x) { return '<button type="button" class="opt bg-btn bg-btn--block" data-rgid="' + rg.id + '" data-rgl="' + x[0] + '">' + x[1] + "</button>"; }).join("") + "</div></div>";
  }
  function wireCam(api) {
    var rb = document.getElementById("mxRp"); if (rb) rb.onclick = function () { rb.disabled = true; api.view({ cam: "replay" }); setTimeout(function () { if (rb.isConnected) rb.disabled = false; }, 1500); };   /* brief 72 (the TV toggles: a replay on = back to live) */
    var cb = document.getElementById("mxCam"); if (!cb) return;
    var list = document.getElementById("mxCamList"), opts = list ? list.querySelectorAll(".mxph-camo") : [];
    cb.onclick = function () { camOpen = !camOpen; if (list) list.hidden = !camOpen; cb.setAttribute("aria-expanded", String(camOpen)); var v = cb.querySelector(".mxph-camv"); if (v) v.textContent = camOpen ? "Close" : "Change"; };
    Array.prototype.forEach.call(opts, function (b) {
      b.onclick = function () {
        var id = b.getAttribute("data-cam"); camLocal = id; camAt = Date.now(); camOpen = false;
        api.view({ cam: id });
        Array.prototype.forEach.call(opts, function (o) { var on = o === b; o.classList.toggle("is-on", on); o.setAttribute("aria-pressed", String(on)); });
        if (list) list.hidden = true; cb.setAttribute("aria-expanded", "false");
        var v = cb.querySelector(".mxph-camv"); if (v) v.textContent = "Change"; var sm = cb.querySelector("small"); if (sm) sm.textContent = "Now: " + b.getAttribute("data-nm");
      };
    });
  }

  /* brief 113 (the CEO, 2026-12-24: "the rider's seconds, the rider's time and everything, all the other information should be displayed on everybody's phone"): this rider's race at a glance */
  /* the audit: a gap under a second shows two digits ("+0.04", not "+0.0"), longer ones one ("+2.3") */
  function gapFmt(x) { x = Math.abs(+x || 0); return x < 1 ? x.toFixed(2) : x < 60 ? x.toFixed(1) : Math.floor(x / 60) + ":" + (x % 60 < 10 ? "0" : "") + (x % 60).toFixed(1); }
  function gapSec(g) { var m = /^\+?(?:(\d+):)?(\d+(?:\.\d+)?)$/.exec(String(g == null ? "" : g).replace(/\s/g, "")); return m ? (m[1] ? +m[1] * 60 : 0) + +m[2] : null; }
  /* what this rider is doing, said from the timing list: who he chases, who is on his wheel (no number the TV did not send) */
  function doingLine(R) {
    var tw = R.tw, i, me = -1, a, b, ga, gb, who = function (r) { return "#" + r[2] + " " + String(r[3] || "").split(" ").pop(); };
    if (!tw || R.out || R.gate) return ""; for (i = 0; i < tw.length; i++) if (tw[i][0] === R.meS) me = i; if (me < 0) return "";
    a = me > 0 ? tw[me - 1] : null; b = me < tw.length - 1 ? tw[me + 1] : null; var g0 = me === 0 ? 0 : gapSec(tw[me][4]);
    ga = a && g0 != null && gapSec(a[4]) != null ? g0 - gapSec(a[4]) : null; gb = b && g0 != null && gapSec(b[4]) != null ? gapSec(b[4]) - g0 : null;
    if (me === 0) return gb != null && gb < 1.5 ? "Leading, with " + who(b) + " " + gapFmt(gb) + " s behind." : "Leading the race on your own.";
    if (ga != null && ga < 0.6 && gb != null && gb < 0.6) return "Squeezed: " + who(a) + " just ahead, " + who(b) + " on your wheel.";
    if (ga != null && ga < 0.6) return "On the back wheel of " + who(a) + " (" + gapFmt(ga) + " s).";
    if (gb != null && gb < 0.6) return "Defending against " + who(b) + " (" + gapFmt(gb) + " s behind).";
    return ga != null ? "Chasing " + who(a) + ", " + gapFmt(ga) + " s ahead." : "";
  }
  function liveHTML(st, api) {
    var R = st.race, y = R.you, esc = api.esc, pre = R.gate || !y, cell = function (v, l, c) { return '<div class="mxph-stat' + (c ? " " + c : "") + '"><b>' + esc(v) + "</b><span>" + l + "</span></div>"; };
    var h = '<div class="mxph-stats">' + cell(R.out ? "Out" : pre ? "-" : ord(y.place), "of " + R.n) + cell(R.out || pre ? "-" : y.place === 1 ? "Lead" : y.gap || "-", "to the leader") + cell(R.out || pre || y.place === 1 || y.int == null ? "-" : "+" + gapFmt(y.int), "to the rider ahead") +
      cell(pre ? "-" : y.last || "-", y && y.l1 && !pre ? "first lap" : "last lap", "is-t") + cell(pre ? "-" : y.best || "-", y && y.fl ? "best · race's fastest" : "best lap", "is-t" + (y && y.fl ? " is-fl" : "")) + cell(R.gate ? "-" : String(R.lap), "lap of " + R.len) + "</div>";
    var dl = doingLine(R); if (dl && !R.out) h += '<p class="mxph-doing" role="status">' + esc(dl) + "</p>";
    if (!R.gate && (R.out || R.yellow || (y && y.tag === "down"))) h += '<div class="mxph-flagl' + (R.yellow && !R.out ? " is-yellow" : "") + '" role="status">' + (R.out ? (R.dnf === "crash" ? "You crashed out of the race" + (R.dw ? ": " + esc(R.dw) : "") + "." : "You're out of the race.") : y && y.tag === "down" ? "You are down" + (R.dw ? ": " + esc(R.dw) : "") + ". Getting back on..." : "Yellow flag: no passing there.") + "</div>";
    else if (!R.gate && R.cr) h += '<p class="mxph-last">You went down once and got back on.</p>';
    if (y && y.line) h += '<div class="mxph-you"><p class="mxph-you__line">' + esc(y.line) + "</p></div>";
    if (st.say) h += '<p class="mxph-say"><b>' + esc(st.say[0]) + "</b> " + esc(st.say[1]) + "</p>";
    return h;
  }
  /* brief 95 B (the CEO, 2026-12-23: "real competition between any 2 riders ... bad blood could exist between them for years"): this rider's rivals, from the TV (games/mxwar.js rivSt; every word is mxwar/rivals.js's) */
  function rivHTML(st, api) {
    var L = st.rv, esc = api.esc; if (!L || !L.length) return "";
    return '<p class="mxph-lbl">' + (L.length > 1 ? "Your rivals" : "Your rival") + '</p><div class="mxph-rvs">' + L.map(function (r, i) {
      return '<div class="mxph-rv' + (r[5] ? " is-blood" : "") + '"><span class="mxph-rv__who">' + plate(r[1], r[2], r[3]) + "<b>" + esc(r[0]) + '</b><em>' + esc(r[6]) + '</em></span><span class="mxph-rv__h"><i style="width:' + Math.max(4, r[4]) + '%"></i></span><span class="mxph-rv__y">' + esc(r[7]) + "</span>" +
        '<span class="mxph-rv__s">' + (r[8] ? "<b>" + esc(r[8]) + "</b> · " : "") + esc(r[9]) + "</span>" + (i === 0 && r[10] && r[10].length ? '<span class="mxph-rv__s">' + r[10].map(esc).join("<br>") + "</span>" : "") + "</div>"; }).join("") + '</div><p class="mxph-foot">Rivalries are made up by the game from its own races.</p>';
  }
  function rivLine(st, api) {
    var R = st.race, esc = api.esc, r = st.rv && st.rv[0], tw = R && R.tw, a = null, b = null, i; if (!r || !tw || st.rvS == null || !R.inRace) return "";
    for (i = 0; i < tw.length; i++) { if (tw[i][0] === R.meS) a = i; if (tw[i][0] === st.rvS) b = i; } if (a == null || b == null) return "";
    var tag = tw[b][5], n = Math.abs(a - b), t = R.gate ? r[7] : tag === "out" || tag === "pits" ? "Out of the race." : tag === "fight" ? "He is fighting: his clock is stopped." : tag === "down" ? "He is down." : ord(tw[b][1]) + ", " + (n === 1 ? "right " + (b < a ? "ahead of" : "behind") + " you" : plural(n, "place") + (b < a ? " ahead" : " behind")) + ".";
    return '<div class="mxph-rv1' + (r[5] ? " is-blood" : "") + (n === 1 && !R.gate ? " is-near" : "") + '" role="status">' + plate(r[1], r[2], r[3]) + "<span><b>Your rival " + esc(r[0]) + ":</b> " + esc(t) + "</span></div>";
  }
  function warHTML(w) {
    return "";   /* NO CARD BOX on the phone (the CEO, 2026-12-21): no war cards drawn; the Flip / Lay war cards button stays */
    var down = Math.min(3, w.down || 0), h = '<div class="mxph-box is-war" role="status"><span class="mxph-pile" aria-hidden="true">';
    for (var i = 0; i < down; i++) h += '<span style="left:' + (i * 0.35) + 'rem">' + card(null) + "</span>";
    h += '<span style="left:' + (down * 0.35 + .2) + 'rem">' + card(w.up, w.won ? "is-win" : "") + "</span></span><span>" +
      (w.n > 1 ? (w.n === 2 ? "Double war" : w.n === 3 ? "Triple war" : "War x" + w.n) : "War") + ": " + (w.down || 0) + " down, the 4th up: " + cardName(w.up) + "." +
      (w.won ? " You win the war!" : w.lost === "out" ? " You lose it: crashed out." : w.lost === "remount" ? " You lose it: down, and you remount." : w.won === false ? " You lose the war." : "") + "</span></div>";
    return h;
  }
  /* YOU vs the TOP CARD (brief-47 D): the rider's last hand from the TV (race.js handView): his card, the table's top card, WIN / LOSE / TIED -> WAR, his stack
     before -> after; it stays until the next hand; a war at his table adds the war view; a war elsewhere is one line */
  function handHTML(R, api) {
    var h = R.hand, esc = api.esc; if (!h) return "";
    var cls = "mxph-box mxph-hand", word, sub = "", d = (h.after | 0) - (h.before | 0), stack = (h.before | 0) + " \u2192 " + (h.after | 0) + " cards" + (d ? " (" + (d > 0 ? "+" : "") + d + ")" : "");
    if (h.none) {
      var why = h.why === "flag" ? "The flag has fallen: the stacks are final. Most cards wins." : h.why === "finished" ? "You have taken the flag. No more cards." : h.why === "crash" ? "You crashed out: no more cards." : h.why === "cards" ? "You are out of cards." : h.why === "down" ? "You are down: no card this hand." : "No card this hand.";
      return '<div class="' + cls + ' is-none" data-b="' + esc(h.b) + '" role="status" aria-label="No card. ' + esc(why) + '"><b class="mxph-hand__res">NO CARD</b><p class="mxph-hand__why">' + esc(why) + "</p></div>";
    }
    if (h.war > 0) { cls += " is-war"; word = "WAR"; sub = (h.tied ? "Tied for the top card. " : "") + (h.res === "win" ? "You won the " : "You lost the ") + (h.war === 2 ? "double " : h.war === 3 ? "triple " : "") + "war"; }
    else if (h.res === "win") { cls += " is-won"; word = "WIN"; sub = "You beat the top card"; }
    else if (h.res === "lose") { cls += " is-lost"; word = "LOSE"; sub = "The top card takes it"; }
    else if (h.res === "tie") { cls += " is-tie"; word = "DEAD HEAT"; sub = "Nobody takes the pot"; }
    else { cls += " is-alone"; word = "ALONE"; sub = "Your card goes back to your stack"; }
    var topSide = h.top != null ? '<figure class="mxph-hand__s"><figcaption>' + (h.topPl != null ? plate(h.topPl, h.topMk, h.topRed) : "") + "<span>" + esc(h.topN || "Top card") + "</span></figcaption>" + card(h.top, h.res === "lose" ? "is-win" : "") + "</figure>" :
      '<figure class="mxph-hand__s is-empty"><figcaption><span>Top card</span></figcaption>' + card(null) + "</figure>";
    var aria = (h.res === "alone" ? "Your card " + cardName(h.c) + ", on your own." : "You " + cardName(h.c) + " against " + (h.top != null ? cardName(h.top) : "the top card") + ": " + word + ".") + " Your stack " + stack + ".";
    return '<div class="' + cls + '" data-b="' + esc(h.b) + '" role="status" aria-label="' + esc(aria) + '"><div class="mxph-hand__row"><figure class="mxph-hand__s"><figcaption>' + (h.mePl != null ? plate(h.mePl, h.meMk, h.meRed) : "") + '<span>You</span></figcaption>' + card(h.c, h.res === "win" ? "is-win" : "") + "</figure>" +
      '<div class="mxph-hand__mid"><b class="mxph-hand__res">' + esc(word) + "</b><span>" + esc(sub) + "</span></div>" + topSide + "</div>" +
      '<p class="mxph-hand__stack">Stack ' + esc(stack) + "</p>" +
      (h.el && !h.war ? '<p class="mxph-hand__note">' + (h.el.n > 1 ? (h.el.n === 2 ? "Double war" : h.el.n === 3 ? "Triple war" : "War x" + h.el.n) : "War") + " at the front: " + esc((h.el.nm || []).join(" vs ")) + "</p>" : "") + "</div>";
  }
  /* the YOU readout: this rider's place and gap now, the last and best lap, and what the lap just ridden was worth (the TV computed it) */
  function secT(x) { x = Math.abs(+x || 0); return x.toFixed(1) + " s"; }
  function youHTML(R, api) {
    var y = R.you; if (!y) return "";
    var esc = api.esc;
    var gap = R.gate ? "the gate drops on the TV" : y.tag === "fight" ? "fighting: his clock is stopped" : y.tag === "down" ? "down: getting going again" : y.tag === "out" ? "crashed out of the race" : y.tag === "pits" ? "pulled off the track" : y.place === 1 ? "leading the race" : (y.gap || "") + " to the leader" + (y.int != null ? " · " + secT(y.int) + " to the rider ahead" : "");
    return '<div class="mxph-you' + (y.tag === "down" ? " is-down" : "") + (y.tag === "out" || y.tag === "pits" ? " is-out" : "") + '" role="status"><div class="mxph-you__top"><b>' + (R.gate ? "On the gate" : ord(y.place) + " of " + y.of) + "</b><span>" + esc(gap) + "</span></div>" +
      '<p class="mxph-you__laps">' + (y.l1 ? "First lap " : "Previous lap ") + esc(y.last || "-") + " · Best " + esc(y.best || "-") + (y.fl ? " · fastest of the race" : "") + "</p>" +
      (y.line ? '<p class="mxph-you__line">' + esc(y.line) + "</p>" : "") +
      '<p class="mxph-you__red">' + (R.red ? '<span class="mx-pl is-red">' + esc(R.red.pl == null ? "-" : R.red.pl) + "</span> Red plate: " + esc(R.red.n) + (R.red.me ? " (you)" : "") : "Red plate: nobody yet") + "</p>" +
      (y.why && y.why.length ? '<ul class="mxph-why" aria-label="What the lap was worth">' + y.why.map(function (w) { return '<li class="' + (w[2] > 0 ? "is-up" : w[2] < 0 ? "is-dn" : "") + '"><span>' + esc(w[0]) + "</span>" + (w[1] ? "<b>" + esc(w[1]) + "</b>" : "") + "</li>"; }).join("") + "</ul>" : "") + "</div>";
  }
  /* the timing: every rider (two compact columns for a big gate), the gap in seconds or the laps down, DNF; this rider's row is ringed */
  /* mxfix1: two columns (a big gate) write the surname in a condensed face (the TV sends it: r[11], art.js shortNames, the same rule as everywhere) and the
     gaps short (r[10]: "+2.09", "+1:10.3"), so the names read in full on a phone */
  function timingHTML(R, api, rv) {
    var tw = R.tw, esc = api.esc, n = tw.length, two = false;   /* (brief 113: one list for every gate: place, number, name, last lap, gap) */
    var mine = two && !tw.every(function (r) { return r[11]; }) && MXA && MXA.shortNames ? MXA.shortNames(tw.map(function (r) { return String(r[3] || ""); })) : null;
    var h = '<p class="mxph-lbl">Timing · last lap · gap to the leader' + (R.fl ? " · fastest lap " + esc(R.fl) : "") + '</p><ol class="mxph-tw' + (two ? " is-two" : "") + '" style="--rows:' + Math.ceil(n / 2) + '" aria-label="Timing">';
    var cutAt = {}; if (R.cut && R.cut.ls) R.cut.ls.forEach(function (l) { cutAt[l[0]] = l; });   /* brief-47 F1: the advance line falls under the row at the cut, in the live order */
    tw.forEach(function (r, i) {
      var short = r[11] || (mine ? mine[i] : String(r[3] || "").split(" ").pop()), tag = r[5], gap = two && typeof r[10] === "string" ? r[10] : r[4], cl = cutAt[i + 1];
      h += '<li class="' + (r[0] === R.meS ? "is-me" : "") + (rv != null && r[0] === rv ? " is-rival" : "") + (tag === "down" ? " is-down" : "") + (tag === "fight" ? " is-fight" : "") + (tag === "out" || tag === "pits" ? " is-out" : "") + (cl ? " is-cut" + (cl[2] ? " is-cut2" : "") : "") + '"' + (cl ? ' data-cut="' + esc(cl[1]) + '"' : "") + rcAt(r[3], r[2], r[8]) + '><span class="mxph-p">' + r[1] + "</span>" + plate(r[2], r[8], r[9]) + '<span class="mxph-n">' + esc(two ? short : r[3]) + '</span><span class="mxph-ll' + (r[7] ? " is-fl" : "") + '">' + esc(tag === "down" || tag === "out" || tag === "pits" || tag === "fight" ? "" : r[6] || "") + '</span><span class="mxph-g">' + esc(gap) + "</span></li>";
    });
    return h + "</ol>" + (R.cut && R.cut.rule ? '<p class="mxph-cutrule">' + esc(R.cut.rule) + "</p>" : "");
  }
  /* the results and the season standings the TV shows, on every phone too (the TV sends the rows: place, plate, name, the row's last words; c = the seat colour of a person) */
  function listHTML(lbl, rows, api) {
    var esc = api.esc, me = api.color(), h = '<p class="mxph-lbl">' + esc(lbl) + '</p><ol class="mxph-run" aria-label="' + esc(lbl) + '">';
    rows.forEach(function (r) { if (!r) { h += '<li class="is-gap" aria-hidden="true">...</li>'; return; } var mine = !!r.c && r.c === me; h += '<li class="' + (mine ? "is-me" : "") + '"><span class="mxph-p">' + r.p + "</span>" + plate(r.pl, r.mk, r.red) + '<span class="mxph-n">' + esc(r.nm) + (mine ? " (you)" : "") + '</span><span class="mxph-k">' + esc(r.x || "") + "</span></li>"; });
    return h + "</ol>";
  }
  function runHTML(top, api) {
    if (!top || !top.length) return "";
    var esc = api.esc, h = '<p class="mxph-lbl">Running order</p><ol class="mxph-run" aria-label="Running order">';
    top.forEach(function (r, i) {
      if (i > 0 && r.p > top[i - 1].p + 1) h += '<li class="is-gap" aria-hidden="true">...</li>';
      h += '<li class="' + (r.me ? "is-me" : "") + '"' + rcAt(r.nm, r.pl, r.mk) + '><span class="mxph-p">' + r.p + "</span>" + plate(r.pl, r.mk, r.red) + '<span class="mxph-n">' + esc(r.nm) + (r.me ? " (you)" : "") + '</span><span class="mxph-k">' + (r.k < 0 ? "out" : "") + "</span></li>";
    });
    return h + "</ol>";
  }
  function readyHTML(st, api) {
    var esc = api.esc, rs = st.su.riders || [];
    return '<p class="mxph-lbl">This table · ' + rs.filter(function (r) { return r.ready; }).length + " of " + rs.length + ' ready</p><ul class="mxph-rs">' + rs.map(function (r) {
      return '<li style="--seat:' + esc(r.hex) + '"><i aria-hidden="true"></i><span>' + esc(r.n) + (r.cpu ? " · computer" : "") + "</span>" + (r.ready ? plate(r.num, mkOf(r.bike), false) + '<span class="mx-mk" style="' + mkStyle(mkOf(r.bike)) + '">' + esc(r.bike) + "</span>" : "<em>choosing...</em>") + "</li>";
    }).join("") + "</ul>";
  }
  /* (the CEO, 2026-12-26: "There's also no options for me to pick my team and number and how to say my name. This is party mode on the Fire Stick.") YOUR RIDER IN THE LOBBY, before Start (play.html showLobby):
     team, number, how your name is said; kept on this phone; the sign-up after Start then answers by itself, or asks again when the number is a real rider's that season */
  var SETK = "bg_mxwar_riderset", MKS = ["Honda", "Yamaha", "Kawasaki", "KTM", "Suzuki", "Husqvarna", "GasGas", "Triumph", "Ducati", "Beta"];
  function lobbySet() { try { return Date.now() - (+localStorage.getItem(SETK) || 0) < 6 * 3600e3; } catch (e) { return false; } }
  window.MXRider = { make: function (name) {
    css(); var el = document.createElement("section"), r = remember(), p = { bike: MKS.indexOf(r.bike) >= 0 ? r.bike : "Honda", num: r.num == null ? "" : String(r.num), say: mySay(name) };
    el.className = "mxph mxph-lob"; el.setAttribute("aria-label", "Your rider");
    el.innerHTML = '<h2 class="title" style="font-size:1.5rem;margin:.2rem 0 .4rem">Your rider</h2><p class="mxph-lbl">Team</p><div class="mxph-teams" role="group" aria-label="Team">' + MKS.map(function (b) { return '<button type="button" class="mxph-team" data-bike="' + b + '" aria-pressed="' + (b === p.bike) + '" style="' + mkStyle(mkOf(b)) + '"><i aria-hidden="true"></i>' + b + "</button>"; }).join("") + "</div>" +
      '<p class="mxph-lbl">Number</p><div class="mxph-num"><input class="bg-input" type="text" inputmode="numeric" maxlength="3" autocomplete="off" aria-label="Your number (empty: any free number)" placeholder="Any" value="' + bEsc(p.num) + '" data-rn></div>' + sayHTML(bEsc, p.say, p.bike, true) + '<p class="mxph-nst is-ok" data-rk aria-live="polite"></p>';
    var q = function (s) { return el.querySelector(s); }, inp = q("[data-rn]");
    function paint(k) { q("#mxSayS").textContent = sayLine(p.say, p.bike); q("#mxSayN").textContent = sayLine(p.say, p.bike, true); q("[data-rk]").textContent = k || lobbySet() ? "Saved: " + p.bike + ", " + (p.num === "" ? "any free number" : "#" + p.num) + "." : ""; }
    function keep() { keepPick(p.num, p.bike); try { localStorage.setItem(SETK, String(Date.now())); } catch (e) { } paint(1); }
    el.addEventListener("click", function (e) { var b = e.target.closest && e.target.closest(".mxph-team"); if (!b) return; p.bike = b.getAttribute("data-bike"); Array.prototype.forEach.call(el.querySelectorAll(".mxph-team"), function (x) { x.setAttribute("aria-pressed", String(x === b)); }); keep(); });
    el.addEventListener("input", function (e) { if (e.target === inp) { var v = cleanNum(inp.value); if (v !== inp.value) inp.value = v; p.num = v; keep(); return; } var k = e.target.getAttribute && e.target.getAttribute("data-sy"); if (k) { p.say[k] = e.target.value; keepSay(p.say); su.say = null; keep(); } });
    paint(); if (window.MXWar && MXWar.NameBank) { MXWar.NameBank.onNew(function () { try { paint(lobbySet()); } catch (e) { } }); MXWar.NameBank.ensure([p.say]); } return el; } };

  /* the sign-up: the season's teams, the number (empty = any free one), its check against the taken numbers, Ready */
  function takenMap(st) { var m = {}; (st.su.taken || []).forEach(function (t) { m[t[0]] = t[1]; }); return m; }
  function numCheck(st) {
    var v = su.num, m = takenMap(st);
    if (v === "") return { ok: true, t: "Any free number: the TV picks one for you." };
    var n = +v; if (m[n]) return { ok: false, n: n, t: "#" + n + " is taken: " + m[n] + "." };
    return { ok: true, n: n, t: "#" + n + " is free in " + st.su.year + "." };
  }
  function freeNear(st, n, k) { var m = takenMap(st), out = []; for (var d = 1; d < 1000 && out.length < k; d++) { if (n - d >= 1 && !m[n - d]) out.push(n - d); if (out.length < k && n + d <= 999 && !m[n + d]) out.push(n + d); } return out.sort(function (a, b) { return a - b; }); }
  function signupHTML(st, api) {
    var esc = api.esc, S0 = st.su, mine = S0.mine || {}, key = S0.year + "|" + S0.series;
    if (su.key !== key) {   // the first ask of this sign-up: the remembered pick when it fits this season
      var r = remember(); su.key = key;
      su.bike = S0.makes.indexOf(mine.bike) >= 0 ? mine.bike : S0.makes[0];
      if (r.bike && S0.makes.indexOf(r.bike) >= 0) su.bike = r.bike;
      su.num = r.num != null && r.num !== "" && !takenMap(st)[+r.num] ? String(r.num) : "";
    }
    if (S0.makes.indexOf(su.bike) < 0) su.bike = S0.makes[0];
    var taken = S0.taken || [];
    return (mine.err ? '<p class="mxph-nst is-bad" role="alert">' + esc(mine.err) + "</p>" : "") +
      '<p class="mxph-lbl">Team · the makes of ' + esc(String(S0.year)) + '</p><div class="mxph-teams" role="group" aria-label="Team">' + S0.makes.map(function (b) {
        return '<button type="button" class="mxph-team" data-bike="' + esc(b) + '" aria-pressed="' + (b === su.bike) + '" style="' + mkStyle(mkOf(b)) + '"><i aria-hidden="true"></i>' + esc(b) + "</button>";
      }).join("") + "</div>" +
      '<p class="mxph-lbl">Number</p><div class="mxph-num"><input class="bg-input" id="mxNum" type="text" inputmode="numeric" maxlength="3" autocomplete="off" aria-label="Your number (empty: any free number)" placeholder="Any" value="' + esc(su.num) + '">' +
      '<button type="button" class="bg-btn bg-btn--secondary mxph-alt" id="mxAny">Pick for me</button></div>' +
      '<p class="mxph-nst" id="mxNst" aria-live="polite"></p><div class="mxph-free" id="mxFree"></div>' +
      sayHTML(esc, su.say || (su.say = mySay(api.name ? api.name() : "")), su.bike, su.sayOpen) +
      '<details class="mxph-taken"><summary>Taken numbers in ' + esc(String(S0.year)) + " (" + taken.length + ")</summary><ul>" + taken.map(function (t) { return "<li><b>" + t[0] + "</b> " + esc(t[1]) + "</li>"; }).join("") + "</ul></details>" +
      '<button type="button" class="opt bg-btn bg-btn--block opt--seat mxph-go" data-seat="' + (api.seat() || 1) + '" id="mxReady">Ready<small id="mxReadySub"></small></button>';
  }
  function wireSignup(st, api, numFocus) {
    var inp = document.getElementById("mxNum"), nst = document.getElementById("mxNst"), fr = document.getElementById("mxFree"), rd = document.getElementById("mxReady"), any = document.getElementById("mxAny");
    function paint() {
      var x = numCheck(st);
      nst.textContent = x.t; nst.className = "mxph-nst" + (!x.ok ? " is-bad" : su.num !== "" ? " is-ok" : "");
      inp.setAttribute("aria-invalid", String(!x.ok));
      var want = !x.ok ? freeNear(st, x.n, 4) : [];
      fr.innerHTML = want.map(function (n) { return '<button type="button" class="bg-btn bg-btn--secondary" data-free="' + n + '" aria-label="Take number ' + n + '">' + n + "</button>"; }).join("");
      Array.prototype.forEach.call(fr.querySelectorAll("[data-free]"), function (b) { b.onclick = function () { su.num = b.getAttribute("data-free"); inp.value = su.num; paint(); }; });
      rd.disabled = !x.ok;
      var ss = document.getElementById("mxSayS"), sn2 = document.getElementById("mxSayN"); if (ss) ss.textContent = sayLine(su.say, su.bike); if (sn2) sn2.textContent = sayLine(su.say, su.bike, true);
      document.getElementById("mxReadySub").textContent = (su.num === "" ? "Any free number" : "#" + su.num) + " · " + su.bike;
    }
    inp.addEventListener("input", function () { var v = cleanNum(inp.value); if (v !== inp.value) inp.value = v; su.num = v; paint(); });
    var sb = document.getElementById("mxSay"); if (sb) { sb.addEventListener("toggle", function () { su.sayOpen = sb.open; }); sb.addEventListener("input", function (e) { var k = e.target.getAttribute && e.target.getAttribute("data-sy"); if (!k) return; su.say[k] = e.target.value; keepSay(su.say); paint(); }); }
    any.onclick = function () { su.num = ""; inp.value = ""; paint(); };
    Array.prototype.forEach.call(document.querySelectorAll(".mxph-team"), function (b) { b.onclick = function () { su.bike = b.getAttribute("data-bike"); Array.prototype.forEach.call(document.querySelectorAll(".mxph-team"), function (x) { x.setAttribute("aria-pressed", String(x === b)); }); paint(); }; });
    rd.onclick = function () {
      if (!numCheck(st).ok) return;
      var S = SN(), sy = S ? S.clean(su.say) : null; if (!api.act("ready", sy ? { num: su.num === "" ? null : +su.num, bike: su.bike, say: sy } : { num: su.num === "" ? null : +su.num, bike: su.bike })) return;
      sentStep = st.step; keepPick(su.num, su.bike); rd.disabled = true; rd.innerHTML = "Sent<small>Waiting for the TV</small>";
    };
    paint();
    /* chosen in the lobby already (MXRider below) and it fits this season: this phone says Ready by itself */
    var rm = remember(); if (lobbySet() && !su.auto && !(st.su.mine || {}).err && rm.bike === su.bike && String(rm.num == null ? "" : rm.num) === su.num && numCheck(st).ok) { su.auto = true; rd.click(); return; }
    if (numFocus) { try { inp.focus({ preventScroll: true }); var L = inp.value.length; inp.setSelectionRange(L, L); } catch (e) { } }
  }
  /* ================= mxbeat: A BEAT RACE ON THE PHONE (ACTION-PLAN-v3.md step 9) =================
     The TV's race clock decides: every push carries it (race.clk = {t, run, rate}), the next lock (race.lock) and the beat this phone flips for (race.k).
     The ring counts down to the lock less 750 ms on this phone's best estimate of the TV clock (the smallest delay seen since the clock last started) and
     freezes while the TV's clock stops. A tap sends a STAMPED flip ({flip: k}: the rider's own card whenever it reaches the TV before the next lock); when
     the ring runs out with no flip (and he is not down) this phone turns its own Auto on (the toast) and tells the TV ({auto: true, clock: true}). On Auto
     the button reads "Auto · tap to flip yourself": one tap turns it off and flips. */
  var flipB = "", flipAt = 0;   /* fast hands: the hand whose flip is on show, and when it began */
  var bst = { st: null, api: null, est: null, k: null, sentK: null, outK: null, ringT: 0 };
  function bReset() { clearInterval(bst.ringT); bst = { st: null, api: null, est: null, k: null, sentK: null, outK: null, ringT: 0 }; }
  function bEsc(x) { return String(x == null ? "" : x).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function bCss() {
    if (document.getElementById("mxph-beat-css")) return;
    var st = document.createElement("style"); st.id = "mxph-beat-css";
    st.textContent = [".mxph .mxph-bgo{position:relative}",
      ".mxph .mxph-shot{display:none;position:absolute;left:1rem;top:50%;width:3.1rem;height:3.1rem;transform:translateY(-50%);place-items:center}",
      ".mxph .mxph-bgo.mx-ring .mxph-shot{display:grid}",
      ".mxph .mxph-shot::before{content:'';position:absolute;inset:0;border-radius:50%;background:conic-gradient(var(--shot-c,#2b2010) calc(var(--ring,1) * 1turn),rgba(43,32,16,.2) 0);-webkit-mask:radial-gradient(farthest-side,transparent calc(100% - .3rem),#000 calc(100% - .29rem));mask:radial-gradient(farthest-side,transparent calc(100% - .3rem),#000 calc(100% - .29rem))}",
      ".mxph .mxph-shot b{position:relative;font:800 1.35rem/1 var(--font-ui);font-variant-numeric:tabular-nums;color:var(--shot-c,#2b2010)}",
      ".mxph .mxph-bgo.mx-ring.is-low .mxph-shot{--shot-c:#a3200f}",
      "@keyframes mxph-flipin{from{transform:rotateY(180deg)}to{transform:rotateY(0)}}",
      ".mxph .mxph-flip .mx-ci{animation:mxph-flipin .32s ease-out both}",
      ".mxph .mxph-bhead{margin:0;font:var(--fw-caps) var(--fs-sm)/1.3 var(--font-ui);letter-spacing:.06em;text-transform:uppercase;color:var(--gold-200)}"].join("\n");
    document.head.appendChild(st);
  }
  function bTvNow(R) { var c = R.clk; if (!c) return 0; if (!c.run || !bst.est) return c.t; return Date.now() * (c.rate || 1) + bst.est.off; }
  function bEst(R) {
    var c = R.clk; if (!c) return;
    if (!c.run) { bst.est = null; return; }
    var off = c.t - Date.now() * (c.rate || 1), key = (R.label || "") + "|" + (c.rate || 1);
    if (!bst.est || bst.est.key !== key) bst.est = { key: key, off: off };
    else if (off > bst.est.off) bst.est.off = off;   /* the smallest delay seen (the push that came fastest) */
  }
  function bAuto() { var st = bst.st; return autoLocal != null ? autoLocal : !!(st && st.auto); }
  function beatDecorate(st, api, isAuto) {
    var R = st && st.race;
    var on = !!(R && R.beat && R.inRace && !R.gate && !R.out && !R.over && st.ph === "race");
    if (!on) { clearInterval(bst.ringT); bst.ringT = 0; return; }
    bCss(); bst.st = st; bst.api = api; bEst(R);
    if (bst.k !== R.k) { bst.k = R.k; if (bst.sentK !== R.k) bst.sentK = null; }
    var who = document.querySelector(".mxph .mxph-who"), box = document.querySelector(".mxph .mxph-box"), au = document.getElementById("mxAuto");
    if (who && R.head) { var hd = document.getElementById("mxBHead"); if (!hd) { hd = document.createElement("p"); hd.id = "mxBHead"; hd.className = "mxph-bhead"; who.parentNode.insertBefore(hd, who.nextSibling); } hd.textContent = R.head + (R.pile ? " · down in the pack" : ""); }
    var btn = document.getElementById("mxBGo");
    if (R.fast) {   /* fast hands: nothing to flip and no shot clock: the cards turn by themselves (no Flip button, no ring, no Auto switch) */
      if (btn) btn.remove(); clearInterval(bst.ringT); bst.ringT = 0;
      if (R.bline) { var yl2 = document.querySelector(".mxph-you__line"); if (!yl2) { var yb2 = document.querySelector(".mxph-you"); if (yb2) { yl2 = document.createElement("p"); yl2.className = "mxph-you__line"; yb2.appendChild(yl2); } } if (yl2) yl2.textContent = R.bline; }
      return;
    }
    if (!btn) { btn = document.createElement("button"); btn.type = "button"; btn.id = "mxBGo"; btn.className = "opt bg-btn bg-btn--block opt--seat mxph-go mxph-bgo"; btn.setAttribute("data-seat", String(api.seat() || 1));
      if (box) box.parentNode.insertBefore(btn, box); else if (au) au.parentNode.insertBefore(btn, au.nextSibling); else (document.querySelector(".mxph") || document.body).appendChild(btn); }
    btn.onclick = function () { bTap(); };
    if (au) { var sm = au.querySelector("small"); if (sm) sm.textContent = isAuto ? "On: the TV plays your turn every 10 s" : "Off: tap Go every 10 s (miss one and Auto takes over)";
      au.onclick = function () { autoLocal = !bAuto(); autoAt = Date.now(); api.view({ auto: autoLocal }); au.setAttribute("aria-checked", String(autoLocal)); var s2 = au.querySelector("small"); if (s2) s2.textContent = autoLocal ? "On: the TV plays your turn every 10 s" : "Off: tap Go every 10 s (miss one and Auto takes over)"; bPaint(); }; }
    if (R.bline) { var yl = document.querySelector(".mxph-you__line"); if (!yl) { var yb = document.querySelector(".mxph-you"); if (yb) { yl = document.createElement("p"); yl.className = "mxph-you__line"; yb.appendChild(yl); } } if (yl) yl.textContent = R.bline; }
    bPaint();
    if (!bst.ringT) bst.ringT = setInterval(bPaint, 100);
  }
  function bPaint() {
    var st = bst.st, R = st && st.race, btn = document.getElementById("mxBGo");
    if (!R || !btn || !btn.isConnected) { clearInterval(bst.ringT); bst.ringT = 0; return; }
    var now = bTvNow(R), left = R.lock >= 0 ? R.lock - 750 - now : -1, sec = Math.max(0, Math.ceil((R.lock - now) / 1000)), auto = bAuto(), sent = bst.sentK === R.k || R.mine != null;
    var down = R.downTo > now ? Math.max(1, Math.ceil((R.downTo - now) / 1000)) : 0, lbl, sub, ring = false;
    if (R.fin) { lbl = "Finished"; sub = "watch the others to the line"; }
    else if (down) { lbl = "Down"; sub = "back on the bike in " + down + " s"; }
    else if (auto) { lbl = "Auto · tap to take over"; sub = "Auto plays your turn every 10 s"; }
    else if (sent) { lbl = "Your turn is in"; sub = "next turn in " + sec + " s"; }
    else { lbl = "Go"; sub = "miss it and Auto takes over"; ring = R.lock >= 0; }
    var html = '<span class="mxph-shot" aria-hidden="true"><b></b></span>' + bEsc(lbl) + "<small>" + bEsc(sub) + "</small>"; if (btn.getAttribute("data-h") !== html) { btn.setAttribute("data-h", html); btn.innerHTML = html; }
    var nb = btn.querySelector(".mxph-shot b"), tx = String(Math.max(0, Math.ceil(left / 1000))); if (nb && nb.textContent !== tx) nb.textContent = tx;
    btn.disabled = !!R.fin; btn.classList.toggle("mx-ring", ring);
    if (ring) { btn.style.setProperty("--ring", Math.max(0, Math.min(1, left / 9250)).toFixed(3)); btn.classList.toggle("is-low", left < 3000); }
    /* THE CEO'S RULE on this phone: the ring ran out with no flip (and he is not down): Auto on, the toast, the TV told */
    if (ring && left <= 0 && R.clk && R.clk.run && bst.outK !== R.k) { bst.outK = R.k; autoLocal = true; autoAt = Date.now();
      if (bst.api) { bst.api.view({ auto: true, clock: true, k: R.k }); bst.api.toast("Auto is on: it plays your turn every 10 s. Tap Go to take over."); }
      var au = document.getElementById("mxAuto"); if (au) au.setAttribute("aria-checked", "true"); bPaint(); }
  }
  function bTap() {
    var st = bst.st, R = st && st.race, api = bst.api; if (!R || !api || R.fin) return;
    if (bAuto()) { autoLocal = false; autoAt = Date.now(); api.view({ auto: false }); var au = document.getElementById("mxAuto"); if (au) au.setAttribute("aria-checked", "false"); }
    if (bst.sentK !== R.k && R.mine == null) { bst.sentK = R.k; api.view({ flip: R.k }); }
    bPaint();
  }
  /* ================= QUALIFYING and FANTASY PICKS on the phone (fix49, briefs 108 A / 109) =================
     Three screens of their own (fanShow): the whole qualifying list with this phone's rider marked ("quali"), the picks sheet ("picks"; it can be opened while the TV still shows the fastest ten), and this
     phone's scoring sheet with the season's fantasy table ("fantasy"). The TV owns everything: the long list comes once a round (st.q.d; later only its key st.q.k: a phone without the list asks for it);
     every change of the sheet goes to the TV whole ({fan: {r, s, n, p, b, auto, done, skip}}) and is said again until the TV's answer carries its number (st.fan.n). Every phone's keep-alive makes the TV
     push to all of them, so a screen that would look the same is not drawn again (a tap in the middle of it would be lost). */
  var fq = null, fanSig = "", fanSized = false, fanT = 0, fanWantT = 0, FANS = Math.random().toString(36).slice(2, 8), fp = fanNew();
  function fanNew() { return { k: "", r: 0, bn: 0, p: [null, null, null, null, null], b: null, d: "", n: 0, sel: 0, open: false, list: false, wait: false, tries: 0, msg: null, st: null, api: null }; }
  function fanCss() {
    if (document.getElementById("mxph-fan-css")) return;
    var st = document.createElement("style"); st.id = "mxph-fan-css";
    var F = ".mxf ";
    st.textContent = [
      ".mxph.mxf{display:flex;flex-direction:column;align-items:stretch;gap:.7rem}",   /* (a column, not a grid: the picks stay on top while the list scrolls under them) */
      F + ".mxf-you{margin:0;padding:.65rem .85rem;border-radius:var(--r-lg);background:linear-gradient(180deg,rgba(231,202,144,.18),rgba(231,202,144,.06));box-shadow:inset 0 0 0 1.5px var(--gold-300);text-align:left;font:var(--fw-ui) var(--fs-sm)/1.4 var(--font-ui);color:var(--text-1)}",
      F + ".mxf-you b{display:block;font:400 var(--fs-xl)/1.15 var(--font-display);color:var(--gold-100)}",
      F + ".mxf-you.is-prov{background:linear-gradient(180deg,rgba(255,176,82,.2),rgba(255,176,82,.06));box-shadow:inset 0 0 0 1.5px #ffb052}",
      F + ".mxf-fast{margin:0;font:var(--fw-ui) var(--fs-sm)/1.35 var(--font-ui);color:var(--text-1);text-align:left}",
      F + ".mxf-fast b{color:var(--gold-100)}",
      F + ".mxph-lbl{text-align:left}",
      F + ".mxf-rows{display:grid;gap:.25rem;margin:0;padding:.35rem;list-style:none;border-radius:var(--r-md);background:var(--ink-2);box-shadow:var(--well-edge)}",
      F + ".mxf-r{display:grid;grid-template-columns:1.75rem auto minmax(0,1fr) auto;align-items:center;gap:.5rem;box-sizing:border-box;width:100%;min-height:3rem;margin:0;padding:.35rem .6rem .35rem .2rem;border:0;border-radius:.55rem;background:var(--ink-3);color:var(--text-1);text-align:left;font:var(--fw-ui) var(--fs-micro)/1.25 var(--font-ui)}",
      F + "button.mxf-r{cursor:pointer;-webkit-tap-highlight-color:transparent;touch-action:manipulation}",
      F + "button.mxf-r:focus-visible," + F + ".mxf-slot:focus-visible{outline:none;box-shadow:var(--focus-ring)}",
      F + ".mxf-r.is-me{box-shadow:inset 0 0 0 2px var(--gold-300)}",
      F + ".mxf-r.is-on{background:#46340f;box-shadow:inset 0 0 0 2px #f0d48a}",
      F + ".mxf-r.is-out{opacity:.72}",
      F + ".mxf-p{font:400 var(--fs-lg)/1 var(--font-display);color:var(--gold-100);text-align:center;font-variant-numeric:tabular-nums}",
      F + ".mxf-r .mx-pl{font-size:var(--fs-sm)}",
      F + ".mxf-n{display:grid;gap:.12rem;min-width:0}",
      F + ".mxf-n b{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:var(--fw-ui-strong) var(--fs-md)/1.2 var(--font-ui)}",
      F + ".mxf-n small{font:var(--fw-ui) var(--fs-micro)/1.25 var(--font-ui);color:var(--text-2);font-variant-numeric:tabular-nums}",
      F + ".mxf-n small.is-story{color:#f0d48a}",
      F + ".mxf-t{display:grid;justify-items:end;gap:.12rem;font-variant-numeric:tabular-nums;white-space:nowrap}",
      F + ".mxf-t b{font:800 var(--fs-md)/1.15 var(--font-ui);color:var(--gold-100)}",
      F + ".mxf-t small{font:var(--fw-ui) var(--fs-micro)/1.25 var(--font-ui);color:var(--text-2)}",
      F + ".mxf-r.is-on .mxf-t small{padding:.05rem .45rem;border-radius:99px;background:#f0d48a;color:#14110a;font-weight:800}",
      F + ".mxf-cut{display:flex;align-items:center;gap:.6rem;min-height:1.6rem;padding:0 .3rem;font:var(--fw-ui-strong) var(--fs-micro)/1.3 var(--font-ui);color:#f0d48a;text-align:center}",
      F + ".mxf-cut::before," + F + ".mxf-cut::after{content:'';flex:1 1 1rem;height:2px;background:#f0d48a}",
      F + ".mxf-top{position:sticky;top:var(--mxf-top,0px);z-index:5;display:grid;gap:.45rem;margin:0 -.4rem;padding:.55rem;border-radius:0 0 var(--r-lg) var(--r-lg);background:#121022;box-shadow:inset 0 0 0 1px var(--line-1),0 .6rem 1.2rem rgba(0,0,0,.55)}",
      F + ".mxf-slots{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:.4rem}",
      F + ".mxf-slot{display:grid;align-content:center;gap:.12rem;min-width:0;min-height:3rem;margin:0;padding:.3rem .55rem;border:0;border-radius:.6rem;background:var(--ink-2);box-shadow:inset 0 0 0 1px var(--line-2,rgba(255,255,255,.2));color:var(--text-2);text-align:left;cursor:pointer;-webkit-tap-highlight-color:transparent;touch-action:manipulation}",
      F + ".mxf-slot span{font:var(--fw-caps) var(--fs-micro)/1.15 var(--font-ui);color:var(--gold-200)}",
      F + ".mxf-slot b{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:var(--fw-ui-strong) var(--fs-xs)/1.2 var(--font-ui)}",
      F + ".mxf-slot.is-full{background:#46340f;color:var(--text-1)}",
      F + ".mxf-slot.is-sel{box-shadow:inset 0 0 0 2.5px #f0d48a}",
      "@media (orientation:landscape) and (max-height:520px){.mxph.mxf{max-width:46rem}" + F + ".mxf-slots{grid-template-columns:repeat(6,minmax(0,1fr))}" + F + ".mxf-slot{min-height:2.75rem;padding:.2rem .45rem}" + F + ".mxf-top{padding:.35rem}}",   /* a phone on its side: the six places in one row */
      F + ".mxf-btns{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.45rem}",
      F + ".mxf-btns .bg-btn{min-height:2.85rem;padding:.3rem .5rem;font-size:var(--fs-md)}",
      F + ".mxf-btns #mxfDone:disabled{opacity:1;filter:none;background:var(--ink-3);box-shadow:inset 0 0 0 1px var(--line-1);color:var(--text-1)}",   /* ("3 more to pick" is something to read, not a dead button) */
      F + ".mxf-tip{margin:0;font:var(--fw-ui) var(--fs-xs)/1.3 var(--font-ui);color:var(--text-2);text-align:center}",
      F + ".mxf-lrow{display:flex;align-items:center;justify-content:space-between;gap:.75rem}",
      F + ".mxf-lrow .bg-btn{flex:none;min-height:2.75rem;padding:.3rem .9rem;font-size:var(--fs-sm)}",
      F + ".mxf-pts li{display:grid;grid-template-columns:3.1rem auto minmax(0,1fr) auto;align-items:center;gap:.5rem;min-height:3rem;padding:.35rem .7rem .35rem .5rem;border-radius:.55rem;background:var(--ink-3);text-align:left;color:var(--text-1)}",
      F + ".mxf-pts li > span:first-child{font:400 var(--fs-lg)/1.05 var(--font-display);color:var(--gold-100)}",
      F + ".mxf-pts li > span:first-child small{display:block;font:var(--fw-ui) var(--fs-micro)/1.1 var(--font-ui);color:var(--text-2)}",
      F + ".mxf-pts li .mx-pl{font-size:var(--fs-sm)}",
      F + ".mxf-pts li em{font:800 var(--fs-lg)/1 var(--font-ui);font-style:normal;font-variant-numeric:tabular-nums;color:var(--text-2)}",
      F + ".mxf-pts li.is-some em{color:#9fe0a8}",
      ".mxph-say{margin:.75rem 0 0;border-radius:14px;background:rgba(10,14,32,.5);box-shadow:inset 0 0 0 1px rgba(255,255,255,.14);text-align:left}", ".mxph-say summary{list-style:none;cursor:pointer;padding:.7rem .9rem;min-height:3.2rem;display:grid;gap:.1rem}", ".mxph-say summary::-webkit-details-marker{display:none}", ".mxph-say summary b{font:var(--fw-ui-strong) var(--fs-md)/1.25 var(--font-ui);color:var(--text-1)}", ".mxph-say summary small{font:var(--fw-body) var(--fs-sm)/1.3 var(--font-ui);color:var(--text-2)}", ".mxph-say2{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:.55rem .7rem;padding:0 .9rem}", ".mxph-say2 label{display:grid;gap:.2rem;font:var(--fw-ui) var(--fs-sm)/1.2 var(--font-ui);color:var(--text-2)}", ".mxph-say .mxph-nst{margin:.5rem .9rem .8rem}",
      F + ".mxf-pts li.is-exact{background:#46340f;box-shadow:inset 0 0 0 2px #f0d48a}",
      F + ".mxf-pts li.is-exact em{color:#f0d48a}",
      F + ".mxf-tab li{display:grid;grid-template-columns:1.75rem minmax(0,1fr) auto 3.2rem;align-items:center;gap:.5rem;min-height:2.3rem;padding:0 .7rem 0 .2rem;border-radius:.5rem;background:var(--ink-3);text-align:left;color:var(--text-1);font:var(--fw-ui-strong) var(--fs-sm)/1.2 var(--font-ui)}",
      F + ".mxf-tab li.is-me{box-shadow:inset 0 0 0 2px var(--gold-300)}",
      F + ".mxf-tab li small{font:var(--fw-ui) var(--fs-micro)/1.2 var(--font-ui);color:#9fe0a8;font-variant-numeric:tabular-nums}",
      F + ".mxf-tab li em{font:800 var(--fs-md)/1 var(--font-ui);font-style:normal;text-align:right;font-variant-numeric:tabular-nums;color:var(--gold-100)}",
      F + ".mxf-tab .mxf-nm{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
      ".mxph .mxf-mini{margin:0;padding:.55rem .7rem .65rem;border-radius:var(--r-md);background:var(--ink-2);box-shadow:var(--well-edge);text-align:left}",
      ".mxph .mxf-mini ul{list-style:none;margin:.4rem 0 0;padding:0;display:flex;flex-wrap:wrap;gap:.35rem .8rem}",
      ".mxph .mxf-mini li{display:inline-flex;align-items:center;gap:.35rem;font:var(--fw-ui-strong) var(--fs-xs)/1.25 var(--font-ui);color:var(--text-1)}",
      ".mxph .mxf-mini li > span:first-child{color:var(--gold-200)}",
      ".mxph .mxf-mini .mx-pl{font-size:var(--fs-micro)}"
    ].join("\n");
    document.head.appendChild(st);
  }
  function fanStop() { clearTimeout(fanT); clearTimeout(fanWantT); fanWantT = 0; fanSig = ""; fp.wait = false; fp.open = false; }
  function fanPut(sig, html) {   /* nothing new: the screen stays as it is (no redraw under a finger) */
    if (sig === fanSig && document.getElementById("mxFan")) return false;
    var same = fanSig.split("|")[0] === sig.split("|")[0]; fanSig = sig;
    fp.api.put('<div class="pgph mxph mxf" id="mxFan">' + (fp.st.afk ? fp.api.afkHTML("mxTake") : "") + html() + "</div>");
    var tk = document.getElementById("mxTake"); if (tk) tk.onclick = function () { fp.api.take(); tk.disabled = true; };
    if (!same) try { window.scrollTo(0, 0); } catch (e) { }
    return true;
  }
  function fanHead(title, sub) {
    var st = fp.st, me = st.me || {}, esc = fp.api.esc;
    return '<div class="mxph-who" style="--seat:' + esc(me.hex || "#e7ca90") + '">' + (me.plate != null ? plate(me.plate, me.mk, me.red) : "") + "<div><h1>" + esc(title) + "</h1><p>" + esc(sub) + "</p></div></div>";
  }
  function fanShow(st, api) {
    var pn = st.panel, kd = st.ph === "panel" && pn ? pn.kind : "";
    if (st.q && st.q.d) fq = { k: st.q.k, d: st.q.d };
    if ((kd !== "quali" && kd !== "picks" && kd !== "fantasy") || (kd !== "fantasy" && !st.q)) { if (fanSig || fp.wait) fanStop(); return false; }
    fanCss(); fp.st = st; fp.api = api;
    if (kd === "fantasy") { clearTimeout(fanT); fanPut("pts|" + JSON.stringify([st.fan, pn.ri, pn.sz, st.afk ? 1 : 0]), fanPoints); return true; }
    if (!fq || fq.k !== st.q.k) {   /* no list yet (it got lost, or this page is new): ask for it, again until it is here */
      if (!fanWantT) { api.view({ fan: { want: 1 } }); fanWantT = setTimeout(function () { fanWantT = 0; if (fp.st === st && (!fq || fq.k !== st.q.k)) fanShow(st, fp.api); }, 2500); }
      fanPut("load|" + st.q.k, function () { return fanHead(pn.kind === "picks" ? "Pick your top five" : pn.title.split(" · ")[0], pn.city || "") + '<p class="mxph-last" role="status">Loading the lap times...</p>'; });
      return true;
    }
    fanTake(st);
    if (st.fan && st.fan.o && !fp.list && (kd === "picks" || fp.open)) fanSheet(); else fanList();
    return true;
  }
  /* the TV's sheet is the truth, except while a change of mine is still on its way to it */
  function fanTake(st) {
    var f = st.fan, a = fp.api; if (fp.k !== st.q.k) { clearTimeout(fanT); fp = fanNew(); fp.k = st.q.k; fp.st = st; fp.api = a; }
    if (!f) return; fp.r = f.r; fp.bn = f.bn;
    if (fp.wait && f.o && !(f.s === FANS && f.n >= fp.n)) { if (fp.tries >= 20) { fp.tries = 0; fanSay(); } return; }
    if (fp.wait) { fp.wait = false; clearTimeout(fanT); }
    var was = fanSlots().join(","), s; fp.p = f.p.slice(); fp.b = f.b; fp.d = f.d; s = fanSlots();
    if (s.join(",") !== was || fp.sel >= s.length) fp.sel = s.indexOf(null);   /* (the TV filled places in: the next empty one; a place I tapped stays chosen) */
  }
  function fanSend(x) { fp.n++; fp.wait = true; fp.tries = 0; fp.msg = { r: fp.r, s: FANS, n: fp.n, p: fp.p.slice(), b: fp.b }; if (x) fp.msg[x] = 1; fanSay(); }
  function fanSay() { clearTimeout(fanT); if (!fp.wait || !fp.api) return; fp.api.view({ fan: fp.msg }); if (++fp.tries < 20) fanT = setTimeout(fanSay, 2500); }
  /* ---- the whole list ---- */
  function fanRow(r, x) {   /* x: {btn: a rider to pick, laps: his two laps in the line} */
    var esc = fp.api.esc, ses = fq.d.s || [], me = r[0] === fp.st.mid, lap = function (t) { return t || "crashed"; };
    var l1 = x.laps ? (r[4] || "Privateer") + " · " + lap(r[5]) + " · " + lap(r[6]) : r[4] || "Privateer", l2 = r[9] === 2 ? r[10] + " \u00b7 going home" : r[9] === 1 ? "Provisional start" + (r[11] ? " · " + r[11] : "") : r[11] || (r[10] ? "From " + r[10] : "");
    return "<" + (x.btn ? 'button type="button" data-id="' + esc(r[0]) + '" aria-pressed="false"' : "div") + ' class="mxf-r' + (me ? " is-me" : "") + (r[9] === 2 ? " is-out" : "") + '"><span class="mxf-p">' + r[1] + "</span>" + plate(r[2], mkOf(r[4]), r[12]) +
      '<span class="mxf-n"><b>' + esc(r[3]) + (me && String(r[3]).length < 14 ? " (you)" : "") + "</b><small>" + esc(l1) + "</small>" + (l2 ? '<small class="' + (r[9] === 2 ? "" : "is-story") + '">' + esc(l2) + "</small>" : "") + '</span><span class="mxf-t"><b>' + esc(r[7]) + "</b><small>" + esc(r[8] || "fastest") + "</small></span></" + (x.btn ? "button" : "div") + ">";
  }
  function fanRowsHTML() {   /* the list with its line at the cut */
    var d = fq.d, dw = fp.st.panel.dw || "today", esc = fp.api.esc;
    return '<p class="mxf-fast">Fastest today: <b>#' + esc(d.rows[0][2]) + " " + esc(d.rows[0][3]) + "</b>, " + esc(d.rows[0][7]) + '</p><p class="mxph-lbl">' + esc((d.s || []).join(" · ")) + ' · best lap</p><div class="mxf-rows" id="mxfList">' +
      d.rows.map(function (r, i) { return (i === d.cut && i > 0 ? '<div class="mxf-cut"><span>The cut: the fastest ' + d.cut + " ride " + esc(dw) + "</span></div>" : "") + fanRow(r, { laps: true }); }).join("") + "</div>";
  }
  function fanMeRow() { return fq.d.rows.filter(function (r) { return r[0] === fp.st.mid; })[0] || null; }
  function fanYou() {
    var r = fanMeRow(), esc = fp.api.esc, dw = fp.st.panel.dw || "today"; if (!r) return "";
    return '<p class="mxf-you' + (r[9] === 1 ? " is-prov" : "") + '"><b>You: ' + ord(r[1]) + ", " + esc(r[7]) + (r[8] ? " (" + esc(r[8]) + ")" : "") + "</b>" + esc(r[9] === 1 ? "Outside the cut, but you get a provisional start: you ride " + dw + "." : r[1] === 1 ? "The fastest of all. You ride " + dw + "." : "You ride " + dw + ".") + esc(!r[5] || !r[6] ? " You crashed in one session." : "") + "</p>";
  }
  function fanList() {
    var st = fp.st, pn = st.panel, can = !!(st.fan && st.fan.o), d = fq.d;
    fanPut(["list", fq.k, can ? 1 : 0, fp.d ? 1 : 0, st.afk ? 1 : 0].join("|"), function () {
      return fanHead(d.t, pn.city + (d.w ? " · " + d.w : "")) + fanYou() + (can ? '<button type="button" class="opt bg-btn bg-btn--block opt--seat mxph-go" data-seat="' + (fp.api.seat() || 1) + '" id="mxfOpen">' + (fp.d ? "Your picks" : "Pick your top five") + "<small>" + (fp.d ? "They are in; you can still change them" : "Who finishes 1st to 5th " + fp.api.esc(pn.dw || "today") + "?") + "</small></button>" : "") + fanRowsHTML();
    });
    var b = document.getElementById("mxfOpen"); if (b) b.onclick = function () { fp.open = true; fp.list = false; fanShow(fp.st, fp.api); };
  }
  /* ---- the sheet ---- */
  function fanSlots() { var a = fp.p.map(function (x) { return x || null; }); if (fp.bn) a.push(fp.b || null); return a; }
  function fanSlotW(i) { return i < 5 ? ord(i + 1) : ord(fp.bn); }
  function fanSet(i, id) { if (i < 5) fp.p[i] = id; else fp.b = id; }
  function fanShort(n) { return MXA && MXA.shortName ? MXA.shortName(n) : String(n).split(" ").pop(); }
  function fanBy(id) { return fq.d.rows.filter(function (r) { return r[0] === id; })[0] || null; }
  function fanSheet() {
    var st = fp.st, pn = st.panel, esc = fp.api.esc, inn = fp.d === "in" || fp.d === "cpu", fw = pn.fw || "the final", dw = pn.dw || "today";
    if (fp.d) {   /* in (or no picks today): what he said, and a way back */
      fanPut(["in", fq.k, fp.d, fanSlots().join(","), st.afk ? 1 : 0].join("|"), function () {
        return fanHead(inn ? "Your picks are in" : "No picks today", inn ? "Nobody else sees them. The TV goes on when everybody is ready." : "You sit this one out. The TV goes on when everybody is ready.") +
          (inn ? '<ol class="mxf-rows mxf-pts" aria-label="Your picks">' + fanSlots().map(function (id, i) { var r = id && fanBy(id); return r ? "<li><span>" + fanSlotW(i) + (i === 5 ? "<small>bonus</small>" : "") + "</span>" + plate(r[2], mkOf(r[4]), r[12]) + '<span class="mxf-n"><b>' + esc(r[3]) + "</b><small>" + esc(ord(r[1]) + " today, " + r[7]) + "</small></span><em></em></li>" : ""; }).join("") + "</ol>" : "") +
          '<button type="button" class="bg-btn bg-btn--secondary bg-btn--block mxph-alt" id="mxfBack">' + (inn ? "Change my picks" : "Pick after all") + "</button>" + fanRowsHTML();
      });
      var bk = document.getElementById("mxfBack"); if (bk) bk.onclick = function () { fp.d = ""; fp.open = true; fanSend(); fanShow2(); };
      return;
    }
    var fresh = fanPut(["sheet", fq.k, st.afk ? 1 : 0].join("|"), function () {
      return fanHead("Pick your top five", "Who finishes 1st to 5th in " + fw + "?" + (fp.bn ? " And who finishes exactly " + ord(fp.bn) + "?" : "")) +
        '<div class="mxf-top" id="mxfTop"><div class="mxf-slots" role="group" aria-label="Your picks">' + fanSlots().map(function (id, i) { return '<button type="button" class="mxf-slot" data-slot="' + i + '"><span>' + (i < 5 ? fanSlotW(i) : "Bonus: " + fanSlotW(i)) + "</span><b></b></button>"; }).join("") + "</div>" +
        '<div class="mxf-btns"><button type="button" class="bg-btn bg-btn--secondary" id="mxfFill">Fill in for me</button><button type="button" class="opt bg-btn opt--seat" data-seat="' + (fp.api.seat() || 1) + '" id="mxfDone">Done</button></div></div>' +
        '<p class="mxf-tip" id="mxfTip"></p><div class="mxf-lrow"><p class="mxph-lbl">Riders ' + esc(dw) + ' · the fastest first</p><button type="button" class="bg-btn bg-btn--secondary" id="mxfAll">All the laps</button></div><div class="mxf-rows" id="mxfRows">' + fq.d.rows.filter(function (r) { return r[9] !== 2; }).map(function (r) { return fanRow(r, { btn: true }); }).join("") + "</div>" +
        '<button type="button" class="bg-btn bg-btn--secondary bg-btn--block mxph-alt" id="mxfSkip">No picks today</button>';
    });
    if (fresh) {
      var top = document.getElementById("mxfTop"); if (!fanSized) { fanSized = true; window.addEventListener("resize", fanTop); }
      top.onclick = function (e) {
        var s = e.target.closest && e.target.closest("[data-slot]"), i; if (!s) return; i = +s.getAttribute("data-slot");
        if (fp.sel === i && fanSlots()[i]) { fanSet(i, null); fanSend(); }   /* tapped again: he is out */
        fp.sel = i; fanPaint();
      };
      document.getElementById("mxfRows").onclick = function (e) {
        var b = e.target.closest && e.target.closest("[data-id]"), id, i; if (!b) return; id = b.getAttribute("data-id"); i = fanSlots().indexOf(id);
        if (i >= 0) { fanSet(i, null); fp.sel = i; }
        else if (fp.sel < 0) { fp.api.toast("Every place is filled. Tap a place to change it."); return; }
        else { i = fp.sel; fanSet(i, id); var s = fanSlots(), j, n = -1; for (j = 1; j <= s.length && n < 0; j++) if (!s[(i + j) % s.length]) n = (i + j) % s.length; fp.sel = n; }
        fanSend(); fanPaint();
      };
      document.getElementById("mxfAll").onclick = function () { fp.list = true; fanShow(fp.st, fp.api); };   /* (the whole list again, with both laps; its big button leads back here) */
      document.getElementById("mxfFill").onclick = function () { fanSend("auto"); fanPaint(); };
      document.getElementById("mxfDone").onclick = function () { if (fanSlots().indexOf(null) >= 0) return; fanSend("done"); fp.d = "in"; fanShow2(); };
      document.getElementById("mxfSkip").onclick = function () { fanSend("skip"); fp.d = "skip"; fanShow2(); };
    }
    fanPaint();
  }
  function fanTop() { var bar = document.querySelector(".bg-topbar"), top = document.getElementById("mxfTop"), h; if (!bar || !top) return; h = Math.round(bar.getBoundingClientRect().height) + "px"; if (top.style.getPropertyValue("--mxf-top") !== h) top.style.setProperty("--mxf-top", h); }   /* the picks stay right under the page's bar (it is lower when the phone lies on its side) */
  function fanShow2() { var o = fp.st.fan && fp.st.fan.o; if (o) fanSheet(); }   /* the same state of the TV, my own change drawn at once */
  function fanPaint() {   /* the open sheet follows the picks without being drawn again */
    var top = document.getElementById("mxfTop"), rows = document.getElementById("mxfRows"); if (!top || !rows) return; fanTop();
    var s = fanSlots(), left = s.filter(function (x) { return !x; }).length, filling = fp.wait && fp.msg && fp.msg.auto;
    Array.prototype.forEach.call(top.querySelectorAll("[data-slot]"), function (el) {
      var i = +el.getAttribute("data-slot"), r = s[i] && fanBy(s[i]), t = r ? "#" + r[2] + " " + fanShort(r[3]) : fp.sel === i ? "Tap a rider" : "-", b = el.querySelector("b");
      if (b.textContent !== t) b.textContent = t; el.classList.toggle("is-full", !!r); el.classList.toggle("is-sel", fp.sel === i); el.setAttribute("aria-pressed", String(fp.sel === i));
    });
    Array.prototype.forEach.call(rows.querySelectorAll("[data-id]"), function (el) {
      var id = el.getAttribute("data-id"), i = s.indexOf(id), on = i >= 0, r = fanBy(id), sm = el.querySelector(".mxf-t small"), t = on ? (i < 5 ? "your " + ord(i + 1) : "bonus") : r[8] || "fastest";
      if (el.classList.contains("is-on") !== on) { el.classList.toggle("is-on", on); el.setAttribute("aria-pressed", String(on)); } if (sm.textContent !== t) sm.textContent = t;
    });
    var dn = document.getElementById("mxfDone"), fl = document.getElementById("mxfFill"), tip = document.getElementById("mxfTip"), tx;
    tx = left ? left + " more to pick" : "Done"; if (dn.textContent !== tx) dn.textContent = tx; dn.disabled = left > 0; fl.disabled = !!filling || !left; tx = filling ? "Filling in..." : left === s.length ? "Fill in for me" : "Fill in the rest"; if (fl.textContent !== tx) fl.textContent = tx;
    tx = fp.sel >= 0 && s[fp.sel] ? "Tap another rider for this place, or tap the place again to clear it." : !left ? "All picked. Tap Done, or tap a place to change it." : "Tap a rider for " + (fp.sel === 5 ? "the bonus place" : ord((fp.sel < 0 ? 0 : fp.sel) + 1) + " place") + ". " + left + " to go."; if (tip.textContent !== tx) tip.textContent = tx;
  }
  /* ---- the points ---- */
  function fanPoints() {
    var st = fp.st, pn = st.panel, r = st.fan && st.fan.res, esc = fp.api.esc, dw = pn.dw || "today", mine = (pn.tn || []).filter(function (x) { return x[0] === st.mid; })[0];
    var HOW = { exact: "exact!", "one off": "one place off", "in the five": "in the top five" };
    var h = r && r.rows ? fanHead(plural(r.pts, "point") + (r.pts >= 127 ? "!" : ""), (r.pts >= 127 ? "A perfect round · " : "") + (mine ? ord(mine[1]) + " of " + pn.of + " " + dw + ((pn.tn || []).filter(function (x) { return x[1] === mine[1]; }).length > 1 ? ", tied" : "") : "") + (r.x ? " · " + r.x + " exact" : "")) + (r.au ? '<p class="mxf-tip">The computer filled in your picks.</p>' : "") + '<ol class="mxf-rows mxf-pts" aria-label="Your picks and their points">' + r.rows.map(function (q) {
      return '<li class="' + (q[5] === "exact" ? "is-exact" : q[6] ? "is-some" : "") + '"><span>' + esc(q[0]) + (q[7] ? "<small>bonus</small>" : "") + "</span>" + plate(q[1] === "" ? "-" : q[1], mkOf(q[3]), false) + '<span class="mxf-n"><b>' + esc(q[2] || "Nobody") + "</b><small>" + esc((q[4] ? "finished " + ord(q[4]) : pn.ms || "not in the final") + (HOW[q[5]] ? " · " + HOW[q[5]] : "")) + "</small></span><em>" + (q[6] ? "+" + q[6] : "0") + "</em></li>"; }).join("") + "</ol>"
      : fanHead("No picks this round", "You sat it out.");
    return h + '<p class="mxph-lbl">Fantasy top five · the season</p><ol class="mxf-rows mxf-tab" aria-label="The season\'s fantasy table">' + (pn.sz || []).map(function (x) { return '<li class="' + (x[0] === st.mid ? "is-me" : "") + '"><span class="mxf-p">' + x[1] + '</span><span class="mxf-nm">' + esc(x[2]) + (x[0] === st.mid ? " (you)" : "") + "</span><small>" + (x[4] != null ? "+" + x[4] : "") + "</small><em>" + x[3] + "</em></li>"; }).join("") + "</ol>";
  }
  function fanMiniHTML(m, api) {   /* the closed sheet, small, while the round is raced */
    if (!m || !m.length) return ""; fanCss();
    return '<div class="mxf-mini"><p class="mxph-lbl">Your picks</p><ul>' + m.map(function (x) { return "<li><span>" + api.esc(x[0]) + "</span>" + plate(x[1], mkOf(x[3]), x[4]) + "<span>" + api.esc(fanShort(x[2])) + "</span></li>"; }).join("") + "</ul></div>";
  }
})();
