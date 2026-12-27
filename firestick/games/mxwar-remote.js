/* MOTOCROSS WAR in Party Mode: THE PHONE DRAWS THE RACE, THE TV SHOWS IT (number 32; the CEO, 2026-12-26: "It would just be streaming from the person's phone", "it would use the phone's graphics").
   One file, three halves:
   - MXRemote.tv      (firestick/index.html): the TV. It stays the host: the race, the clock, the sound, the announcers, the timing and every word are its own. tv.view(host, hooks) is a view with the calls of
                      mxwar/race3d.js: every call goes to the phone, the phone's picture comes back as video. games/mxwar.js raceView puts it where its own 3D view would be.
   - MXRemote.phone   (firestick/play.html): the switch "Use this phone's graphics on the TV" and its line of truth; the drawing itself is in a frame of its own (mxdraw.html), gone when the switch is off.
   - MXRemote.draw    (firestick/mxdraw.html, the frame): the real 3D view (race3d.js) on the phone, fed by the TV.
   The way: WebRTC straight from the phone to the TV over the home Wi-Fi. Only the hand-shake (offer, answer, a late address or two) goes through the room's relays (net.js, t:"gfx"). On the connection:
   the picture (one video track), channel "r" (in order, nothing lost: the race, its changes, the calls, the moments) and channel "f" (newest counts: the TV's clock ten times a second, the engines' state back).
   The race model stays on the TV: the phone gets a copy and after every change only what changed (diff / apply). */
(function () {
  "use strict";
  var ID = "mxwar", GL = window;
  var STUN = [{ urls: "stun:stun.l.google.com:19302" }];
  function now() { return performance.now(); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function own(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function warn(t, e) { try { console.warn("mxwar phone picture: " + t, e || ""); } catch (x) { } }

  /* ---------------- the race's copy: plain(v) = what a message can carry; diff(live, copy) = what changed (the copy is brought up to date); apply(target, patch) changes the target in place ---------------- */
  function plain(v) {
    if (v === null) return null; var t = typeof v, i, x, o, k;
    if (t === "number") return isFinite(v) ? v : v !== v ? "\u0001N" : v > 0 ? "\u0001I" : "\u0001M";
    if (t === "string" || t === "boolean") return v; if (t !== "object") return undefined;
    if (Array.isArray(v)) { o = new Array(v.length); for (i = 0; i < v.length; i++) { x = plain(v[i]); o[i] = x === undefined ? null : x; } return o; }
    o = {}; for (k in v) if (own(v, k)) { x = plain(v[k]); if (x !== undefined) o[k] = x; } return o;
  }
  function revive(v) {
    if (typeof v === "string") return v.charCodeAt(0) === 1 ? (v === "\u0001N" ? NaN : v === "\u0001I" ? Infinity : v === "\u0001M" ? -Infinity : v) : v;
    if (v && typeof v === "object") { if (Array.isArray(v)) for (var i = 0; i < v.length; i++) v[i] = revive(v[i]); else for (var k in v) v[k] = revive(v[k]); } return v;
  }
  function box(v) { return v && typeof v === "object" ? (Array.isArray(v) ? 2 : 1) : 0; }
  function sub(v, s, k, arr) {
    var b = box(v); if (b && b === box(s[k])) return diff(v, s[k]);
    var x = plain(v); if (x === undefined) x = arr ? null : undefined; if (x === s[k]) return null; s[k] = x; return { v: x };
  }
  function diff(v, s) {
    var p = null, i, k, d, x; function put(key, q) { if (!p) p = {}; if (!p.c) p.c = {}; p.c[key] = q; }
    if (Array.isArray(v)) {
      if (s.length > v.length) { s.length = v.length; p = { n: v.length }; }
      for (i = 0; i < v.length; i++) { if (i < s.length) { d = sub(v[i], s, i, true); if (d) put(i, d); } else { x = plain(v[i]); if (x === undefined) x = null; s.push(x); put(i, { v: x }); } }
      return p;
    }
    for (k in v) if (own(v, k)) { x = v[k]; if (x === undefined || typeof x === "function") continue; if (own(s, k)) { d = sub(x, s, k, false); if (d) put(k, d); } else { x = plain(x); if (x !== undefined) { s[k] = x; put(k, { v: x }); } } }
    for (k in s) if (!own(v, k) || v[k] === undefined || typeof v[k] === "function") { delete s[k]; if (!p) p = {}; (p.d = p.d || []).push(k); }
    return p;
  }
  function apply(t, p) {
    if (p.n != null) t.length = p.n; if (p.d) p.d.forEach(function (k) { delete t[k]; });
    if (p.c) for (var k in p.c) { var q = p.c[k]; if (own(q, "v")) t[k] = revive(q.v); else if (t[k] && typeof t[k] === "object") apply(t[k], q); }
  }

  /* ---------------- the two channels ---------------- */
  var PIECE = 12000;
  function sendBig(ch, o) {
    if (!ch || ch.readyState !== "open") return false; var s = JSON.stringify(o), i;
    try { if (s.length <= PIECE) ch.send("0" + s); else for (i = 0; i < s.length; i += PIECE) ch.send((i + PIECE >= s.length ? "2" : "1") + s.slice(i, i + PIECE)); return true; } catch (e) { warn("a message did not go", e); return false; }
  }
  function readBig(fn) {
    var part = []; return function (ev) {
      var d = ev.data; if (typeof d !== "string") return; var h = d.charAt(0), b = d.slice(1); if (h === "1") { part.push(b); return; } if (h === "2") { part.push(b); b = part.join(""); part = []; }
      var o; try { o = JSON.parse(b); } catch (e) { warn("a message that cannot be read", e); return; } fn(o);
    };
  }
  /* wait until this side's addresses are known (or ms have gone), then hand over the description; what comes later goes in one more message */
  function gathered(pc, ms, late) {
    return new Promise(function (res) {
      var done = false, more = [], mt = 0, fin = function () { if (!done) { done = true; res(); } };
      pc.addEventListener("icecandidate", function (e) { if (!e.candidate) { fin(); return; } if (!done) return; more.push(e.candidate.toJSON ? e.candidate.toJSON() : e.candidate); if (!mt) mt = setTimeout(function () { mt = 0; late(more.splice(0)); }, 400); });
      if (pc.iceGatheringState === "complete") fin(); setTimeout(fin, ms);
    });
  }

  /* the engines' state (mxsound.js Engine.frame's input), 22 times a second: HEAD numbers, then PER for every rider */
  var HEAD = 22, PER = 14, MODES = ["idle", "gate", "race"];

  /* =====================================================================================================================
     THE TV
     ===================================================================================================================== */
  var tv = (function () {
    var cur = null, subs = [], coolT = 0, orphans = {}, T = { say: null };
    function minFps() { return GL.__mxRemoteMin != null ? +GL.__mxRemoteMin : 20; }   /* (tests on a slow laptop set it) */
    function maxGap() { return GL.__mxRemoteGap != null ? +GL.__mxRemoteGap : 1500; }
    function change() { subs.slice().forEach(function (f) { try { f(); } catch (e) { warn("change", e); } }); lobbyLine(); }
    function say(t) { if (T.say) try { T.say(t); } catch (e) { } }
    /* THE GUARD: a mark in this TV's memory while a phone's picture is on; found again at the next start = the app stopped in that race: the phone's picture then waits until somebody presses Turn on */
    var LIVE = "bg_mxr_live", crashed = false, marked = false, since = 0, OK = "bg_mxr_ok", proven = false; try { proven = localStorage.getItem(OK) === "2"; } catch (e) { } try { var lv = +localStorage.getItem(LIVE); if (lv && Date.now() - lv < 864e5) crashed = true; localStorage.removeItem(LIVE); } catch (e) { }
    function mark(x) { if (x && !marked) since = Date.now(); if (!x && marked && Date.now() - since > 200000) { proven = true; try { localStorage.setItem(OK, "2"); } catch (e) { } }   /* (a whole race held: from now on it is on by itself) */ marked = !!x; try { if (x && !document.hidden) localStorage.setItem(LIVE, String(Date.now())); else localStorage.removeItem(LIVE); } catch (e) { } }
    GL.addEventListener("pagehide", function () { try { localStorage.removeItem(LIVE); } catch (e) { } }); document.addEventListener("visibilitychange", function () { if (marked) mark(true); });
    function usable() { return !!(cur && cur.up && cur.vis && cur.r && cur.r.readyState === "open" && now() >= (cur.cool || 0)); }
    function drop(c, why) {
      if (!c || c.dead) return; c.dead = true; if (cur === c) cur = null;
      if (c.view) try { c.view.gone(why); } catch (e) { warn("gone", e); }
      setTimeout(function () { try { c.pc.close(); } catch (e) { } }, 60); clearInterval(c.iv); change();
    }
    /* a hand-shake message of a seated phone: {k:"o", id, sdp} an offer, {k:"c", id, c:[...]} late addresses, {k:"x"} it stops. reply(d) goes back to that phone */
    function msg(pid, name, d, reply) {
      if (!d) return;
      if (d.k === "x") { if (cur && cur.pid === pid) { drop(cur, "off"); say("The TV draws the picture itself again"); } return; }
      if (d.k === "c") { if (cur && cur.pid === pid && cur.id === d.id && cur.has) add(cur, d.c); else (orphans[d.id] = orphans[d.id] || []).push.apply(orphans[d.id], d.c || []); return; }
      if (d.k !== "o") return;
      if (crashed && !d.m) { reply({ k: "no", id: d.id, why: "Off for now: the TV's app stopped in the last race a phone was drawing. Press Turn on to try it again." }); return; } if (d.m) crashed = false;
      if (!d.m && !proven) { reply({ k: "no", id: d.id, why: "Press Turn on: this phone then draws the race for the TV, sharper. After one whole race it is on by itself." }); return; }
      if (!GL.RTCPeerConnection) { reply({ k: "no", id: d.id, why: "This TV cannot show a picture from a phone: its browser is too old." }); return; }
      if (cur && cur.pid !== pid) { var old = cur; try { old.reply({ k: "bump", by: name }); } catch (e) { } drop(old, "bump"); }   /* the newest phone wins */
      else if (cur) drop(cur, "again");
      var c = cur = { id: d.id, pid: pid, name: name, reply: reply, up: false, vis: true, has: false, stream: null, view: null, d: 0 };
      var pc = c.pc = new GL.RTCPeerConnection({ iceServers: STUN, bundlePolicy: "max-bundle" });
      pc.ontrack = function (e) { c.stream = e.streams && e.streams[0] || new MediaStream([e.track]); c.rx = e.receiver; /* (the CEO on his Fire Stick, 2026-12-26: "very choppy ... needs to be smoother": with no cushion every picture was shown the moment it came, and over Wi-Fi they come unevenly; 0.13 s of cushion evens them out, the phone draws that much ahead: lead()) */ try { e.receiver.jitterBufferTarget = 130; } catch (x) { } try { e.receiver.playoutDelayHint = 0.13; } catch (x) { } if (c.view) c.view.stream(); };
      pc.ondatachannel = function (e) { var ch = e.channel; if (ch.label === "r") { c.r = ch; ch.onmessage = readBig(function (o) { if (!c.dead) from(c, o); }); ch.onclose = function () { drop(c, "gone"); }; ch.onopen = change; change(); } else { c.f = ch; ch.binaryType = "arraybuffer"; ch.onmessage = function (ev) { if (!c.dead && c.view) c.view.engine(ev.data); }; } };
      pc.onconnectionstatechange = function () { var s = pc.connectionState; if (s === "failed" || s === "closed") drop(c, "gone"); };
      pc.setRemoteDescription({ type: "offer", sdp: d.sdp }).then(function () { c.has = true; add(c, orphans[d.id]); orphans = {}; return pc.createAnswer(); }).then(function (a) { return pc.setLocalDescription(a); })
        .then(function () { return gathered(pc, 900, function (l) { if (!c.dead) reply({ k: "c", id: c.id, c: l }); }); }).then(function () { if (!c.dead) reply({ k: "a", id: c.id, sdp: pc.localDescription.sdp }); })
        .catch(function (e) { warn("the hand-shake", e); if (!c.dead) reply({ k: "no", id: c.id, why: "The TV could not take the phone's picture." }); drop(c, "error"); });
      c.iv = setInterval(function () { stats(c); }, 1000); change();
    }
    function add(c, l) { (l || []).forEach(function (x) { c.pc.addIceCandidate(x).catch(function () { }); }); }
    /* how long the picture is on its way inside the TV (waiting + decoding), for the phone's clock */
    function stats(c) {
      if (c.dead || !c.rx || !c.r || c.r.readyState !== "open") return;
      c.rx.getStats().then(function (rep) { rep.forEach(function (s) { if (s.type !== "inbound-rtp" || s.kind !== "video") return; var p = c.p || {}, n = (s.jitterBufferEmittedCount || 0) - (p.n || 0), m = (s.framesDecoded || 0) - (p.m || 0), j = (s.jitterBufferDelay || 0) - (p.j || 0), t = (s.totalDecodeTime || 0) - (p.t || 0);
        c.p = { n: s.jitterBufferEmittedCount || 0, m: s.framesDecoded || 0, j: s.jitterBufferDelay || 0, t: s.totalDecodeTime || 0 }; if (n > 0) c.d = 1000 * (j / n + (m > 0 ? t / m : 0)); c.info = { fps: s.framesPerSecond || 0, w: s.frameWidth, h: s.frameHeight, dec: s.decoderImplementation, d: Math.round(c.d), lost: s.packetsLost };
        sendBig(c.r, { k: "tvs", d: Math.round(c.d), fps: s.framesPerSecond || 0 }); }); }).catch(function () { });
    }
    function from(c, o) {
      if (o.k === "bye") { drop(c, "off"); say("The TV draws the picture itself again"); return; }
      if (o.k === "up") { c.up = true; c.vis = o.v !== 0; change(); return; }
      if (o.k === "vis") { c.vis = !!o.v; if (!c.vis && c.view) c.view.fail("sleep"); change(); return; }
      if (c.view) c.view.from(o);
    }
    function cool(ms) { if (!cur) return; cur.cool = now() + ms; clearTimeout(coolT); coolT = setTimeout(change, ms + 50); }

    /* ---- the view: race3d.js's calls, answered by the phone. hooks: shown(kind, info), lost(why): the picture is no longer there; clock comes with setModel ---- */
    function view(host, hooks) {
      var c = null, epoch = 0, ready = false, waitR = null, readyT = 0, on = false, seen = false, clock = null, model = null, copy = null, iv = 0, pokeAt = 0, gateFn = null, fly = null, flyDone = null, st = {}, falls = [], sizeK = "", prepK = "", vfc = 0, frames = 0, fT = 0, hist = [], failed = false, I = null, eT = 0, kicks = [], askT = 0, tickT = 0, blackN = 0;
      var v = document.createElement("video"), fr = document.createElement("canvas");
      v.muted = true; v.defaultMuted = true; v.autoplay = true; v.playsInline = true; v.setAttribute("playsinline", ""); v.setAttribute("muted", ""); v.setAttribute("disablepictureinpicture", ""); v.className = "mxr-video";
      v.style.cssText = "position:absolute;left:0;top:0;width:100%;height:100%;object-fit:cover;background:#05060a;display:none;z-index:3"; fr.style.cssText = "position:absolute;left:0;top:0;width:100%;height:100%;display:none;z-index:4";
      host.appendChild(v); host.appendChild(fr);
      function tx(o) { return !!(c && !c.dead && sendBig(c.r, o)); }
      function frame() { frames++; fT = now(); }
      function watchFrames() { if (v.requestVideoFrameCallback) { var g = ++vfc, f = function () { if (g !== vfc) return; frame(); v.requestVideoFrameCallback(f); }; v.requestVideoFrameCallback(f); } }
      function bind() { c = cur; if (!c) return false; c.view = V; stream(); return true; }
      function stream() { if (!c || !c.stream || v.srcObject === c.stream) return; v.srcObject = c.stream; var p = v.play(); if (p && p.catch) p.catch(function (e) { warn("play", e); }); watchFrames(); }
      function fail(why) {
        if (failed) return; failed = true; ready = false; mark(false); if (waitR) { waitR.no(why); waitR = null; }
        var name = c ? c.name : "The"; tx({ k: "show", v: 0 }); if (c && !c.dead && why !== "sleep") { cool(why === "slow" ? 30000 : 10000); tx({ k: "slow", why: why }); } else if (c && !c.dead) cool(3000);
        try { if (seen && v.videoWidth) { fr.width = Math.min(1280, v.videoWidth); fr.height = Math.round(fr.width * v.videoHeight / v.videoWidth); fr.getContext("2d").drawImage(v, 0, 0, fr.width, fr.height); fr.style.display = "block"; } } catch (e) { }
        stopEngine(); v.style.display = "none"; clearInterval(iv); iv = 0; on = false; try { v.srcObject = null; } catch (e) { }   /* (2026-12-27: the film's decoder and its buffers are given back at once; again() / stream() ties the next one) */
        try { if (hooks.lost) hooks.lost(why, name); } catch (e) { warn("lost", e); }
      }
      function stopEngine() { I = null; try { if (GL.MXWar && GL.MXWar.Engine) GL.MXWar.Engine.stop(); } catch (e) { } }
      function poke() { if (!model || !copy || failed) return; pokeAt = now(); var p = null; try { p = diff(model, copy); } catch (e) { warn("the race's changes", e); fail("error"); return; } T.dms = now() - pokeAt; if (p) { T.patches = (T.patches | 0) + 1; tx({ k: "p", e: epoch, p: p }); } }
      function tick() {
        if (failed || !c) return; var t = now(); if (tickT && t - tickT > 600) { fT = t; hist.length = 0; } tickT = t;   /* (this TV was busy itself for a moment: no blame for the picture) */
        if (clock && c.f && c.f.readyState === "open") { var g = 1; if (gateFn) try { g = gateFn() ? 1 : 0; } catch (e) { g = 0; } try { c.f.send("[" + (++askT) + "," + Math.round(t * 10) / 10 + "," + Math.round(clock() * 10) / 10 + "," + g + "]"); } catch (e) { } }
        if (t - pokeAt > 220) poke();
        if (!v.requestVideoFrameCallback) { var q = v.getVideoPlaybackQuality ? v.getVideoPlaybackQuality().totalVideoFrames : v.webkitDecodedFrameCount || 0; if (q !== frames) { frames = q; fT = t; } }
        if (!on || !ready || document.hidden) { hist.length = 0; return; }
        hist.push([t, frames]); while (hist.length > 2 && t - hist[0][0] > 5200) hist.shift();
        T.fps = hist.length > 1 ? (frames - hist[0][1]) * 1000 / Math.max(1, t - hist[0][0]) : 0;
        if (seen && blackN < 2 && t - readyT > (blackN ? 4000 : 1200)) { blackN++; if (black()) tx({ k: "black" }); }
        if (seen && t - fT > maxGap()) { fail("nopic"); return; }
        if (!seen && t - readyT > 8000) { fail("nopic"); return; }
        if (seen && hist[0] && t - hist[0][0] >= 5000 && T.fps < minFps()) fail("slow");
      }
      /* some phones film their 3D drawing as plain black: seen here, the phone then films a copy of it */
      function black() { try { var q = document.createElement("canvas"); q.width = 32; q.height = 18; var g = q.getContext("2d"), i, m = 0, d; g.drawImage(v, 0, 0, 32, 18); d = g.getImageData(0, 0, 32, 18).data; for (i = 0; i < d.length; i += 4) m = Math.max(m, d[i], d[i + 1], d[i + 2]); return m < 24; } catch (e) { return false; } }
      function reveal() { v.style.display = "block"; v.style.visibility = "visible"; }
      function out(k, i) { try { if (hooks.shown) hooks.shown(k, i || {}); } catch (e) { warn("shown", e); } }
      var V = {
        remote: true, get lost() { return failed; }, get name() { return c ? c.name : ""; }, stream: stream, fail: fail, video: v,
        gone: function (why) { if (c) c.view = null; fail(why === "off" || why === "bump" ? why : "gone"); c = null; },
        /* (raceView: the view is used again after a failure) */
        again: function () { failed = false; ready = false; seen = false; hist.length = 0; sizeK = ""; prepK = ""; fr.style.display = "none"; fr.width = fr.height = 1; return bind(); },
        thaw: function () { fr.style.display = "none"; fr.width = fr.height = 1; },   /* (the frozen last picture: up to 1280 x 720 x 4 bytes, let go) */
        prepareWorld: function (o) { var k = JSON.stringify(plain(o)); if (k !== prepK) { prepK = k; tx({ k: "prep", o: plain(o) }); } return null; }, worldReady: function () { return false; },
        setRace: function (o) { epoch++; ready = false; model = copy = null; clock = null; fly = null; flyDone = null; falls = []; kicks = []; I = null; if (!iv) iv = setInterval(tick, 100); size(true); tx({ k: "race", e: epoch, o: plain(o), s: seasonOf(o), fx: document.documentElement.getAttribute("data-effects") || "" }); },
        setModel: function (rc, o) { model = rc || null; clock = o && o.clock || null; copy = model ? plain(model) : null; tx({ k: "model", e: epoch, rc: copy }); return !!model; },
        warm: function () { return new Promise(function (res, rej) { var e = epoch; if (waitR) waitR.no("again"); waitR = { e: e, ok: function () { res(true); }, no: rej }; setTimeout(function () { if (waitR && waitR.e === e && epoch === e && !failed) fail("late"); }, 60000); }); },
        warming: function () { return !ready && !failed; }, get ready() { return ready; },
        show: function (x) { mark(!!x && !failed); if (!!x !== on || x) { on = !!x; tx({ k: "show", v: on ? 1 : 0 }); hist.length = 0; fT = now(); if (on) reveal(); else { stopEngine(); } } },
        /* the phone draws behind the TV's own picture until the race view changes over */
        quiet: function () { on = true; tx({ k: "show", v: 1 }); v.style.display = "block"; v.style.visibility = "hidden"; },
        flowing: function () { return ready && frames > 0 && now() - fT < 500; },
        resize: function () { size(false); },
        quality: function () { var i = c && c.info || {}; return { label: "drawn by " + (c ? c.name + "'s phone" : "a phone"), tier: "remote", pr: host.clientWidth ? (v.videoWidth || 1280) / host.clientWidth : 1, ladderMean: T.fps > 1 ? 1000 / T.fps : 0, info: i }; },
        revUp: function (ms) { if (!ready) return false; return tx({ k: "call", f: "revUp", a: [ms] }); }, drop: function () { tx({ k: "call", f: "drop", a: [] }); },
        hold: function (o) { tx({ k: "call", f: "hold", a: [plain(o || null)] }); }, focus: function (s) { return tx({ k: "call", f: "focus", a: [plain(s)] }); },
        setFlag: function (f) { tx({ k: "call", f: "setFlag", a: [f] }); }, setRed: function (s) { tx({ k: "call", f: "setRed", a: [s] }); },
        camModes: function () { return st.modes || []; }, camState: function () { return { mode: st.mode || "auto", replay: !!st.rp }; },
        camMode: function (m) { if (!st.modes || st.modes.some(function (x) { return x.id === m; })) st.mode = m; tx({ k: "call", f: "camMode", a: [m] }); return st.mode; },
        camNext: function () { var l = st.modes || [], i = l.map(function (x) { return x.id; }).indexOf(st.mode); if (!l.length) return null; return V.camMode(l[(i + 1) % l.length].id); },
        camReplay: function () { return ready && tx({ k: "call", f: "camReplay", a: [] }); }, replaySet: function (s) { tx({ k: "call", f: "replaySet", a: [s] }); return s; }, replayGate: function (fn) { gateFn = fn; },
        replayStop: function () { if (!st.rp) return false; return tx({ k: "call", f: "replayStop", a: [] }); },
        flight: function (o) { if (!ready || !fly || !tx({ k: "fly" })) return null; flyDone = o && o.done || null; return fly; },
        flightStop: function (why) { if (!flyDone) return false; tx({ k: "call", f: "flightStop", a: [why || "skip"] }); var f = flyDone; setTimeout(function () { if (flyDone === f) { flyDone = null; f(why || "skip"); } }, 700); return true; },
        crashes: function () { return falls; }, poke: poke,
        dispose: function () { mark(false); failed = true; clearInterval(iv); iv = 0; vfc++; stopEngine(); if (c && !c.dead) { tx({ k: "idle" }); if (c.view === V) c.view = null; } try { v.srcObject = null; } catch (e) { } v.remove(); fr.remove(); c = null; },
        from: function (o) {
          if (o.k === "ready") { if (o.e !== epoch || failed) return; ready = true; readyT = now(); blackN = 0; fly = o.fl || null; seen = false; hist.length = 0; fT = now(); var f0 = frames, t0 = now(), w = waitR; waitR = null; if (o.st) st = o.st;
            (function go() { if (failed) return; if (v.requestVideoFrameCallback ? frames > f0 : v.videoWidth) { seen = true; } if (seen || now() - t0 > 2500) { if (w) w.ok(); if (!seen) { var q = setInterval(function () { if (failed || seen) { clearInterval(q); return; } if (frames > f0) { seen = true; clearInterval(q); } }, 100); } return; } setTimeout(go, 40); })(); return; }
          if (o.k === "st") { st = o.st; if (o.falls) falls = o.falls; return; }
          if (o.k === "falls") { falls = o.falls; return; }
          if (o.k === "shown") { if (o.n === "replay") st.rp = 1; if (o.n === "replayEnd") st.rp = 0; if (!failed && on) out(o.n, o.i); return; }
          if (o.k === "flyEnd") { var d = flyDone; flyDone = null; if (d) d(o.why); return; }
          if (o.k === "kick") { kicks[o.i] = o.kick; return; }
          if (o.k === "boom") { try { GL.MXWar.Engine.boom(); } catch (e) { } return; }
          if (o.k === "sfx") { try { var S = GL.MXWar.Sfx; if (S && S[o.f]) S[o.f].apply(S, o.a || []); } catch (e) { } return; }
          if (o.k === "estop") { stopEngine(); return; }
          if (o.k === "dead") { fail("dead"); }
        },
        engine: function (buf) {
          var E = GL.MXWar && GL.MXWar.Engine; if (!E || failed || !on || !ready || !(buf instanceof ArrayBuffer)) return; var a = new Float32Array(buf), n = a[0] | 0, i, p, s, t = now(); if (a.length < HEAD + n * PER || a[20] !== epoch) return;
          if (!I || I.n !== n) { I = { st: [], n: n, cam: { position: { x: 0, y: 0, z: 0 }, quaternion: { x: 0, y: 0, z: 0, w: 1 } }, tier: "firetv", lo: false }; for (i = 0; i < n; i++) I.st.push({ visible: true, crash: null }); eT = t; }
          I.dt = Math.min(0.5, Math.max(0.001, (t - eT) / 1000)); eT = t; I.mode = MODES[a[1]] || "idle"; I.finished = !!a[2]; I.home = !!a[3]; I.rev = a[4]; I.revSec = a[5]; I.revLen = a[6]; I.replay = !!a[7]; I.subj = a[8] | 0; I.year = a[9] | 0; I.venue = a[10] ? "outdoor" : "stadium"; I.clock = a[11];
          var P = I.cam.position, Q = I.cam.quaternion; P.x = a[12]; P.y = a[13]; P.z = a[14]; Q.x = a[15]; Q.y = a[16]; Q.z = a[17]; Q.w = a[18];
          for (i = 0; i < n; i++) { p = HEAD + i * PER; s = I.st[i]; var fl = a[p] | 0; s.visible = !!(fl & 1); s.air = !!(fl & 2); s.gate = !!(fl & 4); s.home = !!(fl & 8); s.landed = !!(fl & 32); s.x = a[p + 1]; s.y = a[p + 2]; s.z = a[p + 3]; s.v = a[p + 4]; s.acc = a[p + 5]; s.throttle = a[p + 6]; s.slip = a[p + 7]; s.roost = a[p + 8]; s.sand = a[p + 9]; s.whoop = a[p + 10]; s.impact = a[p + 11];
            if (fl & 16) { s.crash = s.crash || { kick: null, t: 0 }; s.crash.t = a[p + 12]; s.crash.kick = fl & 64 ? kicks[i] || null : null; } else s.crash = null; }
          try { E.frame(I); } catch (e) { warn("the engines", e); }
        }
      };
      function size(force) { var w = host.clientWidth || GL.innerWidth, h = host.clientHeight || GL.innerHeight, k = w + "x" + h; if (w < 8 || h < 8 || (k === sizeK && !force)) return; sizeK = k; tx({ k: "size", w: w, h: h }); }
      bind(); if (!c) failed = true; return V;
    }
    /* what the winner's show reads of the season (r3d-joy.js howWon): not the whole save */
    function seasonOf(o) {
      try { var G = o && typeof o.season === "function" ? o.season() : null; if (!G) return null; var races = function (l) { return (l || []).map(function (r) { return { kind: r.kind, key: r.key, res: r.res && r.res.length ? [r.res[0]] : null }; }); }, R = {}, id;
        for (id in G.riders || {}) R[id] = { kind: G.riders[id].kind, realWins: G.riders[id].realWins };
        return plain({ sid: G.sid, year: G.year, series: G.series, ri: G.ri, rkey: G.rkey, pts: G.pts, riders: R, cal: (G.cal || []).map(function (x) { return { state: x.state, title: x.title }; }), results: (G.results || []).map(function (r) { return { ri: r.ri, races: races(r.races) }; }), round: G.round ? { races: races(G.round.races) } : null, o: { rivals: G.o && G.o.rivals }, rv: G.rv || null, cut: (function () { try { var c = window.MXWar.Season.cuts(G); return c ? { lines: c.lines.map(function (l) { return { at: l.at }; }) } : null; } catch (e) { return null; } })() }); } catch (e) { warn("the season", e); return null; }
    }

    /* ---- the lobby: first the code that connects your phone, then the code that invites the others (the CEO, 2026-12-26: "There should be a QR code to connect your phone, and then a QR code to invite other players.") ---- */
    var LB = null;
    function lobby(o) {
      LB = o; var col = document.querySelector(".lobby .lcol"), q = col && col.querySelector(".qrbox"); if (!q || !GL.QR) return; css();
      var step = o.n > 0 ? 2 : 1, k = step + "|" + o.url; col.classList.add("mxr-lcol");   /* the two labels over the code are the lobby's own (firestick/index.html #qrStep: 1 scan to connect your phone, 2 other players: scan to join) */
      if (q.getAttribute("data-k") !== k) { q.setAttribute("data-k", k); q.setAttribute("data-step", step);
        try { q.innerHTML = GL.QR.svg(o.url + (step === 1 ? "&gfx=1" : ""), { margin: 3, cls: "qrimg" }); } catch (e) { return; } }
      lobbyLine();
    }
    function lobbyLine() {
      var col = document.querySelector(".lobby .lcol.mxr-lcol"); if (!col || !LB) return; var l = col.querySelector(".mxr-who"), t = LB.n < 1 ? "" : usable() ? cur.name + "'s phone draws the race" : cur ? "Connecting to " + cur.name + "'s graphics..." : "";
      if (!l) { l = document.createElement("p"); l.className = "mxr-who"; l.setAttribute("role", "status"); var j = col.querySelector(".join-url"); col.insertBefore(l, j || null); } if (l.textContent !== t) l.textContent = t; l.hidden = !t; l.classList.toggle("is-on", usable());
    }
    return Object.assign(T, { msg: msg, usable: usable, view: view, lobby: lobby, onChange: function (f) { subs.push(f); return function () { subs = subs.filter(function (x) { return x !== f; }); }; }, who: function () { return cur ? { pid: cur.pid, name: cur.name, up: cur.up, usable: usable(), info: cur.info || null } : null; } });
  })();

  /* =====================================================================================================================
     THE PHONE'S PAGE: the switch, the line of truth, the frame that draws
     ===================================================================================================================== */
  var phone = (function () {
    var KEY = "bg_mxwar_phonegfx", S = null, el = null, fr = null, on = false, asked = false, lock = null, text = "", kind = "";
    function can() {
      if (!GL.RTCPeerConnection) return "This phone's browser cannot send a picture to the TV.";
      if (!GL.HTMLCanvasElement || !HTMLCanvasElement.prototype.captureStream) return "This phone's browser cannot film its own drawing. Update it, then try again.";
      if (!GL.WebGL2RenderingContext) return "This phone's browser has no 3D graphics (WebGL2).";
      return "";
    }
    function build() {
      if (el) return; css(); el = document.createElement("section"); el.className = "mxr-bar"; el.setAttribute("aria-label", "This phone's graphics on the TV");
      el.innerHTML = '<div class="mxr-pic" aria-hidden="true"></div><div class="mxr-txt"><b>Phone graphics on the TV</b><span class="mxr-say" role="status"></span></div><button type="button" class="bg-btn bg-btn--secondary bg-btn--sm mxr-sw" role="switch" aria-checked="false">Turn on</button>';
      var m = document.getElementById("main"); m.parentNode.insertBefore(el, m);   /* (at the top: the CEO, 2026-12-26: "this should automatically be on. Or not hidden all the way on the bottom where no one could see it.") */ el.querySelector(".mxr-sw").onclick = function () { if (on) { keep(false); off("", true); } else { keep(true); man = true; start(); } }; draw();
    }
    var man = false;   /* a person pressed Turn on (the TV then tries again even after a stop of its app) */
    function keep(x) { try { localStorage.setItem(KEY, x ? "1" : "0"); } catch (e) { } }
    function refused() { try { return localStorage.getItem(KEY) === "0"; } catch (e) { return false; } }
    function kept() { try { return localStorage.getItem(KEY) === "1"; } catch (e) { return false; } }
    function draw() {
      if (!el) return; var no = can(), b = el.querySelector(".mxr-sw"); el.classList.toggle("is-on", on); el.classList.toggle("is-live", kind === "live"); b.hidden = !!no; b.setAttribute("aria-checked", on ? "true" : "false"); b.textContent = on ? "Turn off" : "Turn on";
      el.querySelector(".mxr-say").textContent = no || text || (on ? "Getting ready..." : "Off: the TV draws the race itself. On: your phone draws it, sharper. Same Wi-Fi.");
    }
    function say(t, k) { text = t; kind = k || ""; draw(); }
    function awake() { if (!on || document.hidden || !navigator.wakeLock) return; navigator.wakeLock.request("screen").then(function (l) { if (!on) l.release(); else lock = l; }).catch(function () { }); }
    function start() {
      if (on || !S || can()) return; on = true; say("Getting ready..."); awake(); fr = document.createElement("iframe"); fr.title = "The race this phone draws"; fr.tabIndex = -1; fr.src = "mxdraw.html"; GL.__mxDrawHost = { manual: man, say: function (t, k) { if (on) say(t, k); }, send: function (d) { if (S && on) S.send(d); }, dead: function (t) { off(t); } }; el.querySelector(".mxr-pic").appendChild(fr);
    }
    function off(t, tell) {
      if (!on) { if (t) say(t); return; } on = false; try { if (fr && fr.contentWindow && fr.contentWindow.MXDraw) fr.contentWindow.MXDraw.stop(); } catch (e) { } if (S && tell) S.send({ k: "x" }); var f = fr; fr = null; setTimeout(function () { if (f) f.remove(); }, 150); if (lock) { try { lock.release(); } catch (e) { } lock = null; } say(t || "");
    }
    document.addEventListener("visibilitychange", function () { if (!document.hidden) awake(); });
    return {
      /* play.html, after every message while seated: {game, send(d), auto (the "connect your phone" code was scanned)}; null = the room is left */
      sync: function (o) {
        if (!o || o.game !== ID) { if (el) { off("", !!o); el.remove(); el = null; } S = null; asked = false; return; }
        S = o; build(); if (!asked) { asked = true; if (kept() || (o.auto && !refused())) start(); }
      },
      msg: function (d) { if (!d || !on) return; if (d.k === "bump") { keep(false); off((d.by || "Another player") + "'s phone draws the picture now."); return; } try { if (fr.contentWindow.MXDraw) fr.contentWindow.MXDraw.signal(d); } catch (e) { warn("signal", e); } },
      state: function () { return { on: on, text: text, kind: kind, frame: fr }; }, set: function (x) { if (x) { keep(true); start(); } else { keep(false); off("", true); } }
    };
  })();

  /* =====================================================================================================================
     THE FRAME ON THE PHONE THAT DRAWS (mxdraw.html)
     ===================================================================================================================== */
  /* how good: size of the picture and the view's own quality tier. A phone starts at LV0; what held or did not hold is remembered for its next race */
  var LEVELS = [{ q: "firetv", h: 540 }, { q: "firetv", h: 720 }, { q: "balanced", h: 720 }, { q: "balanced", h: 1080 }, { q: "high", h: 1080 }], LV0 = 2, LKEY = "bg_mxwar_drawlevel";
  function draw() {
    var up = GL.parent !== GL && GL.parent.__mxDrawHost || { say: function () { }, send: function () { }, dead: function () { } }, host = document.getElementById("v3"), V = null, pc = null, r = null, f = null, id = "", track = null, stopped = false, has = false, early = [], tries = 0, connT = 0, tx = null;
    var E = { e: 0, o: null, rc: null, built: false, todo: [], s: null }, shown = false, size = { w: 1280, h: 720 }, level = LV0, scale = 1, fps = 0, enc = 8, rtt = 4, tvd = 40, tvf = 0, sentF = "", sentS = "", ctl = { seq: 0, t: 0, ct: 0, slope: 0, at: 0, C: 0, T: 0, gate: 1 }, kicks = [];
    try { var l0 = localStorage.getItem(LKEY); if (l0 != null && +l0 >= 0 && +l0 < LEVELS.length) level = Math.min(2, +l0); } catch (e) { }
    function say(t, k) { up.say(t, k); } function send(o) { return sendBig(r, o); }
    /* one frame at a time, 60 a second at most (a 120 Hz phone would draw twice as much for nothing), on the page's own clock: it runs wherever the frame lies on the page */
    (function () {
      var W = GL.parent || GL, nr = W.requestAnimationFrame.bind(W), off = 0, live = {}, n = 0, due = 0, last = -1; try { off = W.performance.timeOrigin - performance.timeOrigin; } catch (e) { } if (!isFinite(off)) off = 0;
      GL.requestAnimationFrame = function (cb) { var h = ++n; live[h] = 1; (function go() { nr(function (t) { if (!live[h] || stopped) return; if (t !== last) { if (t < due - 2.5) { go(); return; } last = t; due = Math.max(due + 1000 / 60, t - 20); } delete live[h]; cb(t + off); if (copy) copyNow(); }); })(); return h; };
      GL.cancelAnimationFrame = function (h) { delete live[h]; };
    })();
    /* the copy that is filmed when this phone films its 3D drawing as black (the TV says so): taken right after each drawing */
    var copy = null, copyG = null;
    function copyNow() { var cv = V && V.renderer.domElement; if (!cv || !cv.width) return; if (copy.width !== cv.width || copy.height !== cv.height) { copy.width = cv.width; copy.height = cv.height; } try { copyG.drawImage(cv, 0, 0); } catch (e) { } }
    function useCopy() { if (copy || !V || !tx) return false; copy = document.createElement("canvas"); copyG = copy.getContext("2d", { alpha: false }); copy.width = 64; copy.height = 36; copy.style.cssText = "position:absolute;left:0;top:0;width:100%;z-index:-1"; document.body.appendChild(copy); var old = track; track = copy.captureStream(60).getVideoTracks()[0]; try { track.contentHint = "motion"; } catch (e) { } tx.replaceTrack(track).catch(function (e) { warn("the copy", e); }).then(function () { try { old.stop(); } catch (e) { } }); return true;   /* (both filmed at once cost ten times as much) */ }
    /* the sounds are the TV's: the view's calls to the engine and the effects go there */
    GL.MXWar = GL.MXWar || {}; var acc = { t: 0, land: [], clock: 0 }, buf = null;
    GL.MXWar.Sfx = { replay: function (d) { send({ k: "sfx", f: "replay", a: [d] }); }, fire: function (a) { send({ k: "sfx", f: "fire", a: [plain(a)] }); } };
    GL.MXWar.Engine = {
      stop: function () { send({ k: "estop" }); }, boom: function () { send({ k: "boom" }); }, roar: function () { return ""; }, enabled: function () { return true; }, set: function () { },
      frame: function (I) {
        var n = I.n | 0, i, s, a, p, t = now(); acc.clock += I.clock || 0; for (i = 0; i < n; i++) { s = I.st[i]; if (s && s.landed && !(acc.land[i] >= s.impact)) acc.land[i] = s.impact; }
        if (t - acc.t < 43 || !f || f.readyState !== "open" || f.bufferedAmount > 60000) return; acc.t = t; if (!buf || buf.length !== HEAD + n * PER) buf = new Float32Array(HEAD + n * PER); a = buf; var P = I.cam.position, Q = I.cam.quaternion;
        a[0] = n; a[1] = Math.max(0, MODES.indexOf(I.mode)); a[2] = I.finished ? 1 : 0; a[3] = I.home ? 1 : 0; a[4] = I.rev; a[5] = I.revSec; a[6] = I.revLen; a[7] = I.replay ? 1 : 0; a[8] = I.subj; a[9] = I.year; a[10] = I.venue === "outdoor" ? 1 : 0; a[11] = acc.clock; acc.clock = 0; a[12] = P.x; a[13] = P.y; a[14] = P.z; a[15] = Q.x; a[16] = Q.y; a[17] = Q.z; a[18] = Q.w; a[20] = E.e;
        for (i = 0; i < n; i++) { s = I.st[i] || {}; p = HEAD + i * PER; var k = s.crash && s.crash.kick || null, ld = acc.land[i] || 0; acc.land[i] = 0; if (k && kicks[i] !== k) { kicks[i] = k; send({ k: "kick", i: i, kick: plain(k) }); }
          a[p] = (s.visible ? 1 : 0) | (s.air ? 2 : 0) | (s.gate ? 4 : 0) | (s.home ? 8 : 0) | (s.crash ? 16 : 0) | (ld ? 32 : 0) | (k ? 64 : 0); a[p + 1] = s.x; a[p + 2] = s.y; a[p + 3] = s.z; a[p + 4] = s.v || 0; a[p + 5] = s.acc || 0; a[p + 6] = s.throttle || 0; a[p + 7] = s.slip || 0; a[p + 8] = s.roost || 0; a[p + 9] = s.sand || 0; a[p + 10] = s.whoop || 0; a[p + 11] = ld; a[p + 12] = s.crash ? s.crash.t || 0 : 0; }
        try { f.send(a); } catch (e) { }
      }
    };
    /* the TV's race clock, here: carried on between its messages at the pace it runs, and ahead by the time the picture is on its way, so what the TV shows is what its clock says. Never past the last beat it knows */
    function lead() { return Math.max(0, Math.min(400, enc + rtt / 2 + tvd + 25)); }
    function clock() {
      var t = now(); if (!ctl.at) return 0; var aim = ctl.ct + (Math.min(t - ctl.at, 1500) + lead()) * ctl.slope, dt = Math.min(500, t - ctl.T); ctl.T = t; var lim = Infinity; try { if (E.rc && E.rc.tm) lim = MXWar.Time.clockLimit(E.rc); } catch (e) { } if (aim > lim) aim = Math.max(ctl.ct, lim);
      var c = ctl.C + dt * ctl.slope, err = aim - c; c = Math.abs(err) > 800 ? aim : c + err * Math.min(1, dt / 350); if (c > lim) c = Math.max(ctl.ct, lim); if (c < ctl.C && ctl.C - c < 800) c = ctl.C; ctl.C = c; return c;
    }
    function fast(ev) { if (typeof ev.data !== "string") return; var a; try { a = JSON.parse(ev.data); } catch (e) { return; } if (a[0] <= ctl.seq) return; var d = a[1] - ctl.t, s = d > 0 && d < 1000 ? (a[2] - ctl.ct) / d : null; if (s != null && s >= 0 && s < 50) ctl.slope = Math.abs(s - ctl.slope) > 0.2 ? s : ctl.slope * 0.7 + s * 0.3; ctl.seq = a[0]; ctl.t = a[1]; ctl.ct = a[2]; ctl.at = now(); ctl.gate = a[3]; }

    /* laid out at the TV page's own size (the number plates over the bikes are sized in its pixels), drawn at the level's */
    function fit() { var h = Math.round(size.h), w = Math.round(size.w); host.style.width = w + "px"; host.style.height = h + "px"; var k = Math.min(document.documentElement.clientWidth / w, document.documentElement.clientHeight / h) || 0.1; host.style.transform = "scale(" + k + ")"; if (V) try { V.fixPR(LEVELS[level].h / h * scale); V.resize(); } catch (e) { warn("size", e); } }
    GL.addEventListener("resize", function () { var w = parseFloat(host.style.width) || 1280, h = parseFloat(host.style.height) || 720; host.style.transform = "scale(" + Math.min(document.documentElement.clientWidth / w, document.documentElement.clientHeight / h) + ")"; });
    function setShow() { try { V.show(shown && !document.hidden); } catch (e) { warn("show", e); } }
    function build(X) {
      var Q = LEVELS[level], p = null; say("Building the track for the TV..."); try { if (V.quality().tier !== Q.q) V.setQuality(Q.q); } catch (e) { } scale = 1; fit();
      try { p = V.prepareWorld ? V.prepareWorld(X.o) : null; } catch (e) { p = null; }
      Promise.resolve(p).then(function () { return new Promise(function (z) { setTimeout(z, 0); }); }).then(function () {
        if (E !== X || stopped) return; ctl.C = ctl.ct; ctl.T = now(); kicks = []; V.setRace(X.o); if (X.rc) V.setModel(X.rc, { clock: clock }); X.built = true; var w = V.warm ? V.warm() : null; X.todo.splice(0).forEach(call); setShow(); return w;
      }).then(function () {
        if (E !== X || stopped) return; var fl = null; try { if (V.flight && !(X.rc && X.rc.phase !== "gate")) { fl = V.flight({}); if (fl) V.flightStop("look"); } } catch (e) { fl = null; } hold.n = 0; hold.t = now() + 4000;
        send({ k: "ready", e: X.e, fl: fl ? plain(fl) : null, st: state() }); say("Drawing for the TV", "live");
      }).catch(function (e) { warn("the race", e); if (E === X) { send({ k: "dead", why: String(e && e.message || e).slice(0, 120) }); say("This phone could not build the race: the TV draws it."); } });
    }
    function call(m) { try { var x = V[m.f] && V[m.f].apply(V, m.a || []); if (m.f === "camReplay" || m.f === "camMode") mirror(); return x; } catch (e) { warn(m.f, e); } }
    function state() { var s = { mode: "auto", rp: 0, modes: [] }; try { var q = V.camState(); s.mode = q.mode; s.rp = q.replay ? 1 : 0; s.modes = V.camModes(); } catch (e) { } return s; }
    function mirror() { if (!V || !E.built) return; var a = state(), k = JSON.stringify(a); if (k !== sentS) { sentS = k; send({ k: "st", st: a }); } try { var L = V.crashes ? V.crashes().map(function (x) { return { s: x.s, why: x.why, o: x.o, kind: x.kind, T: x.T, lap: x.lap }; }) : [], j = JSON.stringify(L); if (j !== sentF) { sentF = j; send({ k: "falls", falls: L }); } } catch (e) { } }
    function on(m) {
      switch (m.k) {
        case "size": size = m; if (V) fit(); break;
        case "prep": if (V && V.prepareWorld && !(E.o && !E.built)) try { V.prepareWorld(m.o); } catch (e) { } break;
        case "race": E = { e: m.e, o: revive(m.o), rc: null, built: false, todo: [], s: revive(m.s) }; (function (X) { X.o.season = function () { return X.s; }; })(E); if (m.fx) document.documentElement.setAttribute("data-effects", m.fx); else document.documentElement.removeAttribute("data-effects"); sentF = sentS = ""; build(E); break;
        case "model": if (m.e !== E.e) break; E.rc = m.rc ? revive(m.rc) : null; if (E.built) try { V.setModel(E.rc, { clock: clock }); } catch (e) { warn("model", e); } break;
        case "p": if (m.e !== E.e || !E.rc) break; apply(E.rc, m.p); if (E.rc.__kc) E.rc.__kc = null; break;   /* (beat.js keeps its knots in a hidden cache: made new after a change) */
        case "show": shown = !!m.v; setShow(); if (!shown) say("Ready: this phone draws the next race", "ready"); break;
        case "call": if (E.built) call(m); else E.todo.push(m); break;
        case "fly": try { if (!V.flight({ done: function (why) { send({ k: "flyEnd", why: why }); } })) send({ k: "flyEnd", why: "none" }); } catch (e) { send({ k: "flyEnd", why: "error" }); } break;
        case "black": useCopy(); break;
        case "tvs": tvd = tvd * 0.6 + m.d * 0.4; tvf = m.fps; break;
        case "slow": if (m.why === "slow" || m.why === "nopic") { if (m.why === "slow") tooMuch(); say("The picture was too slow: the TV draws for now, this phone tries again with a lighter picture."); } break;
        case "idle": shown = false; setShow(); say("Ready: this phone draws the next race", "ready"); break;
      }
    }
    function setLevel(l) { level = l; try { localStorage.setItem(LKEY, String(l)); } catch (e) { } }

    /* ---- the line of truth, the delay, how well the phone holds it (once a second) ---- */
    var hold = { n: 0, t: 0, bad: 0, was: 0, thirty: false }, pf = 0, pe = null, top = 2; /* (720p at most: LEVELS 3 and 4, 1080p, wait until a real Fire Stick has been seen to carry them) */ try { var l1 = localStorage.getItem(LKEY + "max"); if (l1 != null && +l1 >= 0) top = Math.min(top, +l1); } catch (e) { }
    function tooMuch() { top = Math.max(0, level - 1); try { localStorage.setItem(LKEY + "max", String(top)); } catch (e) { } setLevel(top); }   /* (what this phone could not hold is not tried again) */
    function steady() { hold.thirty = true; hold.bad = 0; try { V.hold30(true); } catch (e) { } if (scale !== 1) { scale = 1; fit(); } }
    var iv = setInterval(function () {
      if (stopped || !pc || !tx) return; mirror();
      tx.getStats().then(function (rep) { rep.forEach(function (s) {
        if (s.type === "outbound-rtp" && s.kind === "video") { var q = pe || {}, n = (s.framesEncoded || 0) - (q.n || 0), t = (s.totalEncodeTime || 0) - (q.t || 0); fps = n; if (n > 0 && t > 0) enc = enc * 0.6 + 400 * t / n; pe = { n: s.framesEncoded || 0, t: s.totalEncodeTime || 0 }; D.out = { fps: s.framesPerSecond || n, w: s.frameWidth, h: s.frameHeight, enc: s.encoderImplementation, lim: s.qualityLimitationReason, codec: s.codecId }; }
        if (s.type === "remote-inbound-rtp" && s.roundTripTime > 0) rtt = rtt * 0.6 + s.roundTripTime * 400;
      }); }).catch(function () { });
      if (!shown || !E.built || document.hidden || now() < hold.t) return;
      say("Drawing for the TV: " + fps + " pictures a second" + (D.out && D.out.h ? " · " + D.out.h + "p" : ""), "live"); hold.n++; pf = pf ? pf * 0.8 + fps * 0.2 : fps;
      /* smooth before sharp: 60 at an even beat, else (a smaller picture did not help, or the phone's battery saver holds it at 30 from the start) 30 at an even beat; never 35 to 55 up and down: that is what looks choppy on a TV */
      if (!hold.thirty) { if (fps < 52) { hold.bad++; if (hold.bad >= 3 && scale === 1 && fps <= 33) steady(); else if (hold.bad >= 4) { hold.bad = 0; if (scale > 0.7) { scale = scale > 0.9 ? 0.85 : 0.7; fit(); } else steady(); } } else hold.bad = 0; }
      else if (fps < 26) { if (++hold.bad >= 4) { hold.bad = 0; if (scale > 0.7) { scale = scale > 0.9 ? 0.85 : 0.7; fit(); } else if (level > 0) tooMuch(); } } else hold.bad = 0;   /* too slow for 30: a smaller picture now, a lighter one from the next race */
      if (hold.n === 60 && pf > 57 && scale === 1 && level < top) { var ms = 99; try { ms = V.stats().jsMs; } catch (e) { } if (ms < 7) setLevel(level + 1); }   /* a minute at full speed with room to spare: better from the next race */
    }, 1000);

    /* ---- the connection: the phone offers, the TV answers; again when it breaks ---- */
    function connect() {
      if (stopped || document.hidden || !track) return; clearTimeout(connT); if (pc) { var o = pc; pc = null; try { o.close(); } catch (e) { } } has = false; early = []; id = Math.random().toString(36).slice(2, 10); var me = id, P = pc = new RTCPeerConnection({ iceServers: STUN, bundlePolicy: "max-bundle" }); tries++;
      say(tries > 1 ? "Looking for the TV again..." : "Connecting to the TV..."); r = P.createDataChannel("r", { ordered: true }); f = P.createDataChannel("f", { ordered: false, maxRetransmits: 0 }); f.binaryType = "arraybuffer"; f.onmessage = fast; r.onmessage = readBig(function (m) { if (pc === P) on(m); });
      r.onopen = function () { tries = 0; clearTimeout(connT); send({ k: "up", v: document.hidden ? 0 : 1 }); say("Ready: this phone draws the next race", "ready"); }; r.onclose = function () { lostNow(P); }; P.onconnectionstatechange = function () { if (P.connectionState === "failed") lostNow(P); };
      var tr; try { tr = P.addTransceiver(track, { direction: "sendonly", sendEncodings: [{ maxBitrate: 6e6, maxFramerate: 30 }] }); } catch (e) { tr = P.addTransceiver(track, { direction: "sendonly" }); } plainVideo(tr); tx = tr.sender; pe = null;
/* H.264: the Fire TV decodes it in hardware */
      P.createOffer().then(function (o) { return P.setLocalDescription(o); }).then(function () { try { var p = tx.getParameters(); p.degradationPreference = "maintain-framerate"; if (p.encodings && p.encodings[0]) { p.encodings[0].maxBitrate = 6e6; p.encodings[0].maxFramerate = 30; } tx.setParameters(p).catch(function () { }); } catch (e) { } return gathered(P, 1500, function (l) { if (pc === P) up.send({ k: "c", id: me, c: l }); }); })
        .then(function () { if (pc === P) up.send({ k: "o", id: me, m: up.manual ? 1 : 0, sdp: P.localDescription.sdp }); }).catch(function (e) { warn("offer", e); });
      connT = setTimeout(function () { if (pc !== P || r.readyState === "open") return; say(tries >= 2 ? "Your phone and the Fire Stick must be on the same Wi-Fi. The TV draws the race itself; this phone keeps trying." : "No answer yet, trying again..."); connT = setTimeout(connect, tries > 3 ? 45000 : 6000); }, 25000);   /* (a Fire Stick busy with a race of its own takes its time) */
    }
    function lostNow(P) { if (pc !== P || stopped) return; r = f = null; shown = false; if (V) setShow(); E = { e: 0, o: null, rc: null, built: false, todo: [], s: null }; ctl.at = 0; ctl.seq = 0; say("The connection to the TV broke, trying again..."); clearTimeout(connT); connT = setTimeout(connect, 1500); }
    /* a sharp picture from the first second: the sending starts at 8 Mbit/s instead of feeling its way up from 0.3. And H.264 level 4.2 (1080p at 60): browsers name 3.1 out of habit (720p at 30), and an iPhone's encoder keeps to what it is told */
    /* THE KIND OF VIDEO (2026-12-26, "The Fire Stick keeps crashing when I use my phone graphics"): it was H.264 at level 4.2 with up to 14 Mbit/s, which a Fire Stick decodes in a chip of its own; when that chokes the whole app goes down.
       Now VP8 (the plain old one every browser can also do without that chip), 720p, 30 pictures a second at an even beat, at most 6 Mbit/s */
    function plainVideo(tr) { try { var c = RTCRtpSender.getCapabilities("video").codecs, v = c.filter(function (x) { return /\/vp8$/i.test(x.mimeType); }), r = c.filter(function (x) { return /\/(rtx|red|ulpfec)$/i.test(x.mimeType); }); if (v.length && tr.setCodecPreferences) tr.setCodecPreferences(v.concat(r)); } catch (e) { warn("the kind of video", e); } }
    function sharp(s) { return String(s); }
    function signal(d) {
      if (d.k === "a" && d.id === id && pc && !has) { var P = pc; has = true; P.setRemoteDescription({ type: "answer", sdp: sharp(d.sdp) }).then(function () { early.splice(0).forEach(function (x) { P.addIceCandidate(x).catch(function () { }); }); }).catch(function (e) { warn("answer", e); }); }
      else if (d.k === "c" && d.id === id && pc) { if (has) (d.c || []).forEach(function (x) { pc.addIceCandidate(x).catch(function () { }); }); else early = early.concat(d.c || []); }
      else if (d.k === "no" && d.id === id) { stop(); up.dead(d.why || "The TV cannot show this phone's picture."); }
    }
    function stop() { stopped = true; clearInterval(iv); clearTimeout(connT); send({ k: "bye" }); var P = pc; pc = null; setTimeout(function () { try { if (P) P.close(); } catch (e) { } }, 100); try { if (V) V.dispose(); } catch (e) { } }
    document.addEventListener("visibilitychange", function () { var h = document.hidden; send({ k: "vis", v: h ? 0 : 1 }); if (V && E.built) setShow(); if (!h && (!r || r.readyState !== "open") && V) connect(); });
    GL.addEventListener("pagehide", function () { send({ k: "vis", v: 0 }); });
    var D = GL.MXDraw = { signal: signal, stop: stop, copy: useCopy, out: null, get V() { return V; }, clock: function () { return { C: ctl.C, T: ctl.T, ct: ctl.ct, slope: ctl.slope, lead: lead(), age: now() - ctl.at }; }, race: function () { return E; }, level: function () { return { level: level, scale: scale, fps: fps }; } };

    /* ---- the game's own files: the list the TV loads, without the voices, the music and the TV's screen ---- */
    var L = (GL.PartyGames && PartyGames.get(ID) || { files: { tv: [] } }).files.tv.filter(function (u) { return !/voice|booth|mxsound|mxmusic|announce|picker|history|intensity|games\/mxwar/.test(u); });
    function add(i) { if (stopped) return; if (i >= L.length) { ready(); return; } var s = document.createElement("script"); s.src = L[i]; s.onload = function () { add(i + 1); }; s.onerror = function () { stop(); up.dead("The race's files did not load on this phone. Try again."); }; document.head.appendChild(s); }
    function ready() {
      document.documentElement.setAttribute("data-quality", LEVELS[level].q);
      (new Function("u", "return import(u)"))(new URL("../mxwar/race3d.js", location.href).href).then(function (m) {
        if (stopped) return; if (!m.supported || !m.supported()) { stop(); up.dead("This phone could not start its 3D graphics."); return; }
        V = m.create(host, { onLap: function () { }, onFinish: function () { }, slow: function () { }, lost: function () { send({ k: "dead", why: "context" }); stop(); up.dead("This phone's graphics stopped. Turn the switch on to try again."); }, shown: function (k, i) { var x; try { x = plain(i || {}); JSON.stringify(x); } catch (e) { x = {}; } if (k === "replay" || k === "replayEnd") mirror(); send({ k: "shown", n: k, i: x }); } });
        try { V.replayGate(function () { return !!ctl.gate; }); } catch (e) { } steady(); fit(); var cv = V.renderer.domElement; track = cv.captureStream(30).getVideoTracks()[0]; try { track.contentHint = "motion"; } catch (e) { } connect();
      }).catch(function (e) { warn("race3d", e); stop(); up.dead("The 3D race did not load on this phone. Try again."); });
    }
    say("Loading the race on this phone..."); add(0);
  }

  /* ---------------- the looks (the TV's lobby steps, the phone's bar) ---------------- */
  function css() {
    if (document.getElementById("mxr-css")) return; var s = document.createElement("style"); s.id = "mxr-css";
    s.textContent = [
      ".mxr-step{display:flex;align-items:center;gap:.7rem;width:100%;max-width:22rem;text-align:left}",
      ".mxr-step > b{flex:none;display:grid;place-items:center;width:2.5rem;height:2.5rem;border-radius:50%;background:var(--gold-200,#e7ca90);color:#14110a;font:400 var(--fs-xl,1.4rem)/1 var(--font-display)}",
      ".mxr-step > span{font:var(--fw-ui-strong,700) var(--fs-lg,1.2rem)/1.2 var(--font-ui);color:var(--text-1,#fff)}",
      ".mxr-step small{display:block;margin-top:.1rem;font:var(--fw-body,400) var(--fs-sm,.95rem)/1.25 var(--font-ui);color:var(--text-2,#cfc9dc)}",
      ".mxr-who{margin:0;max-width:23rem;font:var(--fw-ui,600) var(--fs-sm,.95rem)/1.3 var(--font-ui);color:var(--text-2,#cfc9dc)}.mxr-who.is-on{color:#9be7b0}",
      ".lobby .lcol.mxr-lcol{gap:.6rem}.lobby .lcol.mxr-lcol .qrimg{width:min(14rem,40vh)}.lobby .lcol.mxr-lcol .join-url{font-size:var(--fs-sm,.95rem)}.lobby .lcol.mxr-lcol .code span{width:2.9rem;height:3.4rem}.lobby .lcol.mxr-lcol .code{font-size:var(--fs-3xl,2.2rem)}",
      ".mxr-bar{display:flex;align-items:center;gap:.7rem;width:calc(100% - 1.5rem);max-width:26rem;margin:.6rem auto .2rem;padding:.55rem .7rem;border-radius:1rem;background:rgba(14,14,26,.96);box-shadow:0 0 0 1px rgba(231,202,144,.45),0 .6rem 1.4rem rgba(0,0,0,.6);text-align:left}",
      ".mxr-pic{display:none;flex:none;width:6rem;height:3.375rem;border-radius:.4rem;overflow:hidden;background:#05060a}.mxr-bar.is-on .mxr-pic{display:block}.mxr-pic iframe{display:block;width:100%;height:100%;border:0;pointer-events:none}",
      ".mxr-txt{flex:1 1 auto;min-width:0;display:grid;gap:.15rem}.mxr-txt b{font:var(--fw-ui-strong,700) .95rem/1.2 var(--font-ui);color:var(--text-1,#fff)}.mxr-txt span{font:var(--fw-body,400) .82rem/1.3 var(--font-ui);color:var(--text-2,#cfc9dc)}.mxr-bar.is-live .mxr-txt span{color:#9be7b0}",
      ".mxr-sw{flex:none;min-height:2.75rem}"
    ].join("\n"); document.head.appendChild(s);
  }
  GL.MXRemote = { tv: tv, phone: phone, draw: draw, _: { plain: plain, revive: revive, diff: diff, apply: apply } };
})();
