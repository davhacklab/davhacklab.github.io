// Hero: DHIVE is cut out of the water, so the letters are windows onto the reef.
// Scrolling zooms through the "I", the mascot explains the club (hero-octo.js), and his ink clears onto the page.
(function () {
  "use strict";
  const sec = document.querySelector(".hero.dh");
  if (!sec) return;
  const svg = sec.querySelector(".dh__ink");
  const texts = Array.prototype.slice.call(sec.querySelectorAll(".dh__text"));
  const zooms = Array.prototype.slice.call(sec.querySelectorAll(".dh__zoom"));
  const grad = document.getElementById("dh-sea");
  const sea = svg.querySelector(":scope > rect");
  const box = sec.querySelector(".octo");
  const copy = sec.querySelector(".dh__copy");

  const clamp = function (v, a, b) { return Math.min(b, Math.max(a, v)); };
  const sm = function (a, b, x) { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

  let vw = 0, vh = 0, fx = 0, fy = 0, maxS = 60, ready = false, last = -1;

  function layout() {
    vw = window.innerWidth;
    vh = sec.querySelector(".dh__pin").clientHeight; // not innerHeight: that jumps when a phone's address bar hides
    svg.setAttribute("viewBox", "0 0 " + vw + " " + vh);
    svg.setAttribute("preserveAspectRatio", "none");
    grad.setAttribute("y2", vh);
    const narrow = vw < 700;
    const pad = sec.querySelector(".dh__title").offsetLeft; // line up with the text
    const t0 = texts[0];
    texts.forEach(function (t) { t.setAttribute("font-size", 100); t.setAttribute("x", 0); t.setAttribute("y", 0); });
    const len = t0.getComputedTextLength() || 300;
    const short = vh < 520 && vw > vh; // a phone held sideways
    const fs = Math.min(100 * (vw - pad * 2) / len, short ? vh * 0.36 / 0.727 : Infinity);
    const cap = fs * 0.727;
    const base = vh * (short ? 0.45 : narrow ? 0.4 : 0.5) + cap / 2;
    const x = pad - fs * 0.02;
    texts.forEach(function (t) { t.setAttribute("font-size", fs.toFixed(2)); t.setAttribute("x", x.toFixed(2)); t.setAttribute("y", base.toFixed(2)); });
    let e;
    try { e = t0.getExtentOfChar(2); } catch (err) { e = { x: vw * 0.45, width: fs * 0.3 }; }
    fx = e.x + e.width / 2;
    fy = base - cap * 0.5;
    const stem = fs * 0.18;
    maxS = (2.4 * Math.hypot(vw, vh)) / stem;
    sec.style.setProperty("--wt", (base - cap) + "px");
    sec.style.setProperty("--wb", base + "px");
    ready = true;
    last = -1;
    update();
  }

  function update() {
    if (!ready || !vh) return;
    const r = sec.getBoundingClientRect();
    const T = -r.top / vh, end = sec.offsetHeight / vh - 1;
    if (Math.abs(T - last) < 0.0006) return;
    last = T;
    const p = clamp(T, 0, end);
    const z = sm(0.14, 1.43, p);
    // Chrome stops drawing very large mask text, so the zoom goes about 11x and the water then dissolves around you
    const s = Math.exp(Math.log(11) * Math.pow(z, 1.25));
    const fade = sm(0.7, 1, z);
    sea.style.opacity = (1 - fade).toFixed(3);
    const tf = "translate(" + fx.toFixed(2) + " " + fy.toFixed(2) + ") scale(" + s.toFixed(4) + ") translate(" + (-fx).toFixed(2) + " " + (-fy).toFixed(2) + ")";
    zooms.forEach(function (g) { g.setAttribute("transform", tf); });
    svg.style.visibility = p > 1.47 ? "hidden" : "";

    const gone = sm(0.0, 0.28, p);
    copy.style.opacity = (1 - gone).toFixed(3);
    copy.style.transform = "translateY(" + (-gone * 70).toFixed(1) + "px)";
    copy.style.visibility = gone > 0.99 ? "hidden" : "";

    explain(p);
    if (window.dhiveOcto) window.dhiveOcto.set(T);
    else if (box) box.style.opacity = (1 - sm(6.2, 7, p)).toFixed(3); // no 3D: the water simply fades
    sec.classList.toggle("is-done", T >= end - 0.01);
  }

  // What he says. Each line plays when you reach it, word by word, while his mouth moves.
  const says = Array.prototype.slice.call(sec.querySelectorAll(".say"));
  const FROM = [1.5, 2.28, 3.04, 3.8, 4.56, 5.32, 6.12], LAST = FROM.length - 1;
  const words = says.map(function (el) {
    let n = 0;
    (function walk(node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (c) {
        if (c.nodeType !== 3) { walk(c); return; }
        const f = document.createDocumentFragment();
        c.textContent.split(/(\s+)/).forEach(function (w) {
          if (!w) return;
          if (/^\s+$/.test(w)) { f.appendChild(document.createTextNode(" ")); return; }
          const o = document.createElement("span"); o.className = "w"; o.style.setProperty("--i", n++); o.textContent = w; f.appendChild(o);
        });
        node.replaceChild(f, c);
      });
    })(el);
    return n;
  });
  let beat = -1;
  function explain(p) {
    let b = -1;
    if (p >= FROM[0] && p < FROM[LAST]) { b = 0; while (b < LAST - 1 && p >= FROM[b + 1]) b++; }
    document.documentElement.classList.toggle("is-explaining", p > 0.45 && p < 7);
    document.documentElement.classList.toggle("is-hero", last < sec.offsetHeight / vh - 0.9);
    if (b === beat) return;
    beat = b;
    says.forEach(function (el, i) { el.classList.toggle("is-on", i === b); el.classList.toggle("is-past", i < b || (b < 0 && p > 3)); });
    if (window.dhiveOcto) window.dhiveOcto.say(b, b < 0 ? 0 : 0.5 + words[b] * 0.085);
  }
  window.addEventListener("dhive:octo", function () { const b = beat; beat = -2; last = -9; update(); if (b < 0) window.dhiveOcto.say(-1, 0); });

  // without 3D, the flat mascot stands in
  const still = sec.querySelector(".octo__still"), flat = document.querySelector(".mascot__svg");
  if (still && flat) still.innerHTML = flat.innerHTML.replace(/<defs>[\s\S]*?<\/defs>/g, ""); // shares the real one's colours

  window.addEventListener("resize", function () { layout(); });
  if (document.fonts) {
    if (document.fonts.ready) document.fonts.ready.then(layout);
    document.fonts.addEventListener && document.fonts.addEventListener("loadingdone", layout);
  }
  setTimeout(layout, 1500);
  setTimeout(layout, 4000);
  window.addEventListener("load", layout);
  layout();
  // One loop for everything: Lenis moves the page, then the zoom, then the 3D scene, in the same frame
  const step = function (now) { update(); if (window.dhiveOcto && !document.hidden) window.dhiveOcto.tick(now); };
  if (window.gsap) gsap.ticker.add(function (time) { step(time * 1000); });
  else (function loop(now) { if (now) step(now); requestAnimationFrame(loop); })();
})();
