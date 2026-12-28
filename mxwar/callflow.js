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
                        usual breath of 0.3 to 1.2 s.
   attach(api): api = {A: the commentator's state, ev: fn(ev) -> the event's table entry, rank: fn(ev) -> its rank (lower = more important),
                prepare: fn(item) -> a line made for an item (nothing is said or marked), tplText / tplTags: fn(template id), rows: fn() -> the order now}. Plain ES5; nothing here allocates per frame. */
(function (g) {
  "use strict";
  var MX = g.MXWar = g.MXWar || {};
  var BIG = { crash_remount: 1, crash_out: 1, crash_pile: 1, multi_crash: 1, lead_change: 1, last_lap_battle: 1 };
  var FALL = /^(crash_remount|crash_out|crash_pile|multi_crash)$/;
  var NEVER = /^(checkered|photo_finish|winner|gate_drop)$/;   /* (the start's call is over in a breath, and the race is told to its end by the flag's call) */

  function attach(api) {
    var A = api && api.A; if (!A) return null;
    function plain(fu) {   /* the same answer, made without the riders and the slots of the question: only words that name nobody can fill it */
      if (typeof api.prepare !== "function") return null;
      var base = fu.ctx, tmp = { ev: fu.ev, role: "A", follow: true, keep: 1, call: fu.call, ctx: function () { var c = null; try { c = typeof base === "function" ? base() : null; } catch (e) { c = null; } if (!c) return null; c.facts = { named: [] }; c.slots = {}; return c; } };
      try { return api.prepare(tmp); } catch (e) { return null; }
    }
    function rest(pr) { try { if (A.used && pr.out.tpl != null) A.used[pr.out.tpl] = A.now; } catch (e) { } return true; }   /* (a question not asked rests like one just said: the next pick is another line) */
    function rk(ev) { var r = 50; try { r = +api.rank(ev); } catch (e) { r = 50; } return isFinite(r) ? r : 50; }
    return {
      over: function (it, cur, t) {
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
        if (!it || it.pri !== 3 || !BIG[it.ev]) return g2;
        return A.now - it.due > 150 ? Math.min(g2, 120) : g2;
      }
    };
  }
  MX.CallFlow = { attach: attach };
})(typeof window !== "undefined" ? window : this);
