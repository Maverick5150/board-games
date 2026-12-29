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

  /* ---------------- THE LINK (number 33): how sharp a picture the phone sends, and how it learns what the line, the TV and the phone really carry. Plain functions: nothing here touches the page ---------------- */
  /* bits a second for a picture w x h at fps: the dirt is the hardest thing to film (a thousand crumbs that all move a little), so a generous 0.17 bit a pixel for VP8 at 720p, 0.14 at 1080p; the hardware H.264 of a phone
     keeps its rate worse and gets a tenth less; never under 3 and never over 12 Mbit/s (a home Wi-Fi carries that to a Fire Stick; the stick's decoder has 15 as its limit) */
  function wantBits(w, h, fps, codec) { var px = w * h * (fps || 30), bpp = h > 800 ? 0.25 : 0.24; if (codec === "h264") bpp *= 0.9; return Math.round(Math.max(3e6, Math.min(14.5e6, px * bpp))); }   /* (N3, 2026-12-27, "crystal clear": 0.19 / 0.21 bit a pixel, up from 0.14 / 0.17: 1080p H.264 about 10.6 Mbit/s, 720p about 5; the cap 12 -> 13, still under the 15 the stick's decoder takes; 2026-12-28, the PS5 look: 0.25 / 0.24, 1080p H.264 about 14 Mbit/s: flying dirt and crumbs stay crumbs; the regulator takes it back where the Wi-Fi cannot carry it) */
  /* the answer's codecs, in the order the TV wants: caps = what the TV's own measure (MediaCapabilities) said {h264: hardware and smooth at 720p, hd: 1080p smooth}; mime lists of the receiver (name + fmtp line) -> the list's indexes in order */
  function codecOrder(list, caps) {
    var v = [], h = [], x = [], i, m, f; caps = caps || {};
    for (i = 0; i < list.length; i++) { m = String(list[i].mimeType || "").toLowerCase(); f = String(list[i].sdpFmtpLine || "").toLowerCase();
      if (m === "video/vp8") v.push(i); else if (m === "video/h264" && /profile-level-id=42e01f/.test(f) && /packetization-mode=1/.test(f)) h.push(i); else if (/\/(rtx|red|ulpfec)$/.test(m)) x.push(i); }
    return (caps.h264 ? h.concat(v) : v).concat(x);
  }
  /* the phone's offer: H.264 first only on a phone (its encoder is the chip's own); the TV decides with the list it keeps */
  function offerOrder(list, mobile) {
    var v = [], h = [], x = [], i, m, f;
    for (i = 0; i < list.length; i++) { m = String(list[i].mimeType || "").toLowerCase(); f = String(list[i].sdpFmtpLine || "").toLowerCase();
      if (m === "video/vp8") v.push(i); else if (m === "video/h264" && /profile-level-id=42e01f/.test(f) && /packetization-mode=1/.test(f)) h.push(i); else if (/\/(rtx|red|ulpfec)$/.test(m)) x.push(i); }
    return (mobile ? h.concat(v) : v).concat(x);
  }
  /* "x-google-start-bitrate" and "-min-bitrate" on the first video codec of the answer: the sending starts sharp instead of feeling its way up from 300 kbit/s, and does not fall under what the dirt needs */
  function sharpen(sdp, startK, minK) {
    var L = String(sdp).split("\r\n"), i, vi = -1, pt = null, at = -1, fm = -1, add = "x-google-start-bitrate=" + startK + ";x-google-min-bitrate=" + minK;
    for (i = 0; i < L.length; i++) if (/^m=video /.test(L[i])) { vi = i; pt = (L[i].split(" ")[3] || ""); break; }
    if (vi < 0 || !pt) return String(sdp);
    for (i = vi + 1; i < L.length && !/^m=/.test(L[i]); i++) { if (L[i].indexOf("a=rtpmap:" + pt + " ") === 0) at = i; if (L[i].indexOf("a=fmtp:" + pt + " ") === 0) fm = i; }
    if (at < 0) return String(sdp); if (fm >= 0) L[fm] += ";" + add; else L.splice(at + 1, 0, "a=fmtp:" + pt + " " + add);
    return L.join("\r\n");
  }
  /* the first second-by-second reading of the link -> what to do: {bps: new rate | 0, down: 1 = one step cheaper (the ladder), up: 1 = the rate may climb, why}. Hysteresis: nothing twice within 8 s; a step down needs four bad seconds in a row;
     the rate climbs 12 % after 20 good seconds. s = {fps, lim ("cpu" | "bandwidth" | "none"), loss (0..1), w, h, tvFps, tvDec (ms a picture takes to decode on the TV), bps (now), want (the rate this picture size and codec asks for), t (ms)} */
  function linkStep(st, s) {
    var o = { bps: 0, down: 0, cap: 0, why: "" }, bad, bw = s.lim === "bandwidth" || s.loss > 0.04 || s.rtt > 200;   /* (N3: a round trip over 200 ms counts as a full line) */
    bad = s.lim === "cpu" || (s.tvFps > 0 && s.tvFps < 26) || s.tvDec > 40 || (s.fps > 0 && s.fps < 26);
    st.bad = bad ? (st.bad | 0) + 1 : 0; st.bw = bw ? (st.bw | 0) + 1 : 0; st.good = (!bad && !bw && s.fps >= 28 && s.loss < 0.01) ? (st.good | 0) + 1 : 0;
    if (st.good >= 20) st.floorN = 0;
    /* N3: THE TV GOES QUIET. s.tvAge = ms since the TV last said it was showing pictures (a report with 0 pictures a second counts as quiet). After 6 s the picture drops to 1280 at once, after 12 s the TV draws the race itself */
    if (s.tvAge >= 12000) { o.hand = 1; o.why = "the TV shows no pictures"; return o; }
    if (s.tvAge >= 6000 && s.w > 1300) { st.t = s.t; o.cap = 1280; o.why = "the TV shows no pictures: a smaller picture"; return o; }
    if (s.t - (st.t | 0) < 8000) return o;
    var big = s.w > 1300;   /* only a picture bigger than 720p gets smaller for the line, the encoder or the TV's decoder: the pieces cost the phone's drawing, not the stream */
    if (st.bw >= 3) { st.t = s.t; st.bw = 0; if (s.bps > 3.2e6) { o.bps = Math.max(3e6, Math.round(s.bps * 0.75)); o.why = "the line is full: less per picture"; } else if (big) { o.cap = 1280; o.why = "the line is full: a smaller picture"; } return o; }
    if (st.bad >= 4) { st.t = s.t; st.bad = 0; o.why = s.lim === "cpu" ? "the phone's encoder is busy" : s.tvDec > 40 ? "the TV's decoder is busy" : "pictures are late";
      if (big) o.cap = 1280; else if ((s.lim === "cpu" || s.tvDec > 40 || (s.tvFps > 0 && s.tvFps < 26)) && (st.floorN = (st.floorN | 0) + 1) >= 5) { o.hand = 1; o.why += " even at 720p: the TV draws"; } return o; }
    if (st.good >= 20 && s.bps < s.want * 0.98) { st.t = s.t; st.good = 0; o.bps = Math.min(s.want, Math.round(s.bps * 1.12)); o.why = "the line is free: a sharper picture"; }
    return o;
  }

  /* N3: what the phone does each second (pure, so a node test can feed it numbers). st = its memory ({} at the start of a race), s = linkStep's numbers + {capW (width the picture may have now), level, rung, rungs}.
     Returns {bps, down, cap (a new width limit, 1280), hand, level (the level the NEXT race starts at, or -1), why}. A weak phone is stepped down ONCE per race (to 1280) and the next race starts there too: no up and down */
  function regulate(st, s) {
    var r = { bps: 0, down: 0, cap: 0, hand: 0, level: -1, why: "" }, a;
    if (s.fps < 24 && s.rungs && s.rung >= s.rungs - 1) { if ((st.lowN = (st.lowN | 0) + 1) >= 10) { st.lowN = 0; r.hand = 1; r.why = "this phone cannot hold 30 pictures a second"; return r; } } else st.lowN = 0;
    a = linkStep(st, s); r.bps = a.bps || 0; r.down = a.down || 0; r.hand = a.hand ? 1 : 0; r.why = a.why || "";
    if (a.cap && s.capW > a.cap) { r.cap = a.cap; if (s.level > 1) r.level = 1; }
    return r;
  }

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
    function maxGap() { return GL.__mxRemoteGap != null ? +GL.__mxRemoteGap : 5000; }   /* (2026-12-29: 1.5 s was too strict: one hiccup of the Wi-Fi or a phone that caught its breath, and a Fire TV built its own weaker picture for the rest of the race, a hold card first. A phone that really stops, sleeps or leaves says so itself, at once) */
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
      if (!d.m && !proven && !capable) { reply({ k: "no", id: d.id, why: "Press Turn on: this phone then draws the race for the TV, sharper. After one whole race it is on by itself." }); return; }
      if (!GL.RTCPeerConnection) { reply({ k: "no", id: d.id, why: "This TV cannot show a picture from a phone: its browser is too old." }); return; }
      if (cur && cur.pid !== pid) { var old = cur; try { old.reply({ k: "bump", by: name }); } catch (e) { } drop(old, "bump"); }   /* the newest phone wins */
      else if (cur) drop(cur, "again");
      var c = cur = { id: d.id, pid: pid, name: name, reply: reply, up: false, vis: true, has: false, stream: null, view: null, d: 0, caps: { hd: false, h264: false } };
      var pc = c.pc = new GL.RTCPeerConnection({ iceServers: STUN, bundlePolicy: "max-bundle" });
      pc.ontrack = function (e) { c.stream = e.streams && e.streams[0] || new MediaStream([e.track]); c.rx = e.receiver; /* (the CEO on his Fire Stick, 2026-12-26: "very choppy ... needs to be smoother": with no cushion every picture was shown the moment it came, and over Wi-Fi they come unevenly; 0.13 s of cushion evens them out, the phone draws that much ahead: lead()) */ try { e.receiver.jitterBufferTarget = 130; } catch (x) { } try { e.receiver.playoutDelayHint = 0.13; } catch (x) { } if (c.view) c.view.stream(); };
      pc.ondatachannel = function (e) { var ch = e.channel; if (ch.label === "r") { c.r = ch; ch.onmessage = readBig(function (o) { if (!c.dead) from(c, o); }); ch.onclose = function () { drop(c, "gone"); }; ch.onopen = function () { sendBig(ch, { k: "caps", hd: !!c.caps.hd, h264: !!c.caps.h264 }); change(); }; change(); } else { c.f = ch; ch.binaryType = "arraybuffer"; ch.onmessage = function (ev) { if (!c.dead && c.view) c.view.engine(ev.data); }; } };
      pc.onconnectionstatechange = function () { var s = pc.connectionState; if (s === "failed" || s === "closed") drop(c, "gone"); };
      pc.setRemoteDescription({ type: "offer", sdp: d.sdp }).then(function () { c.has = true; add(c, orphans[d.id]); orphans = {}; return choose(pc, c); }).then(function () { return pc.createAnswer(); }).then(function (a) { return pc.setLocalDescription(a); })
        .then(function () { return gathered(pc, 900, function (l) { if (!c.dead) reply({ k: "c", id: c.id, c: l }); }); }).then(function () { if (!c.dead) reply({ k: "a", id: c.id, sdp: pc.localDescription.sdp }); })
        .catch(function (e) { warn("the hand-shake", e); if (!c.dead) reply({ k: "no", id: c.id, why: "The TV could not take the phone's picture." }); drop(c, "error"); });
      c.iv = setInterval(function () { stats(c); }, 1000); change();
    }
    /* THE KIND OF VIDEO, decided by the TV from what it can really do (2026-12-26: "The Fire Stick keeps crashing when I use my phone graphics": a fixed H.264 level 4.2 at 14 Mbit/s did that).
       MediaCapabilities says whether this TV decodes H.264 (constrained baseline, level 3.1) at 720p smoothly AND in hardware, and whether 1080p at 30 is smooth. VP8 is the way when it does not say so, and a Stick that has gone down
       while H.264 was in use (the mark below is still set when the page starts again) never gets H.264 again. */
    var CG = "bg_mxr_codec"; function cg(v) { try { if (v === undefined) return localStorage.getItem(CG) || ""; if (v === null) localStorage.removeItem(CG); else localStorage.setItem(CG, v); } catch (e) { } return ""; }
    if (/^try/.test(cg())) cg("bad"); try { GL.addEventListener("pagehide", function () { if (/^try/.test(cg())) cg("ok"); }); } catch (e) { }
    function ask(type, w, h, br) { var mc = GL.navigator && navigator.mediaCapabilities; if (!mc || !mc.decodingInfo) return Promise.resolve(null); try { return mc.decodingInfo({ type: "webrtc", video: { contentType: type, width: w, height: h, bitrate: br, framerate: 30 } }).catch(function () { return null; }); } catch (e) { return Promise.resolve(null); } }
    /* the second look (the CEO: "this should automatically be on"): a TV that measures hardware H.264 at 720p as smooth needs no proof race; the guard above (a stopped app) and the codec mark still switch it off */
    var capable = false; ask("video/H264;profile-level-id=42e01f", 1280, 720, 4e6).then(function (r) { capable = !!(r && r.supported && r.smooth && r.powerEfficient && cg() !== "bad"); }).catch(function () { });
    function choose(pc, c) {
      var tr = null; try { pc.getTransceivers().forEach(function (t) { if (!tr && t.receiver && t.receiver.track && t.receiver.track.kind === "video") tr = t; }); } catch (e) { }
      var force = ""; try { force = localStorage.getItem("bg_mxr_force") || ""; } catch (e) { }
      return Promise.all([ask("video/H264;profile-level-id=42e01f", 1280, 720, 4e6), ask("video/VP8", 1920, 1080, 9e6), ask("video/H264;profile-level-id=42e01f", 1920, 1080, 8e6)]).then(function (r) {
        var h = r[0] && r[0].supported && r[0].smooth && r[0].powerEfficient && cg() !== "bad" || force === "h264", hd = (r[1] && r[1].supported && r[1].smooth && r[1].powerEfficient) || (h && r[2] && r[2].smooth) || /hd/.test(force);
        c.caps = { hd: !!hd, h264: !!h }; c.cap = { h264: r[0] && { s: r[0].smooth, p: r[0].powerEfficient }, vp8hd: r[1] && { s: r[1].smooth, p: r[1].powerEfficient } };
        if (!tr || !tr.setCodecPreferences || !GL.RTCRtpReceiver || !RTCRtpReceiver.getCapabilities) return;
        var all = RTCRtpReceiver.getCapabilities("video").codecs, ord = codecOrder(all, c.caps); if (ord.length) tr.setCodecPreferences(ord.map(function (i) { return all[i]; }));
        if (c.caps.h264) cg("try" + Date.now());
      }).catch(function (e) { warn("the kind of video", e); });
    }
    function add(c, l) { (l || []).forEach(function (x) { c.pc.addIceCandidate(x).catch(function () { }); }); }
    /* how long the picture is on its way inside the TV (waiting + decoding), for the phone's clock */
    function stats(c) {
      if (c.dead || !c.rx || !c.r || c.r.readyState !== "open") return;
      c.rx.getStats().then(function (rep) { rep.forEach(function (s) { if (s.type !== "inbound-rtp" || s.kind !== "video") return; var p = c.p || {}, n = (s.jitterBufferEmittedCount || 0) - (p.n || 0), m = (s.framesDecoded || 0) - (p.m || 0), j = (s.jitterBufferDelay || 0) - (p.j || 0), t = (s.totalDecodeTime || 0) - (p.t || 0);
        var dc = m > 0 ? 1000 * t / m : (c.dc || 0), ls = (s.packetsLost || 0) - (p.l || 0), fz = (s.freezeCount || 0) - (p.z || 0); c.dc = dc;
        c.p = { n: s.jitterBufferEmittedCount || 0, m: s.framesDecoded || 0, j: s.jitterBufferDelay || 0, t: s.totalDecodeTime || 0, l: s.packetsLost || 0, z: s.freezeCount || 0 }; if (n > 0) c.d = 1000 * (j / n + (m > 0 ? t / m : 0)); c.info = { fps: s.framesPerSecond || 0, w: s.frameWidth, h: s.frameHeight, dec: s.decoderImplementation, d: Math.round(c.d), lost: s.packetsLost, dc: Math.round(dc), caps: c.caps, cap: c.cap };
        sendBig(c.r, { k: "tvs", d: Math.round(c.d), fps: s.framesPerSecond || Math.max(0, m), dc: Math.round(dc), ls: ls, fz: fz, w: s.frameWidth || 0, h: s.frameHeight || 0 }); }); }).catch(function () { });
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
      var c = null, epoch = 0, ready = false, waitR = null, readyT = 0, on = false, seen = false, clock = null, model = null, copy = null, iv = 0, pokeAt = 0, gateFn = null, fly = null, flyDone = null, st = {}, cutW = null, cutAck = null, cutAckT = 0, eye = null, eyeT = 0, falls = [], sizeK = "", prepK = "", vfc = 0, frames = 0, fT = 0, hist = [], failed = false, I = null, eT = 0, kicks = [], askT = 0, tickT = 0, blackN = 0;
      var v = document.createElement("video"), fr = document.createElement("canvas");
      v.muted = true; v.defaultMuted = true; v.autoplay = true; v.playsInline = true; v.setAttribute("playsinline", ""); v.setAttribute("muted", ""); v.setAttribute("disablepictureinpicture", ""); v.className = "mxr-video";
      v.style.cssText = "position:absolute;left:0;top:0;width:100%;height:100%;object-fit:cover;background:#05060a;display:none;z-index:3"; fr.style.cssText = "position:absolute;left:0;top:0;width:100%;height:100%;display:none;z-index:4";
      host.appendChild(v); host.appendChild(fr); v.__view = function () { return V.dbg(); };   /* (for the tests) */
      function tx(o) { return !!(c && !c.dead && sendBig(c.r, o)); }
      function eyeNow() { return eye && !failed && ready && on && now() - eyeT < 1500 ? eye : null; }
      function frame() { frames++; fT = now(); }
      function watchFrames() { if (v.requestVideoFrameCallback) { var g = ++vfc, f = function () { if (g !== vfc) return; frame(); v.requestVideoFrameCallback(f); }; v.requestVideoFrameCallback(f); } }
      function bind() { c = cur; if (!c) return false; c.view = V; stream(); return true; }
      function stream() { if (!c || !c.stream || v.srcObject === c.stream) return; v.srcObject = c.stream; var p = v.play(); if (p && p.catch) p.catch(function (e) { warn("play", e); }); watchFrames(); }
      function fail(why) {
        if (failed) return; failed = true; T.why = why; T.whyAt = readyT ? Math.round(now() - readyT) : -1; ready = false; mark(false); if (waitR) { waitR.no(why); waitR = null; }
        var name = c ? c.name : "The"; tx({ k: "show", v: 0 }); if (c && !c.dead && why !== "sleep") { cool(why === "slow" ? 30000 : 10000); tx({ k: "slow", why: why }); } else if (c && !c.dead) cool(3000);
        try { if (seen && v.videoWidth) { fr.width = Math.min(1920, v.videoWidth); fr.height = Math.round(fr.width * v.videoHeight / v.videoWidth); fr.getContext("2d").drawImage(v, 0, 0, fr.width, fr.height); fr.style.display = "block"; } } catch (e) { }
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
        hist.push([t, frames]); while (hist.length > 2 && t - hist[0][0] > 10200) hist.shift();
        T.fps = hist.length > 1 ? (frames - hist[0][1]) * 1000 / Math.max(1, t - hist[0][0]) : 0;
        if (seen && blackN < 2 && t - readyT > (blackN ? 4000 : 1200)) { blackN++; if (black()) tx({ k: "black" }); }
        if (seen && t - fT > maxGap()) { fail("nopic"); return; }
        if (!seen && t - readyT > (GL.__mxRemoteFirst || 8000)) { fail("nopic"); return; }
        if (seen && hist[0] && t - hist[0][0] >= 10000 && T.fps < (t - readyT < 16000 ? Math.min(8, minFps()) : minFps())) fail("slow");   /* (the first 16 seconds the phone is still finding the picture it can hold) */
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
        warm: function () { return new Promise(function (res, rej) { var e = epoch; if (waitR) waitR.no("again"); waitR = { e: e, ok: function () { res(true); }, no: rej }; setTimeout(function () { if (waitR && waitR.e === e && epoch === e && !failed) fail("late"); }, GL.__mxRemoteWarm || 60000); }); },
        warming: function () { return !ready && !failed; }, get ready() { return ready; },
        show: function (x) { mark(!!x && !failed); if (!!x !== on || x) { on = !!x; tx({ k: "show", v: on ? 1 : 0 }); hist.length = 0; fT = now(); if (on) reveal(); else { stopEngine(); } } },
        /* the phone draws behind the TV's own picture until the race view changes over */
        quiet: function () { on = true; tx({ k: "show", v: 1 }); v.style.display = "block"; v.style.visibility = "hidden"; },
        flowing: function () { return ready && frames > 0 && now() - fT < 500; },
        resize: function () { size(false); },
        quality: function () { var i = c && c.info || {}; return { label: "drawn by " + (c ? c.name + "'s phone" : "a phone"), tier: "remote", pr: host.clientWidth ? (v.videoWidth || 1280) / host.clientWidth : 1, ladderMean: T.fps > 1 ? 1000 / T.fps : 0, info: i }; },
        revUp: function (ms) { if (!ready) return false; return tx({ k: "call", f: "revUp", a: [ms] }); }, drop: function () { tx({ k: "call", f: "drop", a: [] }); },
        hold: function (o) { tx({ k: "call", f: "hold", a: [plain(o || null)] }); }, focus: function (s) { var ok = tx({ k: "call", f: "focus", a: [plain(s)] }); cutW = ok && s && s.lineId != null ? { id: s.lineId, t: now() } : null; return ok; },   /* E1 (v131): the story goes with the line; the voice waits for the phone's answer (storyReady) */
        storyReady: function (id) { if (id == null || !cutW || cutW.id !== id || failed || !ready || !on) return true; if (cutAck === id) return now() - cutAckT >= 250; return now() - cutW.t > 2700; },   /* (the phone has cut, and the picture's own delay of the video has passed; or 2.7 s and the voice goes on: a TV shot runs 3.5 s) */
        voiceStart: function (id) { tx({ k: "call", f: "voiceStart", a: [id] }); }, replaying: function () { return !!st.rp; },
        /* who is in the phone's picture (its "eye" messages, under 1.5 s old; a phone without them: everybody, as before) */
        canSeat: function (s) { if (st.rp) return -1; var e = eyeNow(); return e && e.g.indexOf(s) >= 0 ? 0 : 1; }, see: function (s) { var e = eyeNow(); return e ? (e.s.indexOf(s) >= 0 ? 1 : 0) : 1; },
        shotAge: function () { var e = eyeNow(); return e ? e.a + (now() - eyeT) / 1000 : 99; }, crashOn: function () { var e = eyeNow(); return !!(e && e.x); },
        setFlag: function (f) { tx({ k: "call", f: "setFlag", a: [f] }); }, setRed: function (s) { tx({ k: "call", f: "setRed", a: [s] }); },
        camModes: function () { return st.modes || []; }, camState: function () { return { mode: st.mode || "auto", replay: !!st.rp }; },
        camMode: function (m) { if (!st.modes || st.modes.some(function (x) { return x.id === m; })) st.mode = m; tx({ k: "call", f: "camMode", a: [m] }); return st.mode; },
        camNext: function () { var l = st.modes || [], i = l.map(function (x) { return x.id; }).indexOf(st.mode); if (!l.length) return null; return V.camMode(l[(i + 1) % l.length].id); },
        camReplay: function () { return ready && tx({ k: "call", f: "camReplay", a: [] }); }, replaySet: function (s) { tx({ k: "call", f: "replaySet", a: [s] }); return s; }, replayGate: function (fn) { gateFn = fn; },
        replayStop: function () { if (!st.rp) return false; return tx({ k: "call", f: "replayStop", a: [] }); },
        flight: function (o) { if (!ready || !fly || !tx({ k: "fly" })) return null; flyDone = o && o.done || null; return fly; },
        flightStop: function (why) { if (!flyDone) return false; tx({ k: "call", f: "flightStop", a: [why || "skip"] }); var f = flyDone; setTimeout(function () { if (flyDone === f) { flyDone = null; f(why || "skip"); } }, 700); return true; },
        crashes: function () { return falls; }, poke: poke, dbg: function () { return { ready: ready, seen: seen, failed: failed, on: on, frames: frames, age: readyT ? Math.round((now() - readyT) / 1000) : -1, epoch: epoch, why: T.why || "", whyAt: T.whyAt, fps: Math.round(T.fps || 0) }; },
        dispose: function () { mark(false); failed = true; clearInterval(iv); iv = 0; vfc++; stopEngine(); if (c && !c.dead) { tx({ k: "idle" }); if (c.view === V) c.view = null; } try { v.srcObject = null; } catch (e) { } v.remove(); fr.remove(); c = null; },
        from: function (o) {
          if (o.k === "ready") { if (o.e !== epoch || failed) return; ready = true; readyT = now(); blackN = 0; fly = o.fl || null; seen = false; hist.length = 0; fT = now(); var f0 = frames, t0 = now(), w = waitR; waitR = null; if (o.st) st = o.st;
            (function go() { if (failed) return; if (v.requestVideoFrameCallback ? frames > f0 : v.videoWidth) { seen = true; } if (seen || now() - t0 > 2500) { if (w) w.ok(); if (!seen) { var q = setInterval(function () { if (failed || seen) { clearInterval(q); return; } if (frames > f0) { seen = true; clearInterval(q); } }, 100); } return; } setTimeout(go, 40); })(); return; }
          if (o.k === "cut") { cutAck = o.id; cutAckT = now(); GL.__mxCuts = (GL.__mxCuts | 0) + 1; return; }
          if (o.k === "eye") { if (o.s && o.g) { eye = o; eyeT = now(); } return; }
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
          var P = I.cam.position, Q = I.cam.quaternion; P.x = a[12]; P.y = a[13]; P.z = a[14]; Q.x = a[15]; Q.y = a[16]; Q.z = a[17]; Q.w = a[18]; try { var FCk = GL.MXWar.FightClock; if (FCk) FCk.setCode(a[19]); } catch (e) { }   /* N4: the two seats that fight have no running clock in the TV's timing */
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
      if (on || !S || can()) return; on = true; say("Getting ready..."); awake(); fr = document.createElement("iframe"); fr.title = "The race this phone draws"; fr.tabIndex = -1; fr.src = "mxdraw.html"; GL.__mxDrawHost = { manual: man, say: function (t, k) { if (on) say(t, k); }, send: function (d) { if (S && on) S.send(d); }, dead: function (t, again) { off(t); if (again) comeBack(); } }; el.querySelector(".mxr-pic").appendChild(fr);
    }
    function off(t, tell) {
      if (!on) { if (t) say(t); return; } on = false; try { if (fr && fr.contentWindow && fr.contentWindow.MXDraw) fr.contentWindow.MXDraw.stop(); } catch (e) { } if (S && tell) S.send({ k: "x" }); var f = fr; fr = null; setTimeout(function () { if (f) f.remove(); }, 150); if (lock) { try { lock.release(); } catch (e) { } lock = null; } say(t || "");
    }
    /* THE PHONE'S 3D WAS TAKEN AWAY (another app, a call, too little memory) or its files did not come: the picture starts again by itself, up to three times; nobody has to find the switch (the TV draws the race on until then) */
    var back = 0, pend = false;
    function comeBack() { if (back >= 3 || refused()) { say("This phone's graphics stopped. Turn the switch on to try again."); return; } back++; if (document.hidden) { pend = true; return; } setTimeout(again, 2500); }
    function again() { pend = false; if (!on && S && !refused()) start(); }
    document.addEventListener("visibilitychange", function () { if (!document.hidden) { awake(); if (pend) setTimeout(again, 800); } });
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
  /* what a phone starts with, by its graphics chip (r3d-quality.js gpuClass): the tier of the view and the width of the picture it films at the most. The view's own ladder (r3d-quality.js PCUTS) then moves it within that: the size of the picture
     first (down to 1280 wide = 720p), then the dear pieces one by one; the TV's own measure (caps) decides whether 1920 is allowed at all. A level that a phone could not hold is not tried again (LKEY + "max") */
  var LEVELS = [{ q: "balanced", w: 1280 }, { q: "high", w: 1280 }, { q: "high", w: 1920 }, { q: "ultra", w: 1920 }], LV0 = 1, LKEY = "bg_mxwar_drawlevel4";   /* (4: every phone starts fresh, by its chip: the old store may hold a level that was lowered by mistake) */
  function draw() {
    var up = GL.parent !== GL && GL.parent.__mxDrawHost || { say: function () { }, send: function () { }, dead: function () { } }, host = document.getElementById("v3"), V = null, pc = null, r = null, f = null, id = "", track = null, stopped = false, has = false, early = [], tries = 0, connT = 0, tx = null;
    var tvAt = 0, tvMsg = 0, tvOk = false, ctlAt = 0, capW = 0, fromStore = false, tvHd = false, tvH264 = false, tvdc = 0, bps = 0, link = {}, lastOut = null, codecs = {}, upN = 0, lastRung = -1, E = { e: 0, o: null, rc: null, built: false, todo: [], s: null }, shown = false, size = { w: 1280, h: 720 }, level = LV0, scale = 1, fps = 0, enc = 8, rtt = 4, tvd = 40, tvf = 0, sentF = "", sentS = "", ctl = { seq: 0, t: 0, ct: 0, slope: 0, at: 0, C: 0, T: 0, gate: 1 }, kicks = [];
    try { var l0 = localStorage.getItem(LKEY); if (l0 != null && +l0 >= 0 && +l0 < LEVELS.length) level = Math.min(LEVELS.length - 1, +l0), fromStore = true; } catch (e) { }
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
        a[0] = n; a[1] = Math.max(0, MODES.indexOf(I.mode)); a[2] = I.finished ? 1 : 0; a[3] = I.home ? 1 : 0; a[4] = I.rev; a[5] = I.revSec; a[6] = I.revLen; a[7] = I.replay ? 1 : 0; a[8] = I.subj; a[9] = I.year; a[10] = I.venue === "outdoor" ? 1 : 0; a[11] = acc.clock; acc.clock = 0; a[12] = P.x; a[13] = P.y; a[14] = P.z; a[15] = Q.x; a[16] = Q.y; a[17] = Q.z; a[18] = Q.w; a[19] = I.fight || 0; a[20] = E.e;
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
    function fit() { var h = Math.round(size.h), w = Math.round(size.w); host.style.width = w + "px"; host.style.height = h + "px"; var k = Math.min(document.documentElement.clientWidth / w, document.documentElement.clientHeight / h) || 0.1; host.style.transform = "scale(" + k + ")"; if (V) try { V.resize(); } catch (e) { warn("size", e); } }
    GL.addEventListener("resize", function () { var w = parseFloat(host.style.width) || 1280, h = parseFloat(host.style.height) || 720; host.style.transform = "scale(" + Math.min(document.documentElement.clientWidth / w, document.documentElement.clientHeight / h) + ")"; });
    function setShow() { try { V.show(shown && !document.hidden); } catch (e) { warn("show", e); } }
    function build(X) {
      if (!fromStore && level < 2 && tvHd && phoneHd()) level = 2;   /* (N3: the TV measured 1080p as smooth and this phone is big enough: the first race is filmed at 1920 wide; the ladder's own size steps (floor 1280) and the level store bring it down by themselves when it cannot hold 30 a second) */
      var Q = LEVELS[level], p = null, k0 = -1; say("Building the track for the TV..."); try { if (V.quality().tier !== Q.q) V.setQuality(Q.q); } catch (e) { }
      try { var rg = JSON.parse(localStorage.getItem(LKEY + "rung") || "null"); if (rg && rg.l === level) k0 = rg.k; } catch (e) { }   /* (where the ladder settled the last time at this level: the picture does not start at the top and fall) */
      try { V.phoneDraw(true, { fps: 30, w: Math.min(Q.w, tvHd ? 1920 : 1280), k: k0 }); } catch (e) { warn("the phone's cuts", e); } capW = Math.min(Q.w, tvHd ? 1920 : 1280); link = {};   /* (N3: a new race: a new width limit and a fresh memory for the regulator) */ fit();
      try { p = V.prepareWorld ? V.prepareWorld(X.o) : null; } catch (e) { p = null; }
      Promise.resolve(p).then(function () { return new Promise(function (z) { setTimeout(z, 0); }); }).then(function () {
        if (E !== X || stopped) return; ctl.C = ctl.ct; ctl.T = now(); kicks = []; V.setRace(X.o); if (X.rc) V.setModel(X.rc, { clock: clock }); X.built = true; var w = V.warm ? V.warm() : null; X.todo.splice(0).forEach(call); setShow(); return w;
      }).then(function () {
        if (E !== X || stopped) return; var fl = null; try { if (V.flight && !(X.rc && X.rc.phase !== "gate")) { fl = V.flight({}); if (fl) V.flightStop("look"); } } catch (e) { fl = null; } hold.n = 0; hold.t = now() + 6000; X.live = true;   /* (2026-12-29: from here on the phone judges its own speed. It used to start while the track was still being built: "0 pictures a second" for ten seconds, and a phone that needed longer for a new track gave the race back to the TV and was set to a lighter picture for good) */
        send({ k: "ready", e: X.e, fl: fl ? plain(fl) : null, st: state() }); say("Drawing for the TV", "live");
      }).catch(function (e) { warn("the race", e); if (E === X) { send({ k: "dead", why: String(e && e.message || e).slice(0, 120) }); say("This phone could not build the race: the TV draws it."); } });
    }
    function call(m) { try { var x = V[m.f] && V[m.f].apply(V, m.a || []); if (m.f === "camReplay" || m.f === "camMode") mirror(); if (m.f === "focus" && m.a && m.a[0] && m.a[0].lineId != null) ackCut(m.a[0].lineId); return x; } catch (e) { warn(m.f, e); } }
    /* E1 (v131): the phone tells the TV the moment its director has gone to what the line is about (the voice waits for it) */
    function ackCut(id) { var n = 0; (function p() { var ok = true; try { ok = !V.storyReady || V.storyReady(id); } catch (e) { ok = true; } if (ok || ++n > 55) { GL.__mxAcks = (GL.__mxAcks | 0) + 1; GL.__mxAckN = n; send({ k: "cut", id: id }); } else setTimeout(p, 50); })(); }
    function state() { var s = { mode: "auto", rp: 0, modes: [] }; try { var q = V.camState(); s.mode = q.mode; s.rp = q.replay ? 1 : 0; s.modes = V.camModes(); } catch (e) { } return s; }
    /* the camera's eyes for the TV's announcers: who is in this phone's picture now (r3d-cams.js see: in the frame, a tenth of it high), who cannot be shown (gone), how old the shot is, a fall on screen. 4 times a second; the TV's booth asks R3.see / canSeat / shotAge / crashOn */
    function eye() { if (stopped || !V || !E.built || !shown || !V.seeAll || !r || r.readyState !== "open") return; try { var a = V.seeAll(false), s = [], g = [], i; for (i = 0; i < a.length; i++) { if (a[i][1] > 0) s.push(a[i][0]); else if (V.canSeat(a[i][0]) === 0) g.push(a[i][0]); } send({ k: "eye", s: s, g: g, a: Math.round(V.shotAge() * 10) / 10, x: V.crashOn() ? 1 : 0 }); } catch (e) { } }
    setInterval(eye, 250);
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
        case "tvs": tvMsg = now(); if (m.fps > 0) { tvAt = tvMsg; tvOk = true; } tvd = tvd * 0.6 + m.d * 0.4; tvf = m.fps; tvdc = tvdc * 0.6 + (m.dc || 0) * 0.4; break;
        case "caps": tvHd = !!m.hd; tvH264 = !!m.h264; break;   /* what the TV itself measured it can decode (MediaCapabilities): 1080p smooth, hardware H.264 */
        case "slow": if (m.why === "slow" || m.why === "nopic") { if (m.why === "slow") tooMuch(); say("The picture was too slow: the TV draws for now, this phone tries again with a lighter picture."); } break;
        case "idle": shown = false; setShow(); say("Ready: this phone draws the next race", "ready"); break;
      }
    }
    function phoneHd() { try { var qs = GL.location.search; try { if (GL.parent && GL.parent !== GL) qs += GL.parent.location.search; } catch (e) { } if (/[?&]film=1080\b/.test(qs)) return true; if (/[?&]film=720\b/.test(qs)) return false; var d = GL.devicePixelRatio || 1, sw = Math.max(GL.screen.width, GL.screen.height) * d; return sw >= 1900 && (navigator.hardwareConcurrency || 4) >= 6 && (navigator.deviceMemory || 4) >= 4; } catch (e) { return false; } }
    function setLevel(l) { level = l; try { localStorage.setItem(LKEY, String(l)); } catch (e) { } }

    /* ---- the line of truth, the delay, how well the phone holds it (once a second) ---- */
    var hold = { n: 0, t: 0, low: 0 }, pf = 0, pe = null, top = LEVELS.length - 1; try { var l1 = localStorage.getItem(LKEY + "max"), l2 = +localStorage.getItem(LKEY + "maxT") || 0; if (l1 != null && Date.now() - l2 > 864e5) { localStorage.removeItem(LKEY + "max"); l1 = null; } if (l1 != null && +l1 >= 0) top = Math.min(top, +l1); } catch (e) { }   /* (a limit holds for a day: a phone that was hot or busy once gets its full picture back) */
    /* BATTERY (number 34): a phone under 15 % and not charging draws a lighter picture (two ladder steps, once, quietly); the next charge gives the ladder its room back by itself */
    var bat = null, eco = false; try { if (navigator.getBattery) navigator.getBattery().then(function (b) { bat = b; }, function () { }); } catch (e) { }
    function lowPower() { var low = !!(bat && !bat.charging && bat.level < 0.15); if (low && !eco) { eco = true; try { V.nudge(1, "battery"); V.nudge(1, "battery"); } catch (e) { } } else if (!low && bat && bat.charging) eco = false; }
    function keepTop() { try { localStorage.setItem(LKEY + "max", String(top)); localStorage.setItem(LKEY + "maxT", String(Date.now())); } catch (e) { } }
    function tooMuch() { top = Math.max(0, level - 1); keepTop(); setLevel(top); }   /* (what this phone could not hold is not tried again) */
    function steady() { try { V.hold30(true); } catch (e) { } }
    function codecName() { var c = lastOut && codecs[lastOut.codec] || ""; return /h264/i.test(c) ? "h264" : /vp8/i.test(c) ? "vp8" : /vp9/i.test(c) ? "vp9" : ""; }
    /* the rate the sender may use now: its own (the picture's size and the codec ask for a rate), moved by what the line says (linkStep) */
    function setBits(b) { if (!tx || !b) return; bps = b; try { var q = tx.getParameters(); if (q.encodings && q.encodings[0]) { q.encodings[0].maxBitrate = b; q.encodings[0].maxFramerate = 30; tx.setParameters(q).catch(function () { }); } } catch (e) { } }
    /* a phone that cannot hold 30 pictures a second even at its lightest: the TV draws this race (it keeps the last picture on screen meanwhile, never black), and the next race starts one level lighter */
    var LAB = false; try { LAB = /[?&]lab=1\b/.test(GL.parent.location.search); } catch (e) { }   /* (a test on a slow computer: the phone never gives the race back) */
    function handBack() { tooMuch(); say("This phone could not hold 30 pictures a second: the TV draws this race. The next one starts with a lighter picture."); send({ k: "dead", why: "slow" }); shown = false; setShow(); }
    function control(o) {
      if (!shown || !E.built || !E.live || document.hidden || now() < hold.t || !V) return; var Z = {}; try { Z = V.quality(); } catch (e) { }
      say("Drawing for the TV: " + o.fps + " pictures a second" + (o.h ? " · " + o.h + "p" : ""), "live"); hold.n++; pf = pf ? pf * 0.8 + o.fps * 0.2 : o.fps;
      var want = wantBits(o.w || 1280, o.h || 720, 30, o.cn), t = now(); if (!capW) capW = Math.min(LEVELS[level].w, tvHd ? 1920 : 1280); if (t - ctlAt > 3000 || !tvAt) tvAt = t; ctlAt = t;   /* (a new race, or the first second: the TV gets its six seconds from now) */   /* (a TV whose reports come but never carry a number of pictures, an old web engine: not quiet; its own watch, view().tick, decides there) */
      if (!bps || Math.abs(want / bps - 1) > 0.3 && (!link.t || t - link.t > 8000) && o.w !== lastOut.pw) { setBits(want); }
      /* the regulator (N3, regulate()): the ladder at its floor and under 24 pictures a second for ten seconds, or the TV quiet for 12 s: the TV draws; the TV quiet for 6 s, or a full line, or a late picture: 1280 at once (once per race, and the next race starts there) */
      var a = regulate(link, { fps: o.fps, lim: o.lim, loss: o.loss || 0, rtt: rtt, w: o.w, h: o.h, tvFps: tvf, tvDec: tvdc, tvAge: tvOk || t - tvMsg > 3000 ? t - tvAt : 0, bps: bps || want, want: want, t: t, capW: capW, level: level, rung: Z.rung, rungs: Z.rungs });
      if (a.hand && !LAB) { if (a.why) say(a.why, "live"); handBack(); return; }
      lowPower();
      if (a.cap) { capW = a.cap; try { V.phoneDraw(true, { fps: 30, w: capW }); say(a.why, "live"); } catch (e) { } if (a.level >= 0) { top = Math.min(top, a.level); keepTop(); setLevel(Math.min(level, a.level)); } } if (a.bps) { setBits(a.bps); say(a.why, "live"); } if (a.down) { try { if (V.nudge && V.nudge(1, "link")) say(a.why + ": a lighter picture", "live"); } catch (e) { } }
      if (lastOut) lastOut.pw = o.w;
      if (hold.n % 15 === 0 && Z.rungs) try { localStorage.setItem(LKEY + "rung", JSON.stringify({ l: level, k: Z.rung })); } catch (e) { }   /* (where the ladder has settled) */
      if (hold.n === 90 && pf >= 29 && Z.rung === 0 && level < top && !(LEVELS[level + 1].w > 1280 && !tvHd)) { var ms = 99; try { ms = V.stats().jsMs; } catch (e) { } if (ms < 9) setLevel(level + 1); }   /* a minute and a half at full strength with room to spare: better from the next race */
    }
    var iv = setInterval(function () {
      if (stopped || !pc || !tx) return; mirror();
      tx.getStats().then(function (rep) {
        var o = { fps: 0, lim: "none", loss: 0, w: 0, h: 0, cn: "" };
        rep.forEach(function (s) {
          if (s.type === "codec") codecs[s.id] = s.mimeType;
          if (s.type === "outbound-rtp" && s.kind === "video") { var q = pe || {}, n = (s.framesEncoded || 0) - (q.n || 0), t = (s.totalEncodeTime || 0) - (q.t || 0); fps = n; if (n > 0 && t > 0) enc = enc * 0.6 + 400 * t / n; pe = { n: s.framesEncoded || 0, t: s.totalEncodeTime || 0 }; o.fps = s.framesPerSecond || n; o.w = s.frameWidth; o.h = s.frameHeight; o.lim = s.qualityLimitationReason || "none"; o.codec = s.codecId; o.enc = s.encoderImplementation; o.ms = n > 0 ? Math.round(1000 * t / n) : 0; o.pli = s.pliCount; o.nack = s.nackCount; }
          if (s.type === "remote-inbound-rtp" && s.kind === "video") { if (s.roundTripTime > 0) rtt = rtt * 0.6 + s.roundTripTime * 400; o.loss = s.fractionLost || 0; }
        }); o.cn = codecName(); lastOut = lastOut || {}; for (var ok in o) lastOut[ok] = o[ok]; D.out = { fps: o.fps, w: o.w, h: o.h, enc: o.enc, lim: o.lim, codec: o.codec, cn: o.cn, ms: o.ms, bps: bps, loss: o.loss, tvdc: tvdc };
        control(lastOut);
      }).catch(function () { });
    }, 1000);

    /* ---- the connection: the phone offers, the TV answers; again when it breaks ---- */
    function connect() {
      if (stopped || document.hidden || !track) return; clearTimeout(connT); if (pc) { var o = pc; pc = null; try { o.close(); } catch (e) { } } has = false; early = []; id = Math.random().toString(36).slice(2, 10); var me = id, P = pc = new RTCPeerConnection({ iceServers: STUN, bundlePolicy: "max-bundle" }); tries++;
      say(tries > 1 ? "Looking for the TV again..." : "Connecting to the TV..."); r = P.createDataChannel("r", { ordered: true }); f = P.createDataChannel("f", { ordered: false, maxRetransmits: 0 }); f.binaryType = "arraybuffer"; f.onmessage = fast; r.onmessage = readBig(function (m) { if (pc === P) on(m); });
      r.onopen = function () { tries = 0; clearTimeout(connT); send({ k: "up", v: document.hidden ? 0 : 1 }); say("Ready: this phone draws the next race", "ready"); }; r.onclose = function () { lostNow(P); }; P.onconnectionstatechange = function () { if (P.connectionState === "failed") lostNow(P); };
      var tr, b0 = bps || wantBits(Math.min(LEVELS[level].w, tvHd ? 1920 : 1280), Math.round(Math.min(LEVELS[level].w, tvHd ? 1920 : 1280) * 9 / 16), 30, ""); bps = b0;
      try { tr = P.addTransceiver(track, { direction: "sendonly", sendEncodings: [{ maxBitrate: b0, maxFramerate: 30, priority: "high", networkPriority: "high" }] }); } catch (e) { try { tr = P.addTransceiver(track, { direction: "sendonly" }); } catch (x) { warn("the sender", x); return; } } plainVideo(tr); tx = tr.sender; pe = null;
/* H.264: the Fire TV decodes it in hardware */
      P.createOffer().then(function (o) { return P.setLocalDescription(o); }).then(function () { try { var p = tx.getParameters(); p.degradationPreference = "maintain-framerate"; if (p.encodings && p.encodings[0]) { p.encodings[0].maxBitrate = bps; p.encodings[0].maxFramerate = 30; p.encodings[0].scaleResolutionDownBy = 1; } tx.setParameters(p).catch(function () { }); } catch (e) { } return gathered(P, 1500, function (l) { if (pc === P) up.send({ k: "c", id: me, c: l }); }); })
        .then(function () { if (pc === P) up.send({ k: "o", id: me, m: up.manual ? 1 : 0, sdp: P.localDescription.sdp }); }).catch(function (e) { warn("offer", e); });
      connT = setTimeout(function () { if (pc !== P || r.readyState === "open") return; say(tries >= 2 ? "Your phone and the Fire Stick must be on the same Wi-Fi. The TV draws the race itself; this phone keeps trying." : "No answer yet, trying again..."); connT = setTimeout(connect, tries > 3 ? 45000 : 6000); }, 25000);   /* (a Fire Stick busy with a race of its own takes its time) */
    }
    function lostNow(P) { if (pc !== P || stopped) return; r = f = null; shown = false; if (V) setShow(); E = { e: 0, o: null, rc: null, built: false, todo: [], s: null }; ctl.at = 0; ctl.seq = 0; say("The connection to the TV broke, trying again..."); clearTimeout(connT); connT = setTimeout(connect, 1500); }
    /* a sharp picture from the first second: the sending starts at 8 Mbit/s instead of feeling its way up from 0.3. And H.264 level 4.2 (1080p at 60): browsers name 3.1 out of habit (720p at 30), and an iPhone's encoder keeps to what it is told */
    /* THE KIND OF VIDEO (2026-12-26, "The Fire Stick keeps crashing when I use my phone graphics"): it was H.264 at level 4.2 with up to 14 Mbit/s, which a Fire Stick decodes in a chip of its own; when that chokes the whole app goes down.
       Now VP8 (the plain old one every browser can also do without that chip), 720p, 30 pictures a second at an even beat, at most 6 Mbit/s */
    function plainVideo(tr) { try { var c = RTCRtpSender.getCapabilities("video").codecs, o = offerOrder(c, /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || "")); if (o.length && tr.setCodecPreferences) tr.setCodecPreferences(o.map(function (i) { return c[i]; })); } catch (e) { warn("the kind of video", e); } }
    function sharp(s) { return sharpen(s, Math.round(bps / 1000 * 0.9), Math.round(Math.min(bps, 6e6) / 1000 * 0.55)); }   /* (the answer, as it comes: the sending starts at 90 % of the rate it may use and does not fall under half of it) */
    function signal(d) {
      if (d.k === "a" && d.id === id && pc && !has) { var P = pc; has = true; P.setRemoteDescription({ type: "answer", sdp: sharp(d.sdp) }).then(function () { early.splice(0).forEach(function (x) { P.addIceCandidate(x).catch(function () { }); }); }).catch(function (e) { warn("answer", e); }); }
      else if (d.k === "c" && d.id === id && pc) { if (has) (d.c || []).forEach(function (x) { pc.addIceCandidate(x).catch(function () { }); }); else early = early.concat(d.c || []); }
      else if (d.k === "no" && d.id === id) { stop(); up.dead(d.why || "The TV cannot show this phone's picture."); }
    }
    function stop() { stopped = true; clearInterval(iv); clearTimeout(connT); send({ k: "bye" }); var P = pc; pc = null; setTimeout(function () { try { if (P) P.close(); } catch (e) { } }, 100); try { if (V) V.dispose(); } catch (e) { } }
    document.addEventListener("visibilitychange", function () { var h = document.hidden; send({ k: "vis", v: h ? 0 : 1 }); if (V && E.built) setShow(); if (!h && (!r || r.readyState !== "open") && V) connect(); });
    GL.addEventListener("pagehide", function () { send({ k: "vis", v: 0 }); });
    var D = GL.MXDraw = { film: function () { return { level: level, top: top, w: LEVELS[level].w, q: LEVELS[level].q, tvHd: tvHd, tvH264: tvH264, phoneHd: phoneHd(), bps: bps, fromStore: fromStore, shown: shown, built: E.built, hidden: document.hidden, ctl: hold.n, tvAge: tvAt ? Math.round(now() - tvAt) : -1, capW: capW, out: D.out && { fps: D.out.fps, w: D.out.w } }; }, signal: signal, stop: stop, copy: useCopy, out: null, get V() { return V; }, clock: function () { return { C: ctl.C, T: ctl.T, ct: ctl.ct, slope: ctl.slope, lead: lead(), age: now() - ctl.at }; }, race: function () { return E; }, level: function () { return { level: level, scale: scale, fps: fps }; } };

    /* ---- the game's own files: the list the TV loads, without the voices, the music and the TV's screen ---- */
    var L = (GL.PartyGames && PartyGames.get(ID) || { files: { tv: [] } }).files.tv.filter(function (u) { return !/voice|booth|mxsound|mxmusic|announce|picker|history|intensity|games\/mxwar/.test(u); });
    function add(i) { if (stopped) return; if (i >= L.length) { ready(); return; } var s = document.createElement("script"); s.src = L[i]; s.onload = function () { add(i + 1); }; s.onerror = function () { stop(); up.dead("The race's files did not load on this phone. Trying again...", true); }; document.head.appendChild(s); }
    function ready() {
      document.documentElement.setAttribute("data-quality", LEVELS[level].q);
      (new Function("u", "return import(u)"))(new URL("../mxwar/race3d.js", location.href).href).then(function (m) {
        if (stopped) return; if (!m.supported || !m.supported()) { stop(); up.dead("This phone could not start its 3D graphics."); return; }
        V = m.create(host, { onLap: function () { }, onFinish: function () { }, slow: function () { }, lost: function () { send({ k: "dead", why: "context" }); if (!document.hidden) setLevel(Math.max(0, level - 1)); stop(); up.dead("This phone's graphics stopped for a moment. They start again by themselves.", true); }, shown: function (k, i) { var x; try { x = plain(i || {}); JSON.stringify(x); } catch (e) { x = {}; } if (k === "replay" || k === "replayEnd") mirror(); send({ k: "shown", n: k, i: x }); } });
        try { if (!fromStore) { var gc = V.quality().gpuClass; level = Math.min(top, gc >= 3 ? 3 : gc === 2 ? 2 : gc === 1 ? 1 : 0); } } catch (e) { }   /* (a phone seen for the first time: by its chip) */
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
  GL.MXRemote = { tv: tv, phone: phone, draw: draw, _: { plain: plain, revive: revive, diff: diff, apply: apply, wantBits: wantBits, codecOrder: codecOrder, offerOrder: offerOrder, sharpen: sharpen, linkStep: linkStep, regulate: regulate } };
})();
