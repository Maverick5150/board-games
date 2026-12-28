/* EGYPTIAN WAR in Party Mode: the phone side (firestick/games/README.md; the TV side is games/egyptian.js, which holds the slap arbitration).
   One hand, one thumb: a HUGE Slap button at the bottom (it fires on pointer-DOWN and stamps the tap with this phone's own clock), Play a card
   above it (live only on this player's turn), a compact view of the pile (top card, how many are live, the challenge chip), the last table
   event, and the Auto switch ABOVE the two buttons (Auto plays your cards for you; you still slap). The TV pings this phone every few seconds
   (a tiny snapshot {ping}); the phone answers at once with its clock ({pong, pt, sid}), which is how the TV measures this link's round trip and
   clock offset, and a slap is {slap, pt, sid}. Nothing here decides who won a slap: the TV does, on the corrected times.
   The cards are egyptian/cards.js's own faces. Text >= 12 px, targets >= 44 px. */
(function () {
  "use strict";
  var P = window.PartyGames; if (!P) return;
  var ID = "egyptian", EG = window.Egyptian, C = EG && EG.Cards;
  var SID = Math.random().toString(36).slice(2, 10) + Date.now().toString(36);   // this page load (a reload has a new clock, so the TV drops the old offset)
  var autoLocal = null, autoAt = 0, sentStep = "", lastSlapAt = 0, slapSeq = 0, curApi = null, live = { canSlap: false, over: false }, flashT = 0;
  var hooks = window.__egph = { sid: SID, shows: [], slaps: [], pongs: 0, last: null };
  function now() { return (window.performance && performance.now) ? performance.now() : Date.now(); }
  function epoch() { return (window.performance && performance.timeOrigin) ? performance.timeOrigin + performance.now() : Date.now(); }
  function css() {
    if (C && C.injectCSS) C.injectCSS();
    if (document.getElementById("egph-css")) return;
    var st = document.createElement("style"); st.id = "egph-css";
    st.textContent = [
      ".egph{width:100%;max-width:26rem;margin:0 auto;display:grid;gap:.6rem;text-align:center;touch-action:manipulation}",
      ".egph-who{display:flex;align-items:center;gap:.65rem;margin:0;text-align:left;height:3.75rem}",   /* fixed heights below: a text that grows must never move the Play and Slap buttons under a thumb */
      ".egph-who .bg-token{flex:none;width:2.75rem;height:2.75rem;font:var(--fw-caps) var(--fs-md)/1 var(--font-ui)}",
      ".egph-who.is-turn .bg-token{box-shadow:inset 0 -3px 6px rgba(0,0,0,.3),0 0 0 2px var(--ink-1),0 0 0 4px var(--seat),0 0 0 6px #fff3d1}",
      ".egph-who h1{margin:0;font:400 var(--fs-xl)/1.1 var(--font-display);color:var(--text-1);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
      ".egph-who p{margin:.15rem 0 0;font:var(--fw-body) var(--fs-sm)/1.3 var(--font-ui);color:var(--text-2);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}",
      ".egph-who > div:nth-child(2){flex:1;min-width:0}",
      ".egph-cnt{flex:none;display:grid;gap:.1rem;padding:.35rem .7rem;border-radius:var(--r-md);background:var(--ink-2);box-shadow:var(--well-edge);text-align:center}",
      ".egph-cnt b{font:400 var(--fs-2xl)/1 var(--font-display);color:var(--gold-100);font-variant-numeric:tabular-nums}",
      ".egph-cnt span{font:var(--fw-caps) var(--fs-micro)/1.2 var(--font-ui);letter-spacing:.06em;text-transform:uppercase;color:var(--text-2)}",
      ".egph-auto{display:flex;align-items:center;justify-content:space-between;gap:.75rem;width:100%;min-height:3rem;padding:.45rem .85rem;border:0;border-radius:var(--r-md);background:var(--ink-2);box-shadow:inset 0 0 0 1px var(--line-1);color:var(--text-1);font:var(--fw-ui-strong) var(--fs-md)/1.2 var(--font-ui);text-align:left;cursor:pointer}",
      ".egph-auto small{display:block;font:var(--fw-ui) var(--fs-xs)/1.3 var(--font-ui);color:var(--text-2)}",
      ".egph-auto[aria-checked=true]{box-shadow:inset 0 0 0 2px var(--gold-300)}",
      ".egph-auto:focus-visible{outline:none;box-shadow:var(--focus-ring)}",
      ".egph-ev{display:grid;gap:.1rem;height:4.7rem;overflow:hidden;margin:0;padding:.4rem .75rem;border-radius:var(--r-md);background:var(--ink-2);box-shadow:var(--well-edge);align-content:center}",
      ".egph-ev b{font:var(--fw-ui-strong) var(--fs-md)/1.2 var(--font-ui);color:var(--gold-100);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
      ".egph-ev span{font:var(--fw-ui) var(--fs-xs)/1.3 var(--font-ui);color:var(--text-2);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}",
      ".egph-ev span:empty{display:none}",
      ".egph-ev.is-bad{box-shadow:inset 0 0 0 1.5px #ff8a78}.egph-ev.is-bad b{color:#ffc4b6}",
      ".egph-ev.is-calm b{color:var(--text-1)}",
      ".egph-pile{display:flex;align-items:center;gap:.85rem;margin:0;padding:.5rem .75rem;border-radius:var(--r-lg);background:radial-gradient(120% 120% at 30% 30%,#1b5572,#0c2c40 70%);box-shadow:inset 0 0 0 1.5px rgba(231,202,144,.4);text-align:left}",
      ".egph-top{flex:none;position:relative;width:5.6rem;height:7.95rem;--cw:5.6rem}",   /* the top card of the pile: big (the CEO, 2026-12-27: "They should be bigger") */
      ".egph-top .ef{--cw:5.6rem}",
      ".egph-top.is-empty{border-radius:.45rem;box-shadow:inset 0 0 0 1.5px rgba(231,202,144,.35)}",
      ".egph-pi{display:grid;gap:.25rem;min-width:0}",
      ".egph-pi{flex:1}",
      ".egph-pi b{font:var(--fw-ui-strong) var(--fs-md)/1.2 var(--font-ui);color:var(--text-1)}",   /* beside a bigger card the lines wrap, never cut short */
      ".egph-pi span{font:var(--fw-ui) var(--fs-xs)/1.3 var(--font-ui);color:var(--text-2)}",
      ".egph-chip{display:inline-block;min-height:1.6rem;box-sizing:border-box;width:max-content;max-width:100%;padding:.22rem .7rem;border-radius:var(--r-pill);background:rgba(5,12,24,.82);box-shadow:inset 0 0 0 1.5px #e8775a;font:var(--fw-ui-strong) var(--fs-xs)/1.3 var(--font-ui);color:#ffd9cc}",
      ".egph-chip:empty{display:none}",
      ".egph-play{flex-direction:column;gap:.1rem;min-height:4.25rem !important;font-size:var(--fs-xl) !important;letter-spacing:.02em}",
      ".egph-play small{display:block;font:var(--fw-ui) var(--fs-xs)/1.2 var(--font-ui);opacity:.92}",
      ".egph-play[disabled]{opacity:1;color:var(--text-2);background:transparent;box-shadow:none;outline:2px dashed rgba(231,236,248,.32);outline-offset:-2px}",   /* not now: no fill, a dashed edge, its words still readable (it was faded to 45 %) */
      ".egph-take{display:grid;grid-template-columns:1fr 1fr;gap:.5rem}",
      ".egph-take button{min-height:4.25rem}",
      ".egph-slap{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:.15rem;width:100%;min-height:max(8.5rem,17.5vh);padding:.75rem;border:0;border-radius:var(--r-lg);cursor:pointer;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent;touch-action:manipulation;",
      "background:linear-gradient(180deg,#ff8a5a 0%,#d8402a 55%,#9c2418 100%);color:#fff7ef;font:400 clamp(2.4rem,14vw,3.6rem)/1 var(--font-display);letter-spacing:.04em;text-shadow:0 2px 0 rgba(90,14,6,.7);box-shadow:inset 0 2px 0 rgba(255,255,255,.4),inset 0 -6px 0 rgba(90,14,6,.35),0 10px 26px -10px #d8402a}",
      ".egph-slap small{font:var(--fw-ui-strong) var(--fs-sm)/1.2 var(--font-ui);letter-spacing:0;text-shadow:none;opacity:.95}",
      ".egph-slap:active,.egph-slap.is-hit{transform:translateY(3px);filter:brightness(1.12);box-shadow:inset 0 2px 0 rgba(255,255,255,.3),inset 0 -2px 0 rgba(90,14,6,.35),0 4px 12px -8px #d8402a}",
      ".egph-slap:focus-visible{outline:none;box-shadow:var(--focus-ring)}",
      ".egph-slap[aria-disabled=true]{filter:grayscale(.85) brightness(.6);cursor:default}",
      ".egph-list{list-style:none;margin:0;padding:0;display:grid;gap:.3rem;text-align:left}",
      ".egph-list li{display:flex;align-items:center;gap:.5rem;padding:.35rem .7rem;border-radius:var(--r-md);background:var(--ink-2);box-shadow:var(--well-edge);font:var(--fw-ui-strong) var(--fs-sm)/1.3 var(--font-ui);color:var(--text-1)}",
      ".egph-list li.is-me{box-shadow:inset 0 0 0 2px var(--gold-300)}",
      ".egph-list li.is-out{opacity:.6}",
      ".egph-list li.is-turn{box-shadow:inset 0 0 0 2px var(--seat)}",
      ".egph-n{min-width:1.1rem;font:var(--fw-ui-strong) var(--fs-md)/1 var(--font-ui);font-variant-numeric:lining-nums;color:var(--gold-200)}",   /* the places: plain bold figures (the serif 1 reads as I) */
      ".egph-dot{flex:none;width:.85rem;height:.85rem;border-radius:50%;box-shadow:0 0 0 2px rgba(0,0,0,.35)}",
      ".egph-nm{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
      ".egph-v{flex:none;color:var(--text-2);font-variant-numeric:tabular-nums}",
      ".egph-foot{margin:0;font:var(--fw-ui) var(--fs-xs)/1.35 var(--font-ui);color:var(--text-2)}",
      ".egph .ef-ipip{color:inherit}"
    ].join("\n");
    document.head.appendChild(st);
  }
  function plural(n, w) { return n + " " + w + (n === 1 ? "" : "s"); }
  var RW = { 11: "Jack", 12: "Queen", 13: "King", 14: "Ace", 15: "Joker" };
  function faceWord(id) { var r = C && C.info ? C.info(id).r : 0; return RW[r] || String(r); }
  function pip(api, t) { return C && C.pipText ? C.pipText(api.esc(t)) : api.esc(t); }
  function nameOf(st, i) { var p = (st.pl || [])[i]; return p ? p.n : "Someone"; }

  /* ---- the link: answer the TV's ping at once (the round trip it measures includes the relay both ways) ---- */
  function pong(api, id) { hooks.pongs++; api.view({ pong: id, pt: now(), sid: SID }); }
  /* ---- the slap: stamped with this phone's own clock at the moment of the press ---- */
  function fire(e) {
    var api = curApi; if (!api) return false;
    var t = now(), pt = t;
    if (e && e.timeStamp > 0 && t - e.timeStamp >= 0 && t - e.timeStamp < 1000) pt = e.timeStamp;   // the hardware time of the press, not when the handler got to run
    if (!live.canSlap || live.over) { feedback("No slap now", false); return false; }
    if (t - lastSlapAt < 150) return false;   // a bounce, not a second slap
    lastSlapAt = t; slapSeq++;
    api.view({ slap: 1, pt: pt, sid: SID, k: slapSeq });
    hooks.slaps.push({ k: slapSeq, pt: pt, at: epoch() });
    if (hooks.slaps.length > 80) hooks.slaps.shift();
    try { if (navigator.vibrate) navigator.vibrate(25); } catch (x) { }
    feedback("Slapped!", true);
    return true;
  }
  function feedback(txt, hit) {
    var b = document.getElementById("egSlap"); if (!b) return;
    var main = b.querySelector(".egph-sl1"); if (main) main.textContent = txt;
    if (hit) b.classList.add("is-hit");
    clearTimeout(flashT);
    flashT = setTimeout(function () { var b2 = document.getElementById("egSlap"); if (!b2) return; b2.classList.remove("is-hit"); var m2 = b2.querySelector(".egph-sl1"); if (m2) m2.textContent = live.canSlap ? "SLAP!" : "No slapping"; }, 450);
  }
  function bind(api) {
    var m = api.main; if (!m || m.__egBound) return; m.__egBound = true;
    m.addEventListener("pointerdown", function (e) { if (e.button > 0) return; var b = e.target && e.target.closest ? e.target.closest("#egSlap") : null; if (b) fire(e); }, true);
    m.addEventListener("click", function (e) { var b = e.target && e.target.closest ? e.target.closest("#egSlap") : null; if (b && e.detail === 0) fire(e); }, true);   // a key press (Enter / Space) or a scripted click; a touch / mouse press already fired on pointer-down
  }
  hooks.slap = function () { return fire(null); };
  hooks.raw = function (d) { if (curApi) curApi.view(d); };   // tests: send any view message (e.g. a slap WITHOUT a stamp, to try the arrival - RTT/2 fallback)

  function standHTML(st, api) {
    var order = st.stand || (st.pl || []).map(function (p, i) { return i; });
    return '<ol class="egph-list" aria-label="Players">' + order.map(function (s, i) {
      var p = st.pl[s]; if (!p) return "";
      return '<li class="' + (s === st.me ? "is-me" : "") + (p.out ? " is-out" : "") + (s === st.turn && !st.over ? " is-turn" : "") + '" style="--seat:' + api.esc(p.hex) + '"><span class="egph-n">' + (i + 1) + '</span><span class="egph-dot" style="background:' + api.esc(p.hex) + '" aria-hidden="true"></span><span class="egph-nm">' + api.esc(p.n) + (s === st.me ? " (you)" : "") + (p.cpu ? " · computer" : p.away ? " · away" : "") + '</span><span class="egph-v">' + (p.out ? "Out" : plural(p.cnt, "card")) + "</span></li>";
    }).join("") + "</ol>";
  }
  function skeleton(api) {
    return '<div class="pgph egph" id="egRoot"><div id="egAfk"></div>' +
      '<div class="egph-who" id="egWho"><span class="bg-token" id="egTok" aria-hidden="true"></span><div><h1 id="egTitle"></h1><p id="egSub"></p></div><div class="egph-cnt" id="egCntBox"><b id="egCnt">0</b><span id="egCntL">cards</span></div></div>' +
      '<button type="button" class="egph-auto" role="switch" aria-checked="false" id="egAuto"><span>Auto<small id="egAutoS"></small></span><span class="bg-toggle" aria-hidden="true"></span></button>' +
      '<div class="egph-ev" id="egEv" role="status" aria-live="polite"><b id="egEvT"></b><span id="egEvS"></span></div>' +
      '<div class="egph-pile" id="egPile"><span class="egph-top" id="egTop"></span><div class="egph-pi"><b id="egPiB"></b><span id="egPiS"></span><span class="egph-chip" id="egChip"></span></div></div>' +
      '<div id="egAct"></div>' +
      '<button type="button" class="egph-slap" id="egSlap" aria-label="Slap the pile"><span class="egph-sl1">SLAP!</span><small id="egSlapS"></small></button>' +
      '<div id="egList"></div><p class="egph-foot" id="egFoot"></p></div>';
  }
  function setText(id, t) { var el = document.getElementById(id); if (el && el.textContent !== t) el.textContent = t; return el; }
  function setHTML(id, h) { var el = document.getElementById(id); if (el && el._h !== h) { el._h = h; el.innerHTML = h; } return el; }

  P.definePhone(ID, {
    show: function (st, ask, api) {
      css(); curApi = api; bind(api);
      if (st && st.ping != null && st.me == null) { pong(api, st.ping); return; }   // a link measurement: answered, nothing redrawn
      if (!st || st.me == null) return;
      var esc = api.esc, me = st.me, my = st.my || {}, pile = st.pile || {};
      live.canSlap = !!st.canSlap; live.over = !!st.over; hooks.last = st;
      hooks.shows.push({ ck: st.ck, at: epoch(), step: st.step }); if (hooks.shows.length > 120) hooks.shows.shift();
      var A = api.ask && api.ask.st ? api.ask : null;
      var asking = !st.afk && !st.over && api.asking() && !!A && A.st.step === st.step && sentStep !== st.step;
      var kind = asking ? A.st.ask : null;
      if (autoLocal != null && autoLocal === !!st.auto) autoLocal = null;
      if (autoLocal != null && Date.now() - autoAt > 2000) { autoAt = Date.now(); api.view({ auto: autoLocal }); }   // the TV has not confirmed the switch yet: say it again
      var isAuto = autoLocal != null ? autoLocal : !!st.auto;
      var root = document.getElementById("egRoot");
      if (!root || !api.main.contains(root)) { api.put(skeleton(api)); root = document.getElementById("egRoot"); }
      root.style.setProperty("--seat", my.hex || "#888");
      var tk = document.getElementById("egTok"); if (tk) { tk.style.cssText = "--seat:" + esc(my.hex) + ";--seat-hi:" + esc(my.hex) + ";--seat-lo:" + esc(my.hex) + ";--seat-ink:#0b0a12;background:" + esc(my.hex) + ";color:#0b0a12"; tk.textContent = ((my.name || "?").trim().charAt(0) || "?").toUpperCase(); }
      // ---- who / what now ----
      var title, sub, chal = pile.chal;
      if (st.over) { title = "Game over"; sub = st.winner === me ? "You win!" : st.winner >= 0 ? nameOf(st, st.winner) + " wins" : "The game is over"; }
      else if (st.ph === "deal") { title = "The deal"; sub = "Watch the TV."; }
      else if (asking && kind === "takeover") { title = "Take over?"; sub = st.take ? st.take.by + "'s challenge: " + plural(st.take.left, "chance") + " left" : "Finish the challenge?"; }
      else if (asking) { title = "Your turn"; sub = chal && chal.by !== me ? "Answer " + nameOf(st, chal.by) + "'s " + faceWord(chal.id) + ": " + plural(chal.left, "chance") + " left" : "Press Play a card."; }
      else if (my.out) { title = "You're out"; sub = st.canSlap ? "Slap to get back in." : "Watch the rest on the TV."; }
      else if (st.need === me) { title = isAuto ? "Auto is on" : "Get ready"; sub = isAuto ? "The TV plays your card." : "Your turn is coming up."; }
      else { title = st.need >= 0 ? nameOf(st, st.need) + "'s turn" : "Watch the TV"; sub = st.ph === "collect" ? "A pile is being taken." : "Slap a Double or a Sandwich!"; if (!st.slaps) sub = "No slapping in this Version."; }
      var who = document.getElementById("egWho"); if (who) who.classList.toggle("is-turn", !!asking);
      setText("egTitle", title); setText("egSub", sub);
      setText("egCnt", my.out ? "Out" : String(my.cnt == null ? 0 : my.cnt)); setText("egCntL", my.cnt === 1 && !my.out ? "card" : "cards");
      setHTML("egAfk", st.afk ? api.afkHTML("egTake") : "");
      var tkb = document.getElementById("egTake"); if (tkb) tkb.onclick = function () { api.take(); tkb.disabled = true; };
      // ---- the Auto switch (above the main buttons) ----
      var au = document.getElementById("egAuto");
      if (au) {
        au.style.display = st.over || (my.out && !st.canSlap) ? "none" : "";
        au.setAttribute("aria-checked", String(isAuto));
        setText("egAutoS", isAuto ? "On: the TV plays your cards. You still slap!" : "Off: you press Play a card on your turn");
        au.onclick = function () { autoLocal = !isAuto; autoAt = Date.now(); api.view({ auto: autoLocal }); au.setAttribute("aria-checked", String(autoLocal)); setText("egAutoS", autoLocal ? "On: the TV plays your cards. You still slap!" : "Off: you press Play a card on your turn"); };
      }
      // ---- the last table event ----
      var ev = st.ev, evEl = document.getElementById("egEv");
      if (evEl) {
        evEl.className = "egph-ev" + (ev && ev.k ? " is-" + ev.k : "");
        setText("egEvT", ev && ev.t ? ev.t : "The table"); setText("egEvS", ev && ev.t ? ev.s || "" : (st.line || st.rule || ""));
      }
      // ---- the pile: the top card, how many are live, the challenge ----
      var topEl = document.getElementById("egTop");
      if (topEl) {
        var th = pile.top != null && C ? C.faceHTML(pile.top, { cls: pile.wild ? "is-wild" : "" }) : "";
        if (topEl._h !== th) { topEl._h = th; topEl.innerHTML = th; topEl.classList.toggle("is-empty", pile.top == null); }
      }
      setText("egPiB", pile.live ? plural(pile.live, "card") + " in the pile" : "The pile is empty");
      setText("egPiS", pile.top != null ? "On top: " + (pile.topName || "") + (pile.dead ? " · " + pile.dead + " burned" : "") : (pile.dead ? pile.dead + " burned" : ""));
      var chipT = "";
      if (pile.col >= 0 && !st.over) chipT = nameOf(st, pile.col) + " takes the pile";
      else if (chal) chipT = faceWord(chal.id) + " - " + plural(chal.left, "chance") + " left";
      var chipEl = setText("egChip", chipT);
      if (chipEl) chipEl.title = chal ? nameOf(st, chal.by) + "'s challenge" : "";
      // ---- the Play button (live only on your turn) / the take-over question ----
      var actH;
      if (st.over) actH = "";
      else if (asking && kind === "takeover") actH = '<div class="egph-take"><button type="button" class="opt bg-btn opt--seat" data-seat="' + (api.seat() || 1) + '" id="egYes">Take over<small>Finish it</small></button><button type="button" class="opt bg-btn bg-btn--secondary" id="egNo">Pass<small>' + esc(st.take ? st.take.by : "Them") + " gets the pile</small></button></div>";
      else {
        var can = asking && kind === "play" && !isAuto;
        actH = '<button type="button" class="opt bg-btn bg-btn--block opt--seat egph-play" data-seat="' + (api.seat() || 1) + '" id="egPlay"' + (can ? "" : " disabled") + ">Play a card<small>" +
          (can ? "Turn up your top card" : isAuto ? "Auto is playing for you" : my.out ? "You have no cards" : st.need === me ? "Wait a moment…" : "Wait for your turn") + "</small></button>";
      }
      setHTML("egAct", actH);
      var go = document.getElementById("egPlay");
      if (go && !go.disabled) go.onclick = function () { if (!api.act("play", {})) return; sentStep = st.step; go.disabled = true; go.querySelector("small").textContent = "Sent"; };
      var yes = document.getElementById("egYes"), no = document.getElementById("egNo");
      if (yes) yes.onclick = function () { if (!api.act("takeover", { yes: true })) return; sentStep = st.step; yes.disabled = true; if (no) no.disabled = true; };
      if (no) no.onclick = function () { if (!api.act("takeover", { yes: false })) return; sentStep = st.step; no.disabled = true; if (yes) yes.disabled = true; };
      // ---- the big Slap button ----
      var sl = document.getElementById("egSlap");
      if (sl) {
        sl.style.display = st.over ? "none" : "";
        sl.setAttribute("aria-disabled", String(!st.canSlap));
        if (!sl.classList.contains("is-hit")) { var m1 = sl.querySelector(".egph-sl1"); if (m1) m1.textContent = st.canSlap ? "SLAP!" : (!st.slaps ? "No slapping" : "Can't slap"); }
        setText("egSlapS", !st.slaps ? "Not in this Version" : st.canSlap ? (st.rule || "") : "You are out for good");
      }
      setHTML("egList", standHTML(st, api));
      setText("egFoot", st.ver + " · " + st.n + " players" + (isAuto ? " · Auto on" : ""));
      if (asking && isAuto) {   // Auto is on but the TV still asked (the switch crossed the ask): the TV plays it now, nothing to press
        return;
      } else if (asking && kind === "play") { /* the Play button is the one thing to press; do not steal the Slap's focus */ }
    },
    reset: function () { autoLocal = null; sentStep = ""; lastSlapAt = 0; live = { canSlap: false, over: false }; }
  });
})();
