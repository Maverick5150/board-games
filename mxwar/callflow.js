/* MOTOCROSS WAR: THE FLOW OF THE CALL (the owner, 2026-12-28: "Adam and Eric need to call the race as they see it. [...] The announcers, the way they call
   the plays needs to sound more natural."). Ten whole races were measured line by line (who speaks, about whom, what the track did); this file holds
   the repairs to the flow the measurements asked for. announce.js asks it at a few points and keeps everything else.

   - over(it, cur, t)   a big call (a fall, a pile-up, a new leader, a last-lap fight) takes the floor from a shout about something smaller that has barely
                        begun or still has a while to run: "Harlan! Rockets out in fr-- Pileup in turn one!" (measured: a pile-up waited 2.7 s behind a holeshot
                        call that started a tenth of a second after it). Never a fall over a fall, never the flag's call, never after the race.
   - cut()              the line on air stops (the shared voice ends only that line; the call queued a moment ago follows it).
   - askLost(it, pr)    a question is asked only when an answer to it can be said; plainAnswer(it): the answer that names nobody, when the race has moved
                        on in the seconds of the question and every other answer stopped being true.
   - gap(it, g2)        a big call that is already late (it waited for the last words of a line) follows those words at once instead of after the
                        usual breath of 0.3 to 1.2 s; a pass in the top five too.
   - listOK(it), talkW(cands)   no list of places while riders in the top five are fighting (half a second apart or less), and no third fact in a row
                        (the order, the laps, a time, a record, then another): the fight in the picture is talked about instead (measured on twenty races
                        with the calm cameraman: 220 lists over a fight, 379 runs of three facts).
   - over() also        a pass in the top five takes the floor from a calm remark that is not about it ("...the ruts here are -- Roczen is through!"),
                        never in its first moment and never a question or its answer (measured: 98 calm lines over a top-five pass).
   - watch()            the passes for places 2 to 5 are called as they happen: the race model decides them a few seconds ahead, and the commentator's
                        own pass call (announce.js track_pass, its recorded lines) is queued for the moment the picture shows it. Before, a pass was
                        queued only from what was known as the leader began his lap, so almost none were (measured: 123 of 502 top-five passes called
                        within 5 s, one by that call). One call in 6 s at most, the best place of a bunch; nothing in the start's first 20 s.
   attach(api): api = {A: the commentator's state, ev: fn(ev) -> the event's table entry, rank: fn(ev) -> its rank (lower = more important),
                prepare: fn(item) -> a line made for an item (nothing is said or marked), tplText / tplTags: fn(template id), rows: fn() -> the order now,
                pass: fn(pass event) -> queues announce's own call of that pass}. Plain ES5; nothing here allocates per frame. */
(function (g) {
  "use strict";
  var MX = g.MXWar = g.MXWar || {};
  var BIG = { crash_remount: 1, crash_out: 1, crash_pile: 1, multi_crash: 1, lead_change: 1, last_lap_battle: 1 };
  var FALL = /^(crash_remount|crash_out|crash_pile|multi_crash)$/;
  var NEVER = /^(checkered|photo_finish|winner|gate_drop)$/;   /* (the start's call is over in a breath, and the race is told to its end by the flag's call) */
  var FACT = /^(running_order|talk_top5|first_lap_order|talk_laps|talk_stats|talk_points|talk_recap|clock|halfway|laps_to_go|talk_season|talk_history|talk_line|talk_memory|talk_venue|talk_series|time_up)$/;
  var LIST = /^(running_order|talk_top5)$/;   /* (the order after the first lap is read once a race, whatever happens) */
  var PASS = /^(track_pass|pass_top|big_move|transfer_change)$/;

  function attach(api) {
    var A = api && api.A; if (!A) return null;
    function plain(fu) {   /* the same answer, made without the riders and the slots of the question: only words that name nobody can fill it */
      if (typeof api.prepare !== "function") return null;
      var base = fu.ctx, tmp = { ev: fu.ev, role: "A", follow: true, keep: 1, call: fu.call, ctx: function () { var c = null; try { c = typeof base === "function" ? base() : null; } catch (e) { c = null; } if (!c) return null; c.facts = { named: [] }; c.slots = {}; return c; } };
      try { return api.prepare(tmp); } catch (e) { return null; }
    }
    function rest(pr) { try { if (A.used && pr.out.tpl != null) A.used[pr.out.tpl] = A.now; } catch (e) { } return true; }   /* (a question not asked rests like one just said: the next pick is another line) */
    function rk(ev) { var r = 50; try { r = +api.rank(ev); } catch (e) { r = 50; } return isFinite(r) ? r : 50; }
    function rows() { try { return typeof api.rows === "function" ? api.rows() : null; } catch (e) { return null; } }
    /* the last two lines said in this race were facts (the commentator's own log of the race's calls) */
    function factRun() { var r = A.race, L = r && r.callLog; if (!L || L.length < 2 || L.length >= 500) return false; return FACT.test(L[L.length - 1].ev || "") && FACT.test(L[L.length - 2].ev || ""); }
    /* riders in the top five half a second apart or less, all of them riding */
    function fight() { var rw = rows(); if (!rw) return false; for (var i = 1; i < rw.length && i < 5; i++) { var x = rw[i], y = rw[i - 1]; if (x && y && x.int != null && x.int > 0 && x.int < 0.6 && !x.dnf && !y.dnf && x.status !== "down" && y.status !== "down") return true; } return false; }
    var PW = { R: null, k: -1, lastT: -1e9 };
    function queued(seat) { var q = A.q || []; for (var i = 0; i < q.length; i++) if (q[i] && q[i].ev === "track_pass" && q[i].subj && q[i].subj[0] === seat) return true; return false; }
    /* (2026-12-28) the riders named in the last 20 s, from the commentator's own note of when each was last named (A.named): measured, a runaway leader
       was named in four talk lines inside 20 s ("Hill is your leader. / Hill looks calm up there. / Hill has led five laps. / Hill still sets the pace.") */
    var NH = [], NL = {};
    function noteNames() {
      var nm = A.named || {}, k; for (k in nm) if (NL[k] !== nm[k]) { NL[k] = nm[k]; if (nm[k] > A.now - 20000) NH.push([nm[k], k]); }
      while (NH.length && NH[0][0] < A.now - 20000) NH.shift();
    }
    function watch() {
      noteNames();
      var R = A.R, r = A.race, tm = R && R.tm; if (!tm || !Array.isArray(tm.ev) || !r || !r.gated || r.flagged || r.left || r.sim || typeof api.pass !== "function") return;
      if (PW.R !== R) { PW.R = R; PW.k = -1; PW.lastT = -1e9; }
      for (var i = 0; i < tm.ev.length; i++) { var b = tm.ev[i]; if (!b || (b.k | 0) <= PW.k) continue; PW.k = b.k | 0;
        var ev = b.ev || [], c = [], j;
        for (j = 0; j < ev.length; j++) { var e = ev[j]; if (e && e.e === "pass" && !e.crash && e.pos >= 2 && e.pos <= 5 && e.t >= 20000) c.push(e); }
        c.sort(function (x, y) { return x.t - y.t; });
        for (j = 0; j < c.length; j++) { var e1 = c[j]; if (e1.t - PW.lastT < 6000) continue;
          for (var m = j + 1; m < c.length && c[m].t - c[j].t < 6000; m++) if (c[m].pos < e1.pos) e1 = c[m];   /* (a bunch: the best place) */
          if (queued(e1.a)) continue; var it = null; try { it = api.pass(e1); } catch (x) { it = null; } if (it) PW.lastT = e1.t; }
      }
    }
    function quiet() { var b = A.booth; if (!b || (b.cur && !b.cur.done)) return 0; return A.now - Math.max(b.lastEnd || 0, b.until || 0); }
    function asked(id) { var q = A.q || []; for (var i = 0; i < q.length; i++) if (q[i] && q[i].parent === id && (q[i].keep || q[i].follow)) return true; return false; }
    return {
      over: function (it, cur, t) {
        if (it && cur && PASS.test(it.ev || "") && it.passPos >= 1 && it.passPos <= 5 && (it.pri | 0) >= 1 && (cur.lv | 0) === 0 && (cur.pri | 0) === 0 && !cur.done && !cur.post && !cur.xch && !asked(cur.id))
          return t - cur.at >= 650 && A.booth.until - t > 900;   /* a pass in the top five over a calm remark: heard for a moment, and more than its last words still to come */
        if (!it || !cur || !BIG[it.ev] || it.pri !== 3 || cur.pri !== 3 || cur.done || cur.post || cur.xch) return false;
        if (cur.ev === it.ev || (FALL.test(cur.ev) && FALL.test(it.ev)) || NEVER.test(cur.ev)) return false;
        if (rk(it.ev) > rk(cur.ev) - 2) return false;   /* clearly bigger news only (a fall over the holeshot, the white flag or a transfer spot; a new leader over the holeshot) */
        var age = t - cur.at, left = A.booth.until - t;
        return age < 600 || left > 900;   /* its first words, or more than its last words still to come (the last 0.9 s are heard out, as before) */
      },
      cut: function () { var V = g.BGVoice; try { return !!(V && typeof V.cutCur === "function" && V.cutCur(true)); } catch (e) { return false; } },
      /* a question of Adam's that Eric could not answer now (every recorded answer that fits was heard lately): not asked, and its words rest a while
         (measured: "Todd, Hand, Jorgensen, can anybody break that up?", then six seconds of nothing) */
      askLost: function (it, pr) {
        if (!it || !pr || !pr.out || pr.role !== "C" || it.follow || it.xch || typeof api.prepare !== "function") return false;
        var E = api.ev(it.ev), tx = String(pr.out.text || ""); if (!E || E.p !== "F" || !/\?\s*$/.test(tx)) return false;
        var ct = "", cg = []; try { ct = String(api.tplText(pr.out.tpl) || ""); cg = api.tplTags(pr.out.tpl) || []; } catch (e) { return false; }
        if (it.ev === "talk_top5") { var rw = null; try { rw = typeof api.rows === "function" ? api.rows() : null; } catch (e) { rw = null; } if (rw && rw[1] && rw[1].int != null && rw[1].int > 1.4) return rest(pr); }   /* "can anybody break that up?" is a question about a close front: its answers hold while the leader is within 2 s (truth.js), and he must not be gone by the time Eric speaks */
        var n = cg.indexOf("many") >= 0 ? 3 : (ct.match(/\{(?:you|otherLast|last\d?|p\d|[abc]Last|[abc]|aheadLast|behindLast)\}/g) || []).length;
        var fu = { ev: it.ev, role: "A", ctx: it.ctx, follow: true, keep: 1, call: { tags: cg, tpl: ct, text: tx, n: n } }, ans = null;
        try { ans = api.prepare(fu) || plain(fu); } catch (e) { ans = null; }
        if (ans) return false;
        return rest(pr);
      },
      /* the answer to a question when every answer that names somebody has stopped being true (one of the three he asked about went down in those
         three seconds): an answer that names nobody and claims nothing, never silence (measured: truth.js turned all ten candidates down) */
      plainAnswer: function (it) { return it && it.follow && it.keep ? plain(it) : null; },
      gap: function (it, g2) {
        if (it && PASS.test(it.ev || "") && it.passPos >= 1 && it.passPos <= 5) return A.now - it.due > 150 ? Math.min(g2, 200) : g2;
        if (!it || it.pri !== 3 || !BIG[it.ev]) return g2;
        return A.now - it.due > 150 ? Math.min(g2, 120) : g2;
      },
      watch: watch,
      /* a talk line (not an answer, not a call) that names a rider already named twice in the last 20 s is not said: another line, or a breath */
      nameOK: function (ev, ctx, out) {
        if (!/^talk_/.test(ev || "") || !ctx || ctx.follow || !out || !out.units) return true;
        var ids = (ctx.facts && ctx.facts.named) || [], i, j, n, has = false;
        for (i = 0; i < out.units.length; i++) if (out.units[i] && out.units[i].nm) { has = true; break; }
        if (!has || !ids.length) return true;
        noteNames();
        for (i = 0; i < ids.length; i++) { n = 0; for (j = 0; j < NH.length; j++) if (NH[j][1] === String(ids[i])) n++; if (n >= 2) return false; }
        return true;
      },
      listOK: function (it) {
        if (!it || it.post || it.follow || !LIST.test(it.ev || "")) return true;
        var qt = quiet(); return !(qt < 7000 && fight()) && !(qt < 4000 && factRun());   /* (a long quiet: the order is better than more silence; measured: 20 s without a word) */
      },
      talkW: function (out) {
        if (!out || !out.length) return;
        var qt = quiet(), fr = qt < 4000 && factRun(), hot = qt < 7000 && fight();
        for (var i = 0; i < out.length; i++) { var c = out[i]; if (!c || typeof c.score !== "number") continue;
          if (fr && FACT.test(c.ev || "")) c.score *= 0.1;
          else if (hot && LIST.test(c.ev || "")) c.score *= 0.1; }
      }
    };
  }
  MX.CallFlow = { attach: attach };
})(typeof window !== "undefined" ? window : this);
