// DHIVE landing page, v3: the world, the water, the mascot and the scroll story (GSAP ScrollTrigger + Lenis).
// Every effect is an enhancement. Without scripting, or with reduced motion, the page is complete and readable.

(function () {
  "use strict";

  const doc = document.documentElement;
  const reduceMq = window.matchMedia("(prefers-reduced-motion: reduce)");
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");
  const clamp = function (v, a, b) { return Math.min(b, Math.max(a, v)); };
  const lerp = function (a, b, t) { return a + (b - a) * t; };
  const smooth = function (t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  const $ = function (sel, root) { return (root || document).querySelector(sel); };
  const $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  const TAU = Math.PI * 2;

  const world = $(".world");
  const depthEl = $(".depth");
  const depthRead = $("[data-depth-read]");
  const navEl = $(".nav");
  const intro = $(".intro");
  const mascot = $(".mascot");

  let vw = window.innerWidth;
  let vh = window.innerHeight;
  let scrollY = window.scrollY;
  let velocity = 0; // px per frame, smoothed
  let lastY = scrollY;
  let docMax = 1;
  const intro_ = { zoom: 1 }; // opening-animation offsets that scroll code must respect

  // ======================================================================
  // MENU, NAV
  // ======================================================================
  const menu = $("#siteMenu");
  if (menu) {
    document.addEventListener("click", function (e) {
      if (menu.open && !menu.contains(e.target)) menu.open = false;
    });
    $$("a", menu).forEach(function (a) { a.addEventListener("click", function () { menu.open = false; }); });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && menu.open) { menu.open = false; $("summary", menu).focus(); }
    });
  }

  const navBar = $(".nav__links");
  const navLinks = navBar ? $$("a.nav__top", navBar) : [];
  const navThumb = navBar && $(".nav__thumb", navBar);
  function moveThumb(link) {
    if (!navThumb || !link) return;
    navBar.classList.add("nav--live");
    document.querySelector(".nav").classList.add("nav--live");
    navThumb.style.setProperty("--x", link.offsetLeft + "px");
    navThumb.style.setProperty("--w", link.offsetWidth + "px");
  }
  function setCurrent(id) {
    let hit = null;
    navLinks.forEach(function (a) {
      const on = a.getAttribute("href") === id;
      a.classList.toggle("is-current", on);
      if (on) hit = a;
    });
    if (hit) moveThumb(hit);
  }
  const navMap = { "#learn": "#learn", "#features": "#learn", "#path": "#learn", "#build": "#build", "#projects": "#build", "#together": "#community", "#testimonials": "#community", "#events": "#community", "#story": "#about", "#leadership": "#about", "#faq": "#about" };
  const sections = $$("main section[id], .hero");
  const secIO = new IntersectionObserver(function (entries) {
    entries.forEach(function (en) {
      if (!en.isIntersecting) return;
      const id = en.target.classList.contains("hero") ? "#top" : "#" + en.target.id;
      setCurrent(navMap[id] || id);
      mascotSection(en.target.classList.contains("hero") ? "top" : en.target.id);
    });
  }, { rootMargin: "-45% 0px -50% 0px" });
  sections.forEach(function (s) { secIO.observe(s); });
  window.addEventListener("resize", function () { const cur = $(".is-current", navBar); if (cur) moveThumb(cur); });

  // ======================================================================
  // SPLIT TEXT
  // ======================================================================
  function splitChars(el) {
    const text = el.textContent;
    el.textContent = "";
    return text.split("").map(function (c) {
      const m = document.createElement("span");
      m.className = "char-mask";
      const s = document.createElement("span");
      s.className = "ch";
      s.textContent = c;
      m.appendChild(s);
      el.appendChild(m);
      return s;
    });
  }

  // Wraps each word of every text node (keeps <em> and other inline children intact)
  function splitWordsDeep(el) {
    const label = el.textContent.replace(/\s+/g, " ").trim();
    el.setAttribute("aria-label", label);
    const out = [];
    (function walk(node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (n) {
        if (n.nodeType === 3) {
          const parts = n.textContent.split(/(\s+)/);
          const frag = document.createDocumentFragment();
          parts.forEach(function (p) {
            if (!p) return;
            if (/^\s+$/.test(p)) { frag.appendChild(document.createTextNode(" ")); return; }
            const m = document.createElement("span");
            m.className = "sw";
            m.setAttribute("aria-hidden", "true");
            const i = document.createElement("span");
            i.textContent = p;
            m.appendChild(i);
            frag.appendChild(m);
            out.push(i);
          });
          node.replaceChild(frag, n);
        } else if (n.nodeType === 1) walk(n);
      });
    })(el);
    return out;
  }

  // ======================================================================
  // PANELS, STAGES, COUNTERS, TIMER (play once when they arrive)
  // ======================================================================
  const playIO = new IntersectionObserver(function (entries) {
    entries.forEach(function (en) {
      if (!en.isIntersecting) return;
      en.target.classList.add("is-playing");
      playIO.unobserve(en.target);
    });
  }, { threshold: 0.35 });
  $$(".panel, .stage").forEach(function (el) { playIO.observe(el); });

  function countUp(el) {
    const end = parseInt(el.getAttribute("data-count"), 10);
    if (reduceMq.matches || !end) return;
    const start = performance.now();
    el.textContent = "0";
    (function step(now) {
      const p = clamp((now - start) / 1500, 0, 1);
      el.textContent = String(Math.round(end * (1 - Math.pow(1 - p, 3))));
      if (p < 1) requestAnimationFrame(step);
    })(start);
  }
  const countIO = new IntersectionObserver(function (entries) {
    entries.forEach(function (en) {
      if (!en.isIntersecting) return;
      countIO.unobserve(en.target);
      countUp(en.target);
    });
  }, { threshold: 0.6, rootMargin: "0px 0px -30% 0px" });
  $$("[data-count]").forEach(function (el) { countIO.observe(el); });

  const timer = $("[data-timer]");
  if (timer && !reduceMq.matches) {
    const parts = timer.textContent.split(":").map(Number);
    let secs = parts[0] * 3600 + parts[1] * 60 + parts[2];
    let id = 0;
    const pad = function (n) { return String(n).padStart(2, "0"); };
    new IntersectionObserver(function (en) {
      clearInterval(id);
      if (en[0].isIntersecting) id = setInterval(function () {
        secs++;
        timer.textContent = pad(Math.floor(secs / 3600)) + ":" + pad(Math.floor(secs / 60) % 60) + ":" + pad(secs % 60);
      }, 1000);
    }).observe(timer);
  }

  // Panel spotlight and project-card tilt follow the pointer
  $$(".panel").forEach(function (p) {
    p.addEventListener("pointermove", function (e) {
      const r = p.getBoundingClientRect();
      p.style.setProperty("--mx", e.clientX - r.left + "px");
      p.style.setProperty("--my", e.clientY - r.top + "px");
    });
  });
  $$(".card__shot").forEach(function (s) {
    if (!finePointer.matches) return;
    s.addEventListener("pointermove", function (e) {
      const r = s.getBoundingClientRect();
      s.style.setProperty("--ty", ((e.clientX - r.left) / r.width - 0.5) * 10 + "deg");
      s.style.setProperty("--tx", (0.5 - (e.clientY - r.top) / r.height) * 8 + "deg");
    });
    s.addEventListener("pointerleave", function () { s.style.setProperty("--ty", "0deg"); s.style.setProperty("--tx", "0deg"); });
  });

  // ======================================================================
  // THE WORLD: scroll-linked environment, depth readout
  // ======================================================================
  const marks = $$("[data-depth]");
  const statement = $("[data-scrub]");
  const statementWords = statement && !reduceMq.matches ? splitWordsDeep(statement).map(function (i) { i.parentNode.classList.add("w"); return i.parentNode; }) : [];
  const track = $(".descent__track");
  const trackLine = track && $(".descent__line", track);
  const bandRow = $(".band__row");
  const hero = $(".hero");
  const aboutEl = $("#about");
  let lastDepth = -1;

  function measure() {
    vw = window.innerWidth;
    vh = window.innerHeight;
    docMax = Math.max(1, doc.scrollHeight - vh);
  }


  // ======================================================================
  // THE DIVER
  // He is a floating body, not a sprite on rails: he chases a slow S-curve through a soft spring, so he trails
  // your scroll, overshoots a touch and settles. No flips. He leans into his drift, bobs on his buoyancy, drops
  // through the surface on load (with a splash), and leaves a bubble trail that thickens when you scroll fast.
  // ======================================================================
  const diverEl = $(".diver");
  const dv = { x: 0, y: 0, vx: 0, vy: 0, w: 200, s: 1, released: false, placed: false, instant: false, splashed: false, behind: null };
  let lastFrameT = 0;

  function diverTarget(p) {
    const mobile = vw < 700;
    const heroX = mobile ? 0.72 : 0.562;
    const heroY = mobile ? 0.245 : 0.425;
    const surfaced = smooth(scrollY / (vh * 0.9));
    const curveX = (mobile ? 0.68 : 0.70) + (mobile ? 0.12 : 0.16) * Math.sin(p * TAU * 2.0);
    const curveY = 0.50 + 0.06 * Math.sin(p * TAU * 4.5);
    return [vw * lerp(heroX, curveX, surfaced), vh * lerp(heroY, curveY, surfaced)];
  }

  function diverUpdate(tNow, p, dt) {
    if (!diverEl || reduceMq.matches) return;
    const w = diverEl.offsetWidth || 240;
    dv.w = w;
    dv.s = lerp(1, 0.62, smooth(p * 1.15));
    const t = diverTarget(p);
    const tx = t[0] - w / 2, ty = t[1] - w * 0.5;
    if (!dv.released) {
      dv.x = tx;
      dv.y = -w * 0.65; // descends smoothly into the cave opening on load
      dv.vx = dv.vy = 0;
    } else if (dv.instant && !dv.placed) {
      dv.x = tx; dv.y = ty; dv.placed = true;
    } else {
      const k = 46, c = 11.5; // responsive spring that settles cleanly
      dv.vx += ((tx - dv.x) * k - dv.vx * c) * dt;
      dv.vy += ((ty - dv.y) * k - dv.vy * c) * dt;
      dv.x += dv.vx * dt;
      dv.y += dv.vy * dt;
    }

    const cx = dv.x + w / 2, cy = dv.y + w * 0.52;
    const bob = Math.sin(tNow / 1100) * 6;
    const lean = clamp(dv.vx * 0.012, -12, 12) + clamp(dv.vy * 0.004, -6, 6) + Math.sin(tNow / 1500 + 1) * 1.6;
    const fade = 1 - smooth((p - 0.93) / 0.05);
    diverEl.style.opacity = fade.toFixed(3);
    diverEl.style.transform = "translate3d(" + dv.x.toFixed(1) + "px," + (dv.y + bob).toFixed(1) + "px,0) scale(" + dv.s.toFixed(3) + ") rotate(" + lean.toFixed(2) + "deg)";
    const dark = parseFloat(world ? world.style.getPropertyValue("--dark") : "0") || 0;
    diverEl.style.setProperty("--db", (1 - 0.4 * dark).toFixed(3));
    diverEl.style.setProperty("--ds", (1 - 0.15 * dark).toFixed(3));
    const behind = scrollY > vh * 0.65;
    if (behind !== dv.behind) { diverEl.classList.toggle("is-behind", behind); dv.behind = behind; }

    // bubbles from the regulator
    if (dv.released && fade > 0.3) {
      const speed = Math.hypot(dv.vx, dv.vy);
      if (Math.random() < 0.04 + Math.min(speed * 0.0007, 0.32)) {
        spawnBubble(cx - w * 0.34 * dv.s + (Math.random() - 0.5) * 8, cy + w * 0.3 * dv.s + (Math.random() - 0.5) * 8, 1.6 + Math.random() * 3.4);
      }
    }
  }

  // ======================================================================
  // PROJECT REEF HOTSPOTS: blue-rimmed corals in scene-cave-reef.webp highlight DHIVE projects
  // ======================================================================
  const reefEl = $(".reef");
  const reefDock = $(".reef__dock");
  const reefCard = $(".reef__card");
  const heroSec = $(".hero");

  const PROJECTS_REEF = [
    { id: "voicepal", short: "VoicePal", tag: "Featured project · Speech & NLP", name: "VoicePal", color: "#6fd0ff",
      x: 21.5, y: 74.5, w: 7.5, h: 7.5,
      blurb: "A speech therapy platform built by DHIVE students that analyses phonemes in real time and tracks fluency progress.",
      tools: ["Speech recognition", "NLP", "Audio processing"],
      links: [{ t: "Open VoicePal", h: "https://voicepal-pec.netlify.app/", ext: true }, { t: "View in showcase", h: "#projects" }] },
    { id: "herbalens", short: "HerbaLens", tag: "Featured project · Computer vision", name: "HerbaLens", color: "#ffc95c",
      x: 34.5, y: 83.5, w: 12.5, h: 12.5,
      blurb: "Identifies medicinal plants from a single leaf photograph, then surfaces Ayurvedic properties and herbal remedies.",
      tools: ["Computer vision", "Image classifier", "Ayurvedic botany"],
      links: [{ t: "Open HerbaLens", h: "https://herballens.netlify.app/", ext: true }, { t: "View in showcase", h: "#projects" }] },
    { id: "vrikshmitra", short: "Vrikshmitra", tag: "Featured project · IoT & Telemetry", name: "Vrikshmitra", color: "#68e8cc",
      x: 41.5, y: 91.0, w: 8.0, h: 9.0,
      blurb: "A forest protection network combining environmental sensors and geospatial risk models to detect fire conditions early.",
      tools: ["IoT sensors", "Telemetry", "Risk modelling"],
      links: [{ t: "Open Vrikshmitra", h: "https://druva.netlify.app", ext: true }, { t: "View in showcase", h: "#projects" }] },
    { id: "more", short: "45+ builds", tag: "Student showcase · Open archive", name: "More student builds", color: "#9cc8ff",
      x: 51.0, y: 95.5, w: 8.0, h: 8.0,
      blurb: "Browse 45+ apps, bots, and hardware builds shipped by DAV CPS Haridwar students—or submit your own project.",
      tools: ["45+ Projects", "Free mentorship", "Cloud credits"],
      links: [{ t: "All projects", h: "projects.html" }, { t: "Submit your build", h: "projects.html#submitModal" }] }
  ];

  const reef = { pins: [], pills: [], open: null, pinned: null, closeT: 0 };

  function reefBuild() {
    if (!reefEl || !reefCard) return;
    PROJECTS_REEF.forEach(function (f, i) {
      const btn = document.createElement("button");
      btn.className = "coral-pin";
      btn.type = "button";
      btn.dataset.field = f.id;
      btn.style.setProperty("--c", f.color);
      btn.style.setProperty("--x", f.x + "%");
      btn.style.setProperty("--y", f.y + "%");
      btn.style.setProperty("--w", f.w + "%");
      btn.style.setProperty("--h", f.h + "%");
      btn.style.setProperty("--delay", (-i * 0.85).toFixed(2) + "s");
      btn.setAttribute("aria-expanded", "false");
      btn.setAttribute("aria-controls", "reef-card");
      btn.setAttribute("aria-label", f.name + ": " + f.tools.join(", "));
      btn.innerHTML = '<span class="coral-pin__halo" aria-hidden="true"></span><span class="coral-pin__tag" aria-hidden="true">' + f.short + "</span>";
      reefEl.appendChild(btn);
      reef.pins.push({ f: f, el: btn });
      btn.addEventListener("mouseenter", function () { reefOpen(f.id, false); });
      btn.addEventListener("focus", function () { reefOpen(f.id, false); });
      btn.addEventListener("mouseleave", reefLater);
      btn.addEventListener("click", function () {
        if (reef.pinned === f.id) { reefClose(); return; }
        reefOpen(f.id, true);
        if (!reduceMq.matches) {
          const r = btn.getBoundingClientRect();
          for (let s = 0; s < 5; s++) spawnBubble(r.left + r.width * (0.25 + Math.random() * 0.5), r.top + r.height * 0.35, 1.8 + Math.random() * 3.2);
        }
      });

      if (reefDock) {
        const pill = document.createElement("button");
        pill.className = "reef__pill";
        pill.type = "button";
        pill.dataset.field = f.id;
        pill.style.setProperty("--c", f.color);
        pill.setAttribute("aria-expanded", "false");
        pill.setAttribute("aria-controls", "reef-card");
        pill.innerHTML = "<i></i><span>" + f.short + "</span>";
        reefDock.appendChild(pill);
        reef.pills.push({ f: f, el: pill });
        pill.addEventListener("mouseenter", function () { reefOpen(f.id, false); });
        pill.addEventListener("focus", function () { reefOpen(f.id, false); });
        pill.addEventListener("mouseleave", reefLater);
        pill.addEventListener("click", function () {
          if (reef.pinned === f.id) { reefClose(); return; }
          reefOpen(f.id, true);
        });
      }
    });
    reefCard.addEventListener("mouseenter", function () { clearTimeout(reef.closeT); });
    reefCard.addEventListener("mouseleave", reefLater);
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") {
        reefClose();
        if (document.activeElement && document.activeElement.closest && document.activeElement.closest(".coral-pin, .reef__pill")) {
          document.activeElement.blur();
        }
      }
    });
    document.addEventListener("click", function (e) { if (reef.open && !e.target.closest(".coral-pin, .reef__pill, .reef__card")) reefClose(); });
  }

  function reefLater() {
    if (reef.pinned) return;
    clearTimeout(reef.closeT);
    reef.closeT = setTimeout(reefClose, 900);
  }

  function reefOpen(id, pin) {
    clearTimeout(reef.closeT);
    const co = reef.pins.filter(function (c) { return c.f.id === id; })[0];
    if (!co) return;
    const f = co.f;
    if (reef.open !== id) {
      reefCard.style.setProperty("--c", f.color);
      reefCard.innerHTML =
        '<button class="reef__close" type="button" aria-label="Close project details"><svg class="i i-sm"><use href="#i-plus"/></svg></button>' +
        '<p class="reef__tag">' + f.tag + "</p><h3>" + f.name + "</h3><p>" + f.blurb + "</p><ul>" +
        f.tools.map(function (t) { return "<li>" + t + "</li>"; }).join("") + '</ul><div class="reef__links">' +
        f.links.map(function (l) { return '<a class="reef__link" href="' + l.h + '"' + (l.ext ? ' target="_blank" rel="noopener noreferrer"' : "") + ">" + l.t + ' <svg class="i i-sm"><use href="#i-arrow-up-right"/></svg></a>'; }).join("") + "</div>";
      $(".reef__close", reefCard).addEventListener("click", function () { reefClose(); co.el.focus(); });
      $$("a[href^='#']", reefCard).forEach(function (a) { a.addEventListener("click", reefClose); });
      reefCard.hidden = false;
      reefCard.style.animation = "none";
      void reefCard.offsetWidth;
      reefCard.style.animation = "";
    }
    schoolMode = id;
    if (reef.open !== id) mascotProject(id);
    reef.open = id;
    reef.pinned = pin ? id : (reef.pinned === id ? id : null);
    reef.pins.forEach(function (c) {
      c.el.classList.toggle("is-open", c.f.id === id);
      c.el.setAttribute("aria-expanded", c.f.id === id ? "true" : "false");
    });
    reef.pills.forEach(function (p) {
      p.el.classList.toggle("is-open", p.f.id === id);
      p.el.setAttribute("aria-expanded", p.f.id === id ? "true" : "false");
    });
    reefEl.classList.add("has-open");
    if (vw >= 900 && !heroSec.classList.contains("sea")) {
      const cr = co.el.getBoundingClientRect(), hr = heroSec.getBoundingClientRect();
      const half = reefCard.offsetWidth / 2 || 165;
      const left = clamp(cr.left - hr.left + cr.width / 2, half + 16, hr.width - half - 16);
      reefCard.style.left = left + "px";
      reefCard.style.bottom = Math.max(hr.bottom - cr.top + 18, hr.height * 0.16) + "px";
    } else {
      reefCard.style.left = "";
      reefCard.style.bottom = "";
    }
  }

  function reefClose() {
    clearTimeout(reef.closeT);
    schoolMode = null;
    if (reef.open) mascotProject(null);
    reef.open = null;
    reef.pinned = null;
    if (reefCard) reefCard.hidden = true;
    if (reefEl) reefEl.classList.remove("has-open");
    reef.pins.forEach(function (c) { c.el.classList.remove("is-open"); c.el.setAttribute("aria-expanded", "false"); });
    reef.pills.forEach(function (p) { p.el.classList.remove("is-open"); p.el.setAttribute("aria-expanded", "false"); });
  }

  // ======================================================================
  // POINTER LIGHT + 3D DEPTH PARALLAX
  // ======================================================================
  const lamp = $(".world__lamp");
  const glow = { lx: 0.54, ly: 0.38, tx: 0.54, ty: 0.38, px: 0, py: 0 };
  window.addEventListener("pointermove", function (e) { glow.tx = e.clientX / vw; glow.ty = e.clientY / vh; }, { passive: true });
  function waterTick() {
    if (scrollY > vh * 1.05 || reduceMq.matches) return;
    glow.lx = lerp(glow.lx, glow.tx, 0.06);
    glow.ly = lerp(glow.ly, glow.ty, 0.06);
    glow.px = (glow.lx - 0.5) * 2;
    glow.py = (glow.ly - 0.5) * 2;
    if (lamp) {
      lamp.style.setProperty("--lx", (glow.lx * 100).toFixed(1) + "%");
      lamp.style.setProperty("--ly", (glow.ly * 100).toFixed(1) + "%");
    }
    if (heroSec && window.scrollY < heroSec.offsetHeight - vh * 1.95) return; // nothing here shows behind the hero
    if (world) {
      world.style.setProperty("--px", glow.px.toFixed(3));
      world.style.setProperty("--py", glow.py.toFixed(3));
    }
  }


  // ======================================================================
  // THE SCHOOL (the hive): a few thousand fish simulated in code, circling the headline.
  // Each one follows its own place on a ring through a spring, and parts around the pointer.
  // Every so often they lock into a hexagon; hovering a project coral gives them that project's shape.
  // ======================================================================
  const schoolTints = { voicepal: [111, 208, 255], herbalens: [255, 201, 92], vrikshmitra: [104, 232, 204], more: [160, 200, 255] };
  let schoolMode = null;

  // Fish are drawn once as sprites: a tapered body, a forked wagging tail, fins, gill and eye,
  // dark along the back and silver on the belly. Ten frames make one swim stroke.
  const fishCache = {};
  function fishFrames(rgb) {
    const key = rgb.join(",");
    if (fishCache[key]) return fishCache[key];
    const W = 128, H = 60, mid = H / 2;
    const mix = function (to, t) { return "rgb(" + rgb.map(function (v, i) { return Math.round(lerp(v, to[i], t)); }).join(",") + ")"; };
    const back = mix([6, 34, 70], 0.55), flank = mix([255, 255, 255], 0.12), belly = mix([255, 255, 255], 0.78);
    const frames = [];
    for (let n = 0; n < 10; n++) {
      const c = document.createElement("canvas");
      c.width = W;
      c.height = H;
      const g = c.getContext("2d");
      const ph = (n / 10) * TAU;
      const X = function (u) { return 122 - u * 94; };
      const bend = function (u) { return Math.sin(ph - u * 3.1) * 6.5 * u * u; };
      const half = function (u) { return 0.6 + 2.8 * u + 13.2 * Math.pow(Math.sin(Math.PI * Math.pow(u, 0.66)), 0.9); };
      const ty = mid + bend(1), sway = Math.sin(ph - 4.2) * 5;
      // tail
      g.fillStyle = mix([6, 34, 70], 0.3);
      g.beginPath();
      g.moveTo(X(0.96), ty - 3);
      g.quadraticCurveTo(X(1) - 10, ty - 7 + sway * 0.6, X(1) - 24, ty - 17 + sway);
      g.quadraticCurveTo(X(1) - 14, ty + sway * 0.6, X(1) - 24, ty + 17 + sway);
      g.quadraticCurveTo(X(1) - 10, ty + 7 + sway * 0.6, X(0.96), ty + 3);
      g.fill();
      // dorsal and lower fins
      g.beginPath();
      g.moveTo(X(0.3), mid + bend(0.3) - half(0.3) + 2);
      g.quadraticCurveTo(X(0.46), mid - 27, X(0.68), mid + bend(0.68) - half(0.68) - 2);
      g.lineTo(X(0.55), mid + bend(0.55) - half(0.55) + 3);
      g.fill();
      g.beginPath();
      g.moveTo(X(0.55), mid + bend(0.55) + half(0.55) - 3);
      g.quadraticCurveTo(X(0.66), mid + 24, X(0.76), mid + bend(0.76) + half(0.76) + 2);
      g.lineTo(X(0.7), mid + bend(0.7) + half(0.7) - 3);
      g.fill();
      // body
      const grad = g.createLinearGradient(0, mid - 15, 0, mid + 15);
      grad.addColorStop(0, back);
      grad.addColorStop(0.42, flank);
      grad.addColorStop(0.58, belly);
      grad.addColorStop(1, mix([255, 255, 255], 0.35));
      g.fillStyle = grad;
      g.beginPath();
      for (let i = 0; i <= 24; i++) {
        const u = i / 24, x = X(u), y = mid + bend(u) - half(u);
        if (i) g.lineTo(x, y); else g.moveTo(x, y);
      }
      for (let i = 24; i >= 0; i--) {
        const u = i / 24;
        g.lineTo(X(u), mid + bend(u) + half(u) * 0.88);
      }
      g.closePath();
      g.fill();
      // bright lateral line
      g.strokeStyle = "rgba(255,255,255,0.6)";
      g.lineWidth = 1.6;
      g.beginPath();
      for (let i = 5; i <= 22; i++) {
        const u = i / 24, y = mid + bend(u) - half(u) * 0.12;
        if (i > 5) g.lineTo(X(u), y); else g.moveTo(X(u), y);
      }
      g.stroke();
      // gill and pectoral fin
      g.strokeStyle = "rgba(4,22,48,0.45)";
      g.lineWidth = 1.5;
      g.beginPath();
      g.arc(X(0.05), mid + bend(0.2), X(0.05) - X(0.23), Math.PI - 0.55, Math.PI + 0.55);
      g.stroke();
      g.fillStyle = "rgba(4,30,62,0.45)";
      g.beginPath();
      g.moveTo(X(0.25), mid + bend(0.25) + 3);
      g.quadraticCurveTo(X(0.42), mid + 8, X(0.45), mid + bend(0.45) + 12);
      g.quadraticCurveTo(X(0.34), mid + 11, X(0.25), mid + bend(0.25) + 3);
      g.fill();
      // eye
      g.fillStyle = "#f4fbff";
      g.beginPath();
      g.arc(X(0.105), mid + bend(0.1) - 2.4, 3.9, 0, TAU);
      g.fill();
      g.fillStyle = "#04121f";
      g.beginPath();
      g.arc(X(0.098), mid + bend(0.1) - 2.4, 2.3, 0, TAU);
      g.fill();
      frames.push(c);
    }
    fishCache[key] = frames;
    return frames;
  }

  function makeSchool(canvas, anchor, opts) {
    const ctx = canvas && canvas.getContext("2d");
    if (!ctx) return null;
    const s = { w: 0, h: 0, dpr: 1, cx: 0, cy: 0, rx: 0, ry: 0, fish: [], on: false, rgb: [165, 215, 255], t: 0, last: 0 };
    let seed = opts.seed;
    const rnd = function () { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

    s.size = function () {
      s.dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      s.w = canvas.clientWidth;
      s.h = canvas.clientHeight;
      canvas.width = Math.round(s.w * s.dpr);
      canvas.height = Math.round(s.h * s.dpr);
      const small = s.w < 700;
      const box = canvas.getBoundingClientRect(), a = anchor.getBoundingClientRect();
      s.cx = s.w / 2;
      s.cy = a.top - box.top + a.height / 2;
      s.rx = s.w * (small ? 0.52 : 0.43);
      s.ry = Math.max(120, Math.min(s.cy - (small ? 80 : 114), s.h * (small ? 0.34 : 0.36)));
      const n = small ? Math.round(opts.count * 0.4) : opts.count;
      if (s.fish.length !== n) {
        s.fish = [];
        for (let i = 0; i < n; i++) {
          s.fish.push({ h: null, a: rnd() * TAU, sp: 0.055 + rnd() * 0.06, j: (rnd() + rnd() + rnd() - 1.5) / 1.5, k: rnd(), z: rnd(), x: rnd() * s.w, y: rnd() * s.h, vx: 0, vy: 0 });
        }
      }
      s.fish.sort(function (p, q) { return p.z - q.z; });
      if (reduceMq.matches) s.draw(0, true);
    };

    s.scatter = function () {
      s.fish.forEach(function (f) {
        f.x = s.cx + (rnd() - 0.5) * s.w * 1.4;
        f.y = s.cy + (rnd() - 0.5) * s.h * 1.4;
      });
    };

    // where one fish wants to be for the current shape
    function place(mode, f, t) {
      const th = f.a;
      let R = 1, thick = 0.11, ox = 0, oy = 0, yk = Math.sin(th);
      if (mode === "hive") {
        const seg = TAU / 6;
        const m = ((th % seg) + seg) % seg - seg / 2;
        R = 0.93 / Math.cos(m);
        thick = 0.085;
      } else if (mode === "voicepal") { // a sound wave
        const env = 0.65 + 0.35 * Math.sin(th * 2 + t * 0.9);
        R = 1 + 0.17 * env * Math.sin(th * 10 - t * 2.2);
        thick = 0.03;
      } else if (mode === "herbalens") { // a leaf
        yk = Math.sign(yk) * Math.pow(Math.abs(yk), 1.7) * 1.06;
        R = f.k < 0.35 ? 0.9 : 1;
        thick = 0.055;
      } else if (mode === "vrikshmitra" || mode === "more") { // a sensor network, or many small builds
        const n = mode === "more" ? 45 : 16;
        const step = TAU / n;
        const node = Math.floor(th / step);
        if (f.k < 0.72) {
          const na = node * step, r = 5 + f.z * (mode === "more" ? 10 : 26), q = f.k * 60 + t * (0.6 + f.z);
          return [s.cx + Math.cos(na) * s.rx + Math.cos(q) * r, s.cy + Math.sin(na) * s.ry + Math.sin(q) * r];
        }
        const u = (f.z + t * 0.22) % 1; // signals travelling between neighbours
        const a0 = node * step, a1 = a0 + step;
        return [s.cx + lerp(Math.cos(a0), Math.cos(a1), u) * s.rx, s.cy + lerp(Math.sin(a0), Math.sin(a1), u) * s.ry];
      } else {
        R = 1 + 0.055 * Math.sin(th * 3 + t * 0.45) + 0.035 * Math.sin(th * 5 - t * 0.7);
      }
      R += f.j * thick;
      return [s.cx + Math.cos(th) * s.rx * R + ox, s.cy + yk * s.ry * R + oy];
    }

    s.draw = function (tMs, still) {
      const t = tMs / 1000;
      const dt = still ? 0 : clamp((tMs - s.last) / 1000, 0.001, 0.045);
      s.last = tMs;
      const mode = schoolMode || (t % 15 > 9.5 ? "hive" : "school");
      const want = schoolTints[schoolMode] || [165, 215, 255];
      for (let c = 0; c < 3; c++) s.rgb[c] = still ? want[c] : lerp(s.rgb[c], want[c], 0.05);
      const box = canvas.getBoundingClientRect();
      const px = ptr.x - box.left, py = ptr.y - box.top;
      const frames = fishFrames(schoolTints[schoolMode] || [142, 200, 248]);
      const scale = s.w < 700 ? 0.8 : 1;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (let i = 0; i < s.fish.length; i++) {
        const f = s.fish[i];
        if (!still) f.a = (f.a + f.sp * dt * (mode === "hive" ? 0.5 : 1)) % TAU;
        const to = place(mode, f, t);
        if (still) { f.x = to[0]; f.y = to[1]; f.vx = 0; f.vy = 0; }
        else {
          const k = 9 + f.z * 9;
          f.vx += ((to[0] - f.x) * k - f.vx * 5.2) * dt;
          f.vy += ((to[1] - f.y) * k - f.vy * 5.2) * dt;
          const dx = f.x - px, dy = f.y - py, d2 = dx * dx + dy * dy;
          if (d2 < 19600 && d2 > 1) { const push = (1 - d2 / 19600) * 2900 * dt / Math.sqrt(d2); f.vx += dx * push; f.vy += dy * push; }
          f.x += f.vx * dt;
          f.y += f.vy * dt;
        }
        // turn smoothly toward the direction of travel
        const sp = Math.hypot(f.vx, f.vy);
        const want = sp > 6 ? Math.atan2(f.vy, f.vx) : Math.atan2(Math.cos(f.a) * s.ry, -Math.sin(f.a) * s.rx);
        if (f.h === null || still) f.h = want;
        else f.h += Math.atan2(Math.sin(want - f.h), Math.cos(want - f.h)) * Math.min(1, dt * 7);
        const cos = Math.cos(f.h), sin = Math.sin(f.h);
        const up = cos < 0 ? -1 : 1; // keep the belly underneath
        const len = (17 + f.z * f.z * 25) * scale;
        const tall = len * 60 / 128;
        const fr = Math.floor(t * (8 + f.z * 6) + f.k * 10) % 10;
        ctx.globalAlpha = 0.42 + f.z * 0.58;
        ctx.setTransform(s.dpr * cos, s.dpr * sin, -s.dpr * sin * up, s.dpr * cos * up, s.dpr * f.x, s.dpr * f.y);
        ctx.drawImage(frames[fr], -len / 2, -tall / 2, len, tall);
      }
      ctx.globalAlpha = 1;
    };

    new IntersectionObserver(function (en) { s.on = en[0].isIntersecting; }).observe(canvas);
    return s;
  }

  let schools = [];
  function schoolsInit() {
    const hero = makeSchool($(".school--hero"), $(".sea__copy") || document.body, { count: 620, seed: 11 });
    schools = [hero].filter(Boolean);
    schools.forEach(function (s) { s.size(); });
  }
  function schoolsTick(t) {
    if (reduceMq.matches) return;
    for (let i = 0; i < schools.length; i++) if (schools[i].on) schools[i].draw(t, false);
  }

  function frame(tNow) {
    scrollY = window.scrollY;
    velocity = lerp(velocity, scrollY - lastY, 0.18);
    lastY = scrollY;
    const p = clamp(scrollY / docMax, 0, 1);
    schoolsTick(tNow);
    if (navEl) navEl.classList.toggle("is-scrolled", scrollY > 40);

    if (heroSec && scrollY < heroSec.offsetHeight - vh * 1.95) return; // the hero covers everything below

    // Environment
    const d = smooth((scrollY - vh * 0.12) / (vh * 1.2));
    if (world) {
      world.style.setProperty("--dark", d.toFixed(3));
      world.style.setProperty("--p", p.toFixed(4));
      const zoom = (1 + clamp(scrollY / vh, 0, 1.6) * 0.14) * intro_.zoom;
      world.style.setProperty("--cs", zoom.toFixed(4));
      world.style.setProperty("--cy", (-scrollY * 0.3).toFixed(1) + "px");
    }
    if (depthEl) depthEl.style.setProperty("--p", p.toFixed(4));

    // Depth readout: interpolate between the two marked blocks around the middle of the screen
    if (depthRead && marks.length) {
      const probe = vh / 2;
      const tops = marks.map(function (m) { const r = m.getBoundingClientRect(); return r.top + Math.min(r.height, vh) / 2; });
      let depth = +marks[marks.length - 1].dataset.depth;
      if (probe <= tops[0]) depth = +marks[0].dataset.depth;
      else {
        for (let i = 0; i < marks.length - 1; i++) {
          if (probe >= tops[i] && probe < tops[i + 1]) {
            const t = (probe - tops[i]) / Math.max(1, tops[i + 1] - tops[i]);
            depth = +marks[i].dataset.depth + t * (+marks[i + 1].dataset.depth - +marks[i].dataset.depth);
            break;
          }
        }
      }
      const shown = Math.round(depth);
      if (shown !== lastDepth) { depthRead.textContent = shown; lastDepth = shown; }
    }

    // About statement: words light up as the sentence crosses the screen
    if (statementWords.length) {
      const r = statement.getBoundingClientRect();
      const q = clamp((vh * 0.85 - r.top) / (vh * 0.5), 0, 1) * statementWords.length;
      statementWords.forEach(function (w, i) { w.style.setProperty("--o", (0.16 + 0.84 * clamp(q - i, 0, 1)).toFixed(3)); });
    }

    // Path: the line fills as the stages pass the middle of the screen
    if (track) {
      const r = track.getBoundingClientRect();
      track.style.setProperty("--p", clamp((vh / 2 - r.top) / r.height, 0, 1).toFixed(4));
      trackLine.style.setProperty("--p", clamp((vh / 2 - r.top) / r.height, 0, 1).toFixed(4));
    }

    // Marquee leans into the scroll
    if (bandRow && !reduceMq.matches) {
      bandRow.parentNode.style.transform = "skewY(" + (-2 + clamp(velocity * 0.06, -5, 5)).toFixed(2) + "deg)";
    }

    const dtS = clamp((tNow - lastFrameT) / 1000, 0.001, 0.05);
    lastFrameT = tNow;
    diverUpdate(tNow, p, dtS);
    waterTick();
    snowTick(tNow);
  }

  // ======================================================================
  // SNOW, BUBBLES
  // ======================================================================
  const snowCv = $(".world__snow");
  const sctx = snowCv && snowCv.getContext("2d");
  const bubCv = $(".bubbles");
  const bctx = bubCv && bubCv.getContext("2d");
  let snow = [];
  const bubbles = [];
  const ptr = { x: -999, y: -999 };
  let dpr = 1;
  let lastSnowT = 0;

  function snowInit() {
    if (!sctx) return;
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    snowCv.width = Math.round(vw * dpr);
    snowCv.height = Math.round(vh * dpr);
    if (bubCv) { bubCv.width = Math.round(vw * dpr); bubCv.height = Math.round(vh * dpr); }
    const n = vw < 700 ? 26 : 64;
    snow = [];
    for (let i = 0; i < n; i++) {
      const z = Math.random();
      snow.push({ x: Math.random() * vw, y: Math.random() * vh, z: z, r: 0.5 + z * 1.9, ph: Math.random() * TAU, sp: 0.1 + z * 0.55 });
    }
  }

  function spawnBubble(x, y, size) {
    if (bubbles.length > 70) bubbles.shift();
    bubbles.push({ x: x, y: y, r: size || 2 + Math.random() * 4, vx: (Math.random() - 0.5) * 0.4, vy: -(0.5 + Math.random() * 1.1), life: 1, ph: Math.random() * TAU });
  }

  function snowTick(t) {
    if (!sctx) return;
    const dt = clamp((t - lastSnowT) / 16.7, 0.2, 3) || 1;
    lastSnowT = t;
    sctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    sctx.clearRect(0, 0, vw, vh);
    const still = reduceMq.matches;
    const vel = clamp(velocity, -40, 40);
    for (let i = 0; i < snow.length; i++) {
      const s = snow[i];
      if (!still) {
        s.y += s.sp * 0.7 * dt - vel * 0.09 * s.z; // sinks slowly; scrolling pushes the field past you
        s.x += Math.sin(t / 1800 + s.ph) * 0.18 * dt;
        const dx = s.x - ptr.x, dy = s.y - ptr.y;
        const dd = dx * dx + dy * dy;
        if (dd < 12000) { const f = (1 - dd / 12000) * 1.4; s.x += dx * 0.02 * f * dt; s.y += dy * 0.02 * f * dt; }
        if (s.y > vh + 6) s.y = -6;
        if (s.y < -6) s.y = vh + 6;
        if (s.x > vw + 6) s.x = -6;
        if (s.x < -6) s.x = vw + 6;
      }
      sctx.globalAlpha = 0.12 + s.z * 0.45;
      sctx.fillStyle = "#cfeeff";
      sctx.beginPath();
      sctx.arc(s.x, s.y, s.r, 0, TAU);
      sctx.fill();
    }
    // bubbles rise from the seabed; scrolling stirs up more
    if (!still && Math.random() < 0.012 + Math.min(Math.abs(velocity) * 0.01, 0.2)) {
      spawnBubble(Math.random() * vw, vh + 12, 2 + Math.random() * 5);
    }
    if (!bctx) { bubbles.length = 0; return; }
    bctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    bctx.clearRect(0, 0, vw, vh);
    for (let i = bubbles.length - 1; i >= 0; i--) {
      const b = bubbles[i];
      b.y += b.vy * dt - vel * 0.2;
      b.x += b.vx * dt + Math.sin(t / 400 + b.ph) * 0.3;
      b.life -= 0.004 * dt;
      if (b.life <= 0 || b.y < -20) { bubbles.splice(i, 1); continue; }
      bctx.globalAlpha = clamp(b.life, 0, 1) * 0.7;
      bctx.strokeStyle = "rgba(190,235,255,0.9)";
      bctx.fillStyle = "rgba(190,235,255,0.08)";
      bctx.lineWidth = 1;
      bctx.beginPath();
      bctx.arc(b.x, b.y, b.r, 0, TAU);
      bctx.fill();
      bctx.stroke();
      bctx.fillStyle = "rgba(255,255,255,0.8)";
      bctx.beginPath();
      bctx.arc(b.x - b.r * 0.3, b.y - b.r * 0.3, b.r * 0.22, 0, TAU);
      bctx.fill();
    }
    bctx.globalAlpha = 1;
    sctx.globalAlpha = 1;
  }

  window.addEventListener("pointermove", function (e) { ptr.x = e.clientX; ptr.y = e.clientY; }, { passive: true });
  window.addEventListener("resize", function () { measure(); snowInit(); });

  // ======================================================================
  // THE MASCOT
  // ======================================================================
  const say = mascot && $(".mascot__say", mascot);
  const sayText = say && $("span", say);
  const mBtn = mascot && $(".mascot__btn", mascot);
  const mSvg = mascot && $(".mascot__svg", mascot);
  const mMenu = mascot && $(".mascot__menu", mascot);
  const mEyes = mascot ? $$(".m-eye", mascot) : [];
  const heartsBox = mascot && $(".mascot__hearts", mascot);
  let sayTimer = 0, moodTimer = 0, waveTimer = 0, lastSay = 0, idleTimer = 0, lastSection = "";
  let currentMood = "chill", sectionWear = "", projectWear = null;

  // what it says and wears in each part of the page
  const acts = {
    top: ["Scroll. I will meet you down there.", ""],
    overview: ["Three ways in. Pick one.", ""],
    features: ["Class is in. All of it free.", "cap"],
    path: ["One stage at a time.", "cap"],
    projects: ["Shipping something? I brought my laptop.", "laptop headphones"],
    together: ["Nobody builds alone. I brought a friend.", "friend"],
    testimonials: ["Do not take my word for it.", "shades"],
    events: ["Party! I mean, workshop.", "party"],
    story: ["Curious? That is how everyone here started.", "glasses"],
    leadership: ["Meet the crew.", "glasses"],
    faq: ["Ask away. I know a lot of things.", "question"],
    join: ["Come in! I saved you a seat.", "party"]
  };
  const coralActs = {
    voicepal: ["VoicePal listens. Say something!", "headphones", "#6fd0ff"],
    herbalens: ["HerbaLens: show me a leaf.", "leaf", "#54d68f"],
    vrikshmitra: ["Vrikshmitra sniffs out forest fires.", "antenna", "#68e8cc"],
    more: ["45+ builds. Yours next?", "hardhat", "#ffd166"]
  };
  const quips = ["Octavian. Octo, plus Davian. Get it?", "Hehe, that tickles!", "Eight arms, zero merge conflicts.", "Drag me. I like flying.", "Have you pushed your code today?", "I debug underwater."];

  function setMood(m, ms) {
    if (!mascot) return;
    clearTimeout(moodTimer);
    currentMood = m;
    mascot.setAttribute("data-mood", m);
    if (ms) moodTimer = setTimeout(function () { setMood("chill"); }, ms);
  }
  function dress() { if (mascot) mascot.setAttribute("data-wear", projectWear === null ? sectionWear : projectWear); }
  function wave() {
    if (!mascot) return;
    clearTimeout(waveTimer);
    mascot.classList.add("is-waving");
    waveTimer = setTimeout(function () { mascot.classList.remove("is-waving"); }, 2000);
  }

  function speak(text, ms) {
    if (!say || !text || mascot.classList.contains("is-hidden") || (mMenu && !mMenu.hidden)) return;
    clearTimeout(sayTimer);
    sayText.textContent = text;
    say.classList.add("is-on");
    lastSay = performance.now();
    sayTimer = setTimeout(function () { say.classList.remove("is-on"); }, ms || 3600);
  }

  function mascotSection(id) {
    if (!mascot || id === lastSection) return;
    lastSection = id;
    const act = acts[id];
    if (!act) return;
    sectionWear = act[1];
    dress();
    if (id === "join") setMood("love", 3000);
    else if (currentMood === "chill") setMood("happy", 900);
    if (performance.now() - lastSay < 2500 && id !== "top") return;
    setTimeout(function () { if (lastSection === id && projectWear === null) speak(act[0]); }, 500);
  }

  // called by the reef: dress up for the coral under the pointer
  function mascotProject(id) {
    if (!mascot || !mascotReady) return;
    const act = id && coralActs[id];
    projectWear = act ? act[1] : null;
    mascot.style.setProperty("--glow", act ? act[2] : "rgba(0, 0, 0, 0.45)");
    dress();
    if (act) { setMood("wow", 500); setTimeout(function () { if (projectWear === act[1]) setMood("happy", 2200); }, 520); speak(act[0]); }
  }

  function burstHearts(n) {
    if (!heartsBox) return;
    for (let i = 0; i < n; i++) {
      const h = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      h.setAttribute("class", "heart");
      h.setAttribute("viewBox", "0 0 24 24");
      h.innerHTML = '<use href="#i-heart"/>';
      h.style.setProperty("--hx", (Math.random() - 0.5) * 90 + "px");
      h.style.setProperty("--hr", (Math.random() - 0.5) * 50 + "deg");
      h.style.animationDelay = i * 90 + "ms";
      h.style.width = h.style.height = 1.4 + Math.random() * 1.2 + "rem";
      heartsBox.appendChild(h);
      setTimeout(function () { h.remove(); }, 1900 + i * 90);
    }
  }

  function openMenu(open) {
    if (!mMenu) return;
    mMenu.hidden = !open;
    mBtn.setAttribute("aria-expanded", open ? "true" : "false");
    if (open) say.classList.remove("is-on");
  }

  let mascotReady = false;
  function wake() {
    clearTimeout(idleTimer);
    if (currentMood === "sleepy") { setMood("wow", 900); speak("I was awake. Mostly.", 2600); }
    if (!mascotReady) return; // it only dozes off once it has been on screen and left alone
    idleTimer = setTimeout(function () { setMood("sleepy"); }, 45000);
  }
  function mascotAppeared() { mascotReady = true; wake(); wave(); }

  if (mascot && mBtn) {
    let held = null, dragged = false;

    mBtn.addEventListener("click", function () {
      if (dragged) { dragged = false; return; } // that was a throw, not a press
      const open = mMenu.hidden;
      openMenu(open);
      setMood("happy", 1600);
      burstHearts(4);
      if (!open) speak(quips[Math.floor(Math.random() * quips.length)]);
      if (window.gsap && !reduceMq.matches) gsap.fromTo(mSvg, { scaleY: 0.84, scaleX: 1.1 }, { scaleY: 1, scaleX: 1, duration: 0.9, ease: "elastic.out(1.1, 0.35)", transformOrigin: "50% 100%", overwrite: true });
    });
    $$("a", mMenu).forEach(function (a) { a.addEventListener("click", function () { openMenu(false); setMood("love", 1600); }); });
    document.addEventListener("click", function (e) { if (!mascot.contains(e.target)) openMenu(false); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !mMenu.hidden) { openMenu(false); mBtn.focus(); } });

    // pick it up, carry it, shake it; it swims home when let go
    mBtn.addEventListener("pointerdown", function (e) {
      held = { x: e.clientX, y: e.clientY, last: e.clientX, dir: 0, turns: 0, at: performance.now() };
      dragged = false;
      mascot.classList.remove("is-homing");
    });
    window.addEventListener("pointermove", function (e) {
      if (!held) return;
      const dx = e.clientX - held.x, dy = e.clientY - held.y;
      if (!dragged && Math.hypot(dx, dy) < 8) return;
      if (!dragged) { dragged = true; openMenu(false); mascot.classList.add("is-held"); setMood("wow"); speak("Whee!", 1400); }
      const step = e.clientX - held.last, dir = Math.sign(step);
      if (Math.abs(step) > 12 && dir !== held.dir) {
        const now = performance.now();
        held.turns = now - held.at < 450 ? held.turns + 1 : 1;
        held.at = now;
        held.dir = dir;
      }
      held.last = e.clientX;
      mascot.style.translate = dx + "px " + dy + "px";
      mascot.style.setProperty("--tilt", clamp(step * 0.9, -22, 22) + "deg");
    }, { passive: true });
    function letGo() {
      if (!held) return;
      const dizzy = held.turns >= 5;
      held = null;
      if (!dragged) return;
      mascot.classList.remove("is-held");
      mascot.classList.add("is-homing");
      mascot.style.translate = "0px 0px";
      if (dizzy) { setMood("dizzy", 2600); speak("Whoa. Everything is spinning.", 2600); }
      else { setMood("happy", 1500); speak("Home again.", 1800); }
      setTimeout(function () { dragged = false; }, 60);
    }
    window.addEventListener("pointerup", letGo);
    window.addEventListener("pointercancel", letGo);

    const showBtn = $(".mascot-show");
    $(".mascot__hide", mascot).addEventListener("click", function () {
      openMenu(false);
      mascot.classList.add("is-hidden");
      if (showBtn) showBtn.hidden = false;
    });
    if (showBtn) showBtn.addEventListener("click", function () {
      mascot.classList.remove("is-hidden");
      showBtn.hidden = true;
      setMood("happy", 1600);
      wave();
      speak("Miss me?", 2600);
    });

    // Eyes follow the pointer
    window.addEventListener("pointermove", function (e) {
      const r = mSvg.getBoundingClientRect();
      const dx = e.clientX - (r.left + r.width / 2);
      const dy = e.clientY - (r.top + r.height / 2);
      const d = Math.max(60, Math.hypot(dx, dy));
      mSvg.style.setProperty("--ex", ((dx / d) * 7).toFixed(2));
      mSvg.style.setProperty("--ey", ((dy / d) * 7).toFixed(2));
      wake();
    }, { passive: true });

    // Blink
    (function blink() {
      setTimeout(function () {
        mEyes.forEach(function (e) { e.classList.add("is-blink"); });
        setTimeout(function () { mEyes.forEach(function (e) { e.classList.remove("is-blink"); }); }, 130);
        blink();
      }, 2200 + Math.random() * 3200);
    })();

    // It gets excited about joining
    const joinSel = 'a[href="auth.html"]';
    document.addEventListener("pointerover", function (e) {
      if (e.target.closest && e.target.closest(joinSel) && !mascot.contains(e.target)) setMood("love");
    });
    document.addEventListener("pointerout", function (e) {
      if (e.target.closest && e.target.closest(joinSel) && !mascot.contains(e.target)) setMood("chill");
    });
    // Fast scrolling surprises it
    let wowAt = 0;
    window.addEventListener("scroll", function () {
      wake();
      if (Math.abs(velocity) > 38 && performance.now() - wowAt > 4000 && currentMood === "chill") {
        wowAt = performance.now();
        setMood("wow", 1100);
      }
    }, { passive: true });
    ["pointerdown", "keydown", "touchstart", "wheel"].forEach(function (ev) { window.addEventListener(ev, wake, { passive: true }); });
    wake();
  }

  // ======================================================================
  // CURSOR, MAGNETIC BUTTONS
  // ======================================================================

  // ======================================================================
  // ANIMATION: opening, hero, scroll story
  // ======================================================================
  function start() {
    // Always arrive at the surface (unless the link names a section)
    if (!location.hash && "scrollRestoration" in history) { history.scrollRestoration = "manual"; window.scrollTo(0, 0); }
    measure();
    snowInit();
    reefBuild();
    schoolsInit();
    window.addEventListener("resize", function () { schools.forEach(function (s) { s.size(); }); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { schools.forEach(function (s) { s.size(); }); });
    if (window.gsap && window.ScrollTrigger && !reduceMq.matches) {
      gsap.registerPlugin(ScrollTrigger);
      gsap.ticker.add(function (time) { frame(time * 1000); }); // GSAP time is in seconds; the frame code uses ms
      gsap.ticker.lagSmoothing(0);
      story();
    } else {
      // No GSAP or reduced motion: a lighter loop, no opening
      if (intro) intro.classList.add("is-gone");
      mascotAppeared();
      dv.released = true; dv.instant = true;
      window.addEventListener("scroll", function () { requestAnimationFrame(function () { frame(performance.now()); }); }, { passive: true });
      frame(performance.now());
    }
  }

  function story() {
    gsap.set(".dh__ink", { opacity: 0, scale: 1.06, transformOrigin: "50% 50%" });
    gsap.set(".sea__pre, .sea__lede, .sea__actions, .dh__scroll", { opacity: 0, y: 24 });
    gsap.set(".octo", { opacity: 0 });
    gsap.set(".nav > *", { opacity: 0, y: -24 });
    if (mascot) gsap.set(mascot, { yPercent: 140, opacity: 0 });
    intro_.zoom = 1.24;

    // Opening: count down the metres while the page settles, then lift the curtain
    const counter = { v: 0 };
    const countEl = $("[data-intro-count]");
    const loadedAll = new Promise(function (res) { if (document.readyState === "complete") res(); else window.addEventListener("load", res); });
    const loaded = Promise.race([loadedAll, new Promise(function (res) { setTimeout(res, 3200); })]); // never keep readers waiting on a slow asset
    const minTime = new Promise(function (res) { gsap.to(counter, { v: 100, duration: 1.7, ease: "power2.inOut", onUpdate: function () { if (countEl) countEl.textContent = Math.round(counter.v); }, onComplete: res }); });
    let openingResolve;
    const openingDone = new Promise(function (res) { openingResolve = res; });
    if (mascot) setTimeout(function () {
      if (mascotReady) return;
      gsap.set(mascot, { clearProps: "transform,opacity" });
      mascotAppeared();
    }, 12000);
    Promise.all([loaded, minTime, document.fonts ? Promise.race([document.fonts.ready, new Promise(function (res) { setTimeout(res, 3200); })]) : Promise.resolve()]).then(function () {
      const tl = gsap.timeline({ defaults: { ease: "power4.out" }, onComplete: function () { openingResolve(); ScrollTrigger.refresh(); } });
      tl.to(intro, { yPercent: -100, duration: 1.05, ease: "power4.inOut", onComplete: function () { intro.classList.add("is-gone"); } })
        .to(intro_, { zoom: 1, duration: 2.6, ease: "power3.out" }, 0.1)
        .call(function () { schools.forEach(function (s) { s.scatter(); }); }, null, 0.15)
        .to(".dh__ink", { opacity: 1, scale: 1, duration: 1.8, ease: "power3.out" }, 0.55)
        .to(".sea__pre", { opacity: 1, y: 0, duration: 1.1 }, 1.3)
        .to(".octo", { opacity: 1, duration: 1.6, ease: "power2.out" }, 0.9)
        .to(".nav > *", { opacity: 1, y: 0, duration: 0.9, stagger: 0.08 }, 1.2)
        .to(".sea__lede, .sea__actions, .dh__scroll", { opacity: 1, y: 0, duration: 1, stagger: 0.12 }, 1.55)
        .call(function () { dv.released = true; }, null, 0.45);
      if (mascot) tl.to(mascot, { yPercent: 0, opacity: 1, duration: 1.1, ease: "elastic.out(1, 0.55)", onComplete: mascotAppeared }, 1.85);
    });

    // Smooth scrolling
    let lenis = null;
    if (window.Lenis) {
      lenis = new Lenis({ anchors: true, lerp: 0.09 });
      lenis.on("scroll", ScrollTrigger.update);
      gsap.ticker.add(function (time) { lenis.raf(time * 1000); });
      window.dhiveLenis = lenis;
    }

    const mm = gsap.matchMedia();
    mm.add({ wide: "(min-width: 1025px)" }, function (ctx) {
      const wide = ctx.conditions.wide;

      // Hero: the headline lifts and fades as you descend into the cave; jellyfish drifts gently
      openingDone.then(function () {
      });

      // Headings: words rise out of a mask
      $$(".h2, .join__title, .together__title span, .together__title em, .events .h2").forEach(function (h) {
        const words = splitWordsDeep(h);
        gsap.from(words, { yPercent: 115, duration: 1, ease: "power4.out", stagger: 0.055, scrollTrigger: { trigger: h, start: "top 86%", once: true } });
      });

      // About
      gsap.from(".stat", { opacity: 0, y: 60, scale: 0.94, duration: 1, ease: "power3.out", stagger: 0.1, scrollTrigger: { trigger: ".stats", start: "top 72%", once: true } });

      // Lead-in lines and lists
      gsap.from(".kit .lede", { opacity: 0, y: 30, duration: 1, ease: "power3.out", stagger: 0.1, scrollTrigger: { trigger: ".kit .head", start: "top 85%", once: true } });
      gsap.from(".panel", { y: 70, opacity: 0, duration: 1.1, ease: "power3.out", stagger: 0.12, scrollTrigger: { trigger: ".bento", start: "top 82%", once: true } });

      // Projects: each card settles back into the stack as the next arrives
      if (wide) {
        const cards = $$(".card");
        cards.forEach(function (card, i) {
          const next = cards[i + 1];
          if (!next) return;
          gsap.to(card, { scale: 0.93 + i * 0.015, "--dim": 0.5, ease: "none", force3D: true, scrollTrigger: { trigger: next, start: "top bottom", end: "top 25%", scrub: 0.3 } });
        });
      }

      // Crew and forum
      $$(".team, .patrons").forEach(function (row) {
        gsap.from(row.children, { y: 48, opacity: 0, duration: 0.9, ease: "power3.out", stagger: 0.1, scrollTrigger: { trigger: row, start: "top 86%", once: true } });
      });

      // Image sections: parallax and a slow push-in
      [[".together__note", ".together"], [".events .lede, .events .glass-btn", ".events"], [".join__lede, .join__actions > *", ".join"]].forEach(function (pair) {
        gsap.from(pair[0], { y: 40, opacity: 0, duration: 1, ease: "power3.out", stagger: 0.12, scrollTrigger: { trigger: pair[1], start: "top 70%", once: true } });
      });

      // FAQ list
      gsap.from(".qa", { y: 40, opacity: 0, duration: 0.9, ease: "power3.out", stagger: 0.08, scrollTrigger: { trigger: ".faq__list", start: "top 86%", once: true } });

      // Footer wordmark rises out of the dark
      gsap.from(".footer__word", { yPercent: 35, opacity: 0, ease: "none", scrollTrigger: { trigger: ".footer__word", start: "top bottom", end: "bottom bottom", scrub: true } });

      // Magnetic buttons
      if (finePointer.matches) {
        $$(".glass-btn").forEach(function (b) {
          b.classList.add("magnetic");
          b.addEventListener("pointermove", function (e) {
            const r = b.getBoundingClientRect();
            gsap.to(b, { x: (e.clientX - (r.left + r.width / 2)) * 0.22, y: (e.clientY - (r.top + r.height / 2)) * 0.3, duration: 0.4, ease: "power3.out" });
          });
          b.addEventListener("pointerleave", function () { gsap.to(b, { x: 0, y: 0, duration: 0.8, ease: "elastic.out(1, 0.4)" }); });
        });
      }
    });

    // Layout settles after fonts and images; a #link on arrival is re-applied until the user takes over
    let userMoved = false;
    ["wheel", "touchstart", "keydown", "pointerdown"].forEach(function (ev) {
      window.addEventListener(ev, function () { userMoved = true; }, { once: true, passive: true });
    });
    const born = performance.now();
    const toHash = function () {
      if (userMoved || performance.now() - born > 6000) return;
      const target = location.hash.length > 1 && document.getElementById(location.hash.slice(1));
      if (!target) return;
      target.scrollIntoView({ behavior: "instant" });
      if (lenis) lenis.scrollTo(target, { immediate: true, force: true });
    };
    ScrollTrigger.addEventListener("refresh", function () { measure(); requestAnimationFrame(toHash); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { ScrollTrigger.refresh(); });
    window.addEventListener("load", function () { ScrollTrigger.refresh(); });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
