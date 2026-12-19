// The dive: one tall ocean made of photographs, brought to life in WebGL.
// Surface and reef, then a whale, glowing jellyfish, and a wreck on the seabed. A turtle and real fish swim in it.
(function () {
  "use strict";
  const world = document.querySelector(".world");
  const hero = document.querySelector(".hero");
  if (!world || !hero) return;

  const canvas = document.createElement("canvas");
  canvas.className = "dive";
  world.insertBefore(canvas, world.querySelector(".world__snow"));
  const gl = canvas.getContext("webgl", { alpha: false, antialias: true, powerPreference: "high-performance" });
  const still = window.matchMedia("(prefers-reduced-motion: reduce)");

  let vw = 0, vh = 0, dpr = 1, heroH = 0, tileW = 0, tileH = 0, tileX = 0, k = 0.35, docMax = 1;
  const tileY = [0, 0, 0, 0];
  const ASPECT = 1152 / 2048;

  // ---------------------------------------------------------------- layout
  const topOf = function (sel, fallback) {
    const el = document.querySelector(sel);
    return el ? el.getBoundingClientRect().top + window.scrollY : fallback;
  };
  // how far down the long picture we are: 1:1 while the hero is on screen, slower below it
  const offsetAt = function (s) { return s <= heroH ? s : heroH + (s - heroH) * k; };

  function layout() {
    vw = window.innerWidth;
    vh = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, vw < 900 ? 1.25 : 1.5);
    canvas.width = Math.round(vw * dpr);
    canvas.height = Math.round(vh * dpr);
    heroH = hero.offsetHeight;
    docMax = Math.max(heroH + 1, document.documentElement.scrollHeight - vh);
    tileW = Math.max(vw, vh / ASPECT);
    tileH = tileW * ASPECT;
    const focus = vw < 900 ? 0.6 : 0.5;
    tileX = Math.min(0, Math.max(vw - tileW, vw / 2 - focus * tileW));
    tileY[0] = heroH - tileH;
    tileY[1] = offsetAt(topOf("#learn", heroH * 2)) - tileH * 0.12;
    tileY[2] = offsetAt(topOf("#community", docMax * 0.6)) - tileH * 0.05;
    tileY[3] = offsetAt(docMax) + vh - tileH;
    tileY[1] = Math.max(tileY[1], heroH - tileH * 0.1);
    tileY[2] = Math.max(tileY[2], tileY[1] + tileH * 0.7);
    tileY[3] = Math.max(tileY[3], tileY[2] + tileH * 0.6);
    placeSchools();
  }

  if (!gl) {
    document.documentElement.classList.add("no-gl");
    canvas.remove();
    window.addEventListener("resize", layout);
    layout();
    return;
  }

  // ---------------------------------------------------------------- shaders
  const HEAD = "#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\n";
  const BG_VS = "attribute vec2 aPos; void main(){ gl_Position = vec4(aPos, 0.0, 1.0); }";
  const BG_FS = HEAD + [
    "uniform sampler2D u0, u1, u2, u3;",
    "uniform vec2 uRes; uniform vec4 uY; uniform float uT, uOff, uTileX, uTileW, uTileH, uHero, uDpr;",
    "float caustic(vec2 p){",
    "  float a = sin(p.x*1.7 + sin(p.y*1.3 + uT*0.7)) + sin(p.y*1.9 + sin(p.x*1.1 - uT*0.9)) + sin((p.x+p.y)*1.2 + uT*0.5);",
    "  return pow(max(0.0, 1.0 - abs(a)*0.55), 4.0);",
    "}",
    "float inside(float l){ return step(0.0, l) * step(l, 1.0); }",
    "void main(){",
    "  vec2 p = vec2(gl_FragCoord.x/uDpr, uRes.y - gl_FragCoord.y/uDpr);",
    "  float yl = p.y + uOff;",
    "  vec2 wob = vec2(sin(yl*0.017 + uT*0.9) + sin(yl*0.043 - uT*0.7 + p.x*0.009), sin(p.x*0.014 + uT*0.8 + yl*0.006)) * 1.3;",
    "  vec3 water = mix(vec3(0.020,0.170,0.290), vec3(0.012,0.064,0.125), smoothstep(uHero*0.8, uY.z, yl));",
    "  water = mix(water, vec3(0.004,0.012,0.024), smoothstep(uY.z, uY.w, yl));",
    "  vec3 col = water;",
    "  float x = (p.x + wob.x - uTileX) / uTileW;",
    "  float l;",
    // 1: whale
    "  l = (yl + wob.y - uY.y) / uTileH;",
    "  if (inside(l) > 0.5) {",
    "    vec2 uv = vec2(x, l);",
    "    float f = smoothstep(0.30, 0.10, length((uv - vec2(0.72, 0.46)) * vec2(1.0, 1.1)));",
    "    uv -= f * vec2(0.016*sin(uT*0.23), 0.012*sin(uT*0.39));",
    "    uv.y -= f * smoothstep(0.80, 0.94, uv.x) * 0.016 * sin(uT*1.05);",
    "    vec3 c = texture2D(u1, uv).rgb;",
    "    float a = (uv.x - 0.4) / (uv.y + 0.4);",
    "    c += vec3(0.3,0.6,0.9) * pow(0.5 + 0.5*sin(a*30.0 + uT*0.4), 6.0) * 0.09 * smoothstep(0.7, 0.0, uv.y);",
    "    col = mix(col, c, smoothstep(0.0, 0.3, l) * smoothstep(1.0, 0.7, l));",
    "  }",
    // 2: jellyfish and anglerfish
    "  l = (yl + wob.y - uY.z) / uTileH;",
    "  if (inside(l) > 0.5) {",
    "    vec2 uv = vec2(x, l);",
    "    vec2 asp = vec2(1.0, 0.5625);",
    "    float glow = 0.0;",
    "    vec2 c1 = vec2(0.855, 0.245), c2 = vec2(0.685, 0.375), c3 = vec2(0.820, 0.555);",
    "    float f1 = smoothstep(0.085, 0.02, length((uv-c1)*asp)), f2 = smoothstep(0.085, 0.02, length((uv-c2)*asp)), f3 = smoothstep(0.10, 0.025, length((uv-c3)*asp));",
    "    float p1 = sin(uT*1.7), p2 = sin(uT*1.45 + 2.1), p3 = sin(uT*1.25 + 4.0);",
    "    uv += (uv-c1)*f1*0.14*p1 + (uv-c2)*f2*0.14*p2 + (uv-c3)*f3*0.13*p3;",
    "    uv.y += f1*0.016*sin(uT*0.62) + f2*0.018*sin(uT*0.55 + 1.7) + f3*0.014*sin(uT*0.5 + 3.4);",
    "    glow = f1*(0.3+0.3*p1) + f2*(0.3+0.3*p2) + f3*(0.3+0.3*p3);",
    "    vec3 c = texture2D(u2, uv).rgb;",
    "    c += c * glow;",
    "    c += vec3(0.6,0.9,1.0) * smoothstep(0.035, 0.0, length((uv - vec2(0.646, 0.662))*asp)) * (0.3 + 0.3*sin(uT*3.1)*sin(uT*1.3));",
    "    col = mix(col, c, smoothstep(0.0, 0.3, l) * smoothstep(1.0, 0.7, l));",
    "  }",
    // 3: the wreck
    "  l = (yl + wob.y*0.5 - uY.w) / uTileH;",
    "  if (inside(l) > 0.5) {",
    "    vec2 uv = vec2(x, l);",
    "    vec3 c = min(texture2D(u3, uv).rgb * 1.45, vec3(1.0));",
    "    float floorM = smoothstep(0.55, 0.8, uv.y);",
    "    c += caustic(p*0.012 + vec2(uT*0.1, 0.0)) * floorM * vec3(0.12,0.26,0.3) * (0.1 + c.g);",
    "    col = mix(col, c, smoothstep(0.0, 0.34, l));",
    "  }",
    // keep text readable: calmer and darker below the hero, and behind the headline
    "  float below = smoothstep(uHero*0.55, uHero*1.2, yl) * (1.0 - smoothstep(uY.w + uTileH*0.25, uY.w + uTileH*0.75, yl));",
    "  col *= 1.0 - 0.34*below;",
    "  col *= 1.0 - 0.46*smoothstep(150.0, 0.0, p.y);",
    "  gl_FragColor = vec4(col, 1.0);",
    "}"
  ].join("\n");

  const M_VS = "attribute vec2 aPos; attribute vec2 aUv; uniform vec2 uRes; uniform float uOff; varying vec2 vUv; varying float vY;" +
    "void main(){ vUv = aUv; vY = aPos.y; vec2 s = vec2(aPos.x, aPos.y - uOff); gl_Position = vec4(s.x/uRes.x*2.0-1.0, 1.0-s.y/uRes.y*2.0, 0.0, 1.0); }";
  const M_FS = HEAD + "uniform sampler2D uTex; uniform float uFog, uHero; varying vec2 vUv; varying float vY;" +
    "void main(){ vec4 c = texture2D(uTex, vUv); if (c.a < 0.02) discard;" +
    " float below = smoothstep(uHero*0.55, uHero*1.2, vY);" +
    " vec3 water = mix(vec3(0.03,0.30,0.45), vec3(0.015,0.075,0.14), below);" +
    " gl_FragColor = vec4(mix(c.rgb*(1.0-0.3*below), water, uFog), c.a); }";

  function program(vs, fs) {
    const pr = gl.createProgram();
    [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].forEach(function (s) {
      const sh = gl.createShader(s[0]);
      gl.shaderSource(sh, s[1]);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) console.error("dive shader:", gl.getShaderInfoLog(sh));
      gl.attachShader(pr, sh);
    });
    gl.linkProgram(pr);
    return pr;
  }
  const bg = program(BG_VS, BG_FS);
  const mesh = program(M_VS, M_FS);
  const loc = function (pr, names) { const o = {}; names.forEach(function (n) { o[n] = gl.getUniformLocation(pr, n); }); return o; };
  const bgU = loc(bg, ["u0", "u1", "u2", "u3", "uRes", "uY", "uT", "uOff", "uTileX", "uTileW", "uTileH", "uHero", "uDpr"]);
  const mU = loc(mesh, ["uRes", "uOff", "uTex", "uFog", "uHero"]);
  const bgPos = gl.getAttribLocation(bg, "aPos");
  const mPos = gl.getAttribLocation(mesh, "aPos"), mUv = gl.getAttribLocation(mesh, "aUv");

  const quad = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

  function texture(src, pot) {
    const t = { tex: gl.createTexture(), ready: false };
    gl.bindTexture(gl.TEXTURE_2D, t.tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([4, 24, 44, pot ? 0 : 255]));
    if (!src) return t;
    const img = new Image();
    img.onload = function () {
      let source = img;
      if (pot) { // power-of-two copy so small fish can use mipmaps
        source = document.createElement("canvas");
        source.width = pot[0];
        source.height = pot[1];
        source.getContext("2d").drawImage(img, 0, 0, pot[0], pot[1]);
      }
      gl.bindTexture(gl.TEXTURE_2D, t.tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, pot ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
      if (pot) gl.generateMipmap(gl.TEXTURE_2D);
      t.ready = true;
      dirty = true;
    };
    img.src = src;
    return t;
  }
  let dirty = true;
  const scenes = [1, 2, 3, 4].map(function (n) { return texture(n === 1 ? "" : "images/dhive/dive-" + n + ".webp"); });
    const fishTex = texture("images/dhive/swim-fish.webp", [256, 128]);

  // ---------------------------------------------------------------- meshes
  function grid(nx, ny) {
    const uv = new Float32Array((nx + 1) * (ny + 1) * 2), idx = new Uint16Array(nx * ny * 6);
    let n = 0, m = 0;
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { uv[n++] = i / nx; uv[n++] = j / ny; }
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1;
      idx.set([a, b, c, b, d, c], m);
      m += 6;
    }
    const g = { uv: uv, pos: new Float32Array(uv.length), count: idx.length, uvBuf: gl.createBuffer(), posBuf: gl.createBuffer(), idxBuf: gl.createBuffer() };
    gl.bindBuffer(gl.ARRAY_BUFFER, g.uvBuf);
    gl.bufferData(gl.ARRAY_BUFFER, uv, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, g.idxBuf);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
    return g;
  }
  function drawMesh(g, fog) {
    gl.bindBuffer(gl.ARRAY_BUFFER, g.posBuf);
    gl.bufferData(gl.ARRAY_BUFFER, g.pos, gl.DYNAMIC_DRAW);
    gl.vertexAttribPointer(mPos, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, g.uvBuf);
    gl.vertexAttribPointer(mUv, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, g.idxBuf);
    gl.uniform1f(mU.uFog, fog);
    gl.drawElements(gl.TRIANGLES, g.count, gl.UNSIGNED_SHORT, 0);
  }

  // ---------------------------------------------------------------- fish
  const fishMesh = grid(10, 1);
  const rnd = (function () { let s = 7; return function () { s = (s * 16807) % 2147483647; return s / 2147483647; }; })();
  const schools = [];
  function school(n, where) {
    const list = [];
    for (let i = 0; i < n; i++) {
      list.push({ a: rnd() * Math.PI * 2, r: 0.35 + rnd() * 0.65, z: Math.pow(rnd(), 1.4), sp: 0.16 + rnd() * 0.12, ph: rnd() * 6.28, x: 0, y: 0, vx: -1, vy: 0, h: Math.PI, set: false });
    }
    list.sort(function (p, q) { return p.z - q.z; });
    schools.push({ fish: list, where: where, cx: 0, cy: 0, rx: 0, ry: 0, on: true });
  }
  const small = window.innerWidth < 900;
  school(small ? 22 : 50, "together");
  school(small ? 14 : 30, "projects");

  function placeSchools() {
    schools.forEach(function (s) {
      if (s.where === "hero") { s.cx = vw * (vw < 900 ? 0.62 : 0.76); s.cy = heroH * (vw < 900 ? 0.70 : 0.40); s.rx = Math.max(120, vw * 0.17); s.ry = heroH * 0.15; }
      else {
        const top = topOf("#" + s.where, -9999);
        s.cy = offsetAt(top) + vh * 0.45;
        s.cx = vw * (s.where === "together" ? 0.5 : 0.8);
        s.rx = vw * (s.where === "together" ? 0.36 : 0.2);
        s.ry = vh * (s.where === "together" ? 0.27 : 0.14);
      }
    });
  }

  const pointer = { x: -999, y: -999 };
  window.addEventListener("pointermove", function (e) { pointer.x = e.clientX; pointer.y = e.clientY; }, { passive: true });

  function swim(s, t, dt, off) {
    let cx = s.cx + Math.sin(t * 0.11) * s.rx * 0.18, cy = s.cy + Math.sin(t * 0.17) * s.ry * 0.3, rx = s.rx, ry = s.ry;
    const scale = vw < 900 ? 0.72 : 1;
    const px = pointer.x, py = pointer.y + off;
    for (let i = 0; i < s.fish.length; i++) {
      const f = s.fish[i];
      f.a += f.sp * dt;
      const tx = cx + Math.cos(f.a) * rx * f.r + Math.sin(t * 0.7 + f.ph) * 14;
      const ty = cy + Math.sin(f.a) * ry * f.r + Math.sin(t * 0.9 + f.ph * 2) * 10;
      if (!f.set) { f.x = tx; f.y = ty; f.set = true; }
      const ax = (tx - f.x) * 1.3 - f.vx * 1.6, ay = (ty - f.y) * 1.3 - f.vy * 1.6;
      f.vx += ax * dt;
      f.vy += ay * dt;
      const dx = f.x - px, dy = f.y - py, d2 = dx * dx + dy * dy;
      if (d2 < 16900 && d2 > 1) { const push = (1 - d2 / 16900) * 900 * dt / Math.sqrt(d2); f.vx += dx * push; f.vy += dy * push; }
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      const want = Math.atan2(f.vy * 0.55, f.vx); // fish rarely swim straight up or down
      f.h += Math.atan2(Math.sin(want - f.h), Math.cos(want - f.h)) * Math.min(1, dt * 3.5);

      const len = (18 + f.z * f.z * 46) * scale, tall = len * 117 / 320;
      const c = Math.cos(f.h), sn = Math.sin(f.h), flip = c < 0 ? -1 : 1;
      const beat = t * (7 + f.sp * 22) + f.ph;
      for (let n = 0; n < fishMesh.uv.length / 2; n++) {
        const u = fishMesh.uv[n * 2], v = fishMesh.uv[n * 2 + 1];
        const along = (0.5 - u) * len; // the photo faces left: its head is at u = 0
        const across = ((v - 0.5) * tall + Math.sin(beat - u * 4.6) * len * 0.075 * u * u) * flip;
        fishMesh.pos[n * 2] = f.x + along * c - across * sn;
        fishMesh.pos[n * 2 + 1] = f.y + along * sn + across * c;
      }
      drawMesh(fishMesh, 0.55 * (1 - f.z));
    }
  }

  // ---------------------------------------------------------------- frame
  let last = 0, lastOff = -1;
  function frame(now) {
    requestAnimationFrame(frame);
    if (document.hidden) return;
    const calm = still.matches;
    if (window.scrollY < heroH - vh * 1.95) return; // the hero fills the screen
    const off = offsetAt(window.scrollY);
    if (calm && !dirty && off === lastOff) return;
    dirty = false;
    lastOff = off;
    const t = calm ? 4 : now / 1000;
    const dt = calm ? 0 : Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;

    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.disable(gl.BLEND);
    gl.useProgram(bg);
    gl.disableVertexAttribArray(mUv);
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.enableVertexAttribArray(bgPos);
    gl.vertexAttribPointer(bgPos, 2, gl.FLOAT, false, 0, 0);
    scenes.forEach(function (s, i) {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, s.tex);
      gl.uniform1i(bgU["u" + i], i);
    });
    gl.uniform2f(bgU.uRes, vw, vh);
    gl.uniform4f(bgU.uY, tileY[0], tileY[1], tileY[2], tileY[3]);
    gl.uniform1f(bgU.uT, t);
    gl.uniform1f(bgU.uOff, off);
    gl.uniform1f(bgU.uTileX, tileX);
    gl.uniform1f(bgU.uTileW, tileW);
    gl.uniform1f(bgU.uTileH, tileH);
    gl.uniform1f(bgU.uHero, heroH);
    gl.uniform1f(bgU.uDpr, dpr);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(mesh);
    gl.enableVertexAttribArray(mPos);
    gl.enableVertexAttribArray(mUv);
    gl.activeTexture(gl.TEXTURE0);
    gl.uniform1i(mU.uTex, 0);
    gl.uniform2f(mU.uRes, vw, vh);
    gl.uniform1f(mU.uOff, off);
    gl.uniform1f(mU.uHero, heroH);

    if (fishTex.ready) {
      gl.bindTexture(gl.TEXTURE_2D, fishTex.tex);
      schools.forEach(function (s) {
        const y = s.cy - off;
        if (y > -s.ry - 200 && y < vh + s.ry + 200) swim(s, t, dt, off);
      });
    }
  }

  canvas.addEventListener("webglcontextlost", function (e) { e.preventDefault(); document.documentElement.classList.add("no-gl"); });
  layout();
  let resizeT = 0;
  const relayout = function () { clearTimeout(resizeT); resizeT = setTimeout(function () { layout(); dirty = true; }, 150); };
  window.addEventListener("resize", relayout);
  window.addEventListener("load", relayout);
  if (window.ResizeObserver) new ResizeObserver(relayout).observe(document.querySelector("main"));
  requestAnimationFrame(frame);
})();
