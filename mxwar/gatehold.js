/* MOTOCROSS WAR - THE PICTURE WHILE THE 3D RACE GETS READY (the audit of the start, 2026-12-27: "a black picture for about four seconds").
   The card "The riders roll up to the gate" used to float over nothing. This paints what the place looks like before the first frame: a dusk sky, the light towers with their haze, the roofline and the crowd's camera flashes,
   with the name of the place and of the race. Pure CSS in one element (no picture file, nothing drawn per frame: the animations run on the compositor, so they move while the page builds the 3D world).
   MXWar.GateHold.paint(host, title, sub): host = the element that holds the card (solo: .mx-v3hold, Party TV: .mxp-v3hold); title = the place, sub = the race. ES5, a plain script. */
(function () {
  "use strict";
  var G = (window.MXWar = window.MXWar || {}), done = false;
  function css() {
    if (done) return; done = true;
    var s = document.createElement("style");
    s.textContent =
      ".gh-p{position:absolute;inset:0;z-index:-1;overflow:hidden;pointer-events:none;background:linear-gradient(180deg,#07090f 0%,#10182a 38%,#3a2a2e 62%,#7a4a2c 72%,#2a1d16 72.2%,#1a120d 100%)}" +
      ".gh-p i{position:absolute;display:block}" +
      ".gh-roof{left:-5%;right:-5%;top:50%;height:23%;background:#0a0c12;clip-path:polygon(0 100%,0 38%,8% 30%,30% 18%,50% 14%,70% 18%,92% 30%,100% 38%,100% 100%)}" +
      ".gh-crowd{left:-5%;right:-5%;top:60%;height:12.4%;background:repeating-linear-gradient(90deg,#1b1620 0 6px,#2a2029 6px 9px,#15111a 9px 15px,#34262a 15px 17px)}" +
      ".gh-floor{left:0;right:0;top:72.2%;bottom:0;background:radial-gradient(90% 60% at 50% 0%,#5a3b28 0%,#2c1e15 60%,#150e0a 100%)}" +
      ".gh-lt{top:8%;width:11%;height:11%;border-radius:50%;background:radial-gradient(circle,rgba(255,244,214,.95) 0 6%,rgba(255,226,170,.5) 14%,rgba(255,200,120,.16) 40%,rgba(255,200,120,0) 70%);animation:ghGlow 3.2s ease-in-out infinite}" +
      ".gh-fl{width:6px;height:6px;border-radius:50%;background:#fff;opacity:0;animation:ghFlash 2.6s linear infinite}" +
      ".gh-t{position:absolute;left:0;right:0;top:14%;text-align:center;color:#f3e6cf;font:700 clamp(1.4rem,5.4vw,3rem)/1.1 var(--font-ui,system-ui,sans-serif);letter-spacing:.04em;text-shadow:0 2px 18px rgba(0,0,0,.8)}" +
      ".gh-s{position:absolute;left:0;right:0;top:calc(14% + clamp(1.8rem,6.4vw,3.6rem));text-align:center;color:#ecb967;font:600 clamp(.7rem,1.9vw,1.1rem)/1.2 var(--font-ui,system-ui,sans-serif);letter-spacing:.18em;text-transform:uppercase}" +
      "@keyframes ghGlow{0%,100%{opacity:.78}50%{opacity:1}}" +
      "@keyframes ghFlash{0%,86%{opacity:0}88%{opacity:1}92%{opacity:.2}100%{opacity:0}}" +
      "@media (prefers-reduced-motion:reduce){.gh-lt,.gh-fl{animation:none}.gh-fl{opacity:0}}";
    document.head.appendChild(s);
  }
  function make() {
    var p = document.createElement("div"), h = "", i, x;
    p.className = "gh-p"; p.setAttribute("aria-hidden", "true");
    h += "<i class='gh-roof'></i><i class='gh-crowd'></i><i class='gh-floor'></i>";
    for (i = 0; i < 5; i++) h += "<i class='gh-lt' style='left:" + (6 + i * 20) + "%;animation-delay:" + (i * 0.55).toFixed(2) + "s'></i>";
    for (i = 0; i < 14; i++) { x = (i * 37 + 11) % 97; h += "<i class='gh-fl' style='left:" + (3 + x) + "%;top:" + (61 + (i * 13) % 9) + "%;animation-delay:" + ((i * 0.61) % 2.6).toFixed(2) + "s;animation-duration:" + (2.2 + (i % 4) * 0.5) + "s'></i>"; }
    h += "<div class='gh-t'></div><div class='gh-s'></div>";
    p.innerHTML = h; return p;
  }
  G.GateHold = {
    paint: function (host, title, sub) {
      if (!host) return; css();
      var p = host.querySelector(".gh-p"); if (!p) { p = make(); host.insertBefore(p, host.firstChild); }
      var t = p.querySelector(".gh-t"), s = p.querySelector(".gh-s");
      if (t && t.textContent !== (title || "")) t.textContent = title || "";
      if (s && s.textContent !== (sub || "")) s.textContent = sub || "";
    }
  };
})();
