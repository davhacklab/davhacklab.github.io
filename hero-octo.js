// The explainer: once you dive through the letters, the mascot swims up in real-time 3D and tells you what DHIVE is,
// conducting a school of 250 fish (one per member) into shapes. He leaves in a cloud of ink that clears onto the page.
// hero-dive.js drives it through window.dhiveOcto.set(T), where T is how many screens you have scrolled.
import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.module.min.js";

const sec = document.querySelector(".hero.dh");
const box = sec && sec.querySelector(".octo");
const canvas = box && box.querySelector("canvas");
if (canvas) boot();

function boot() {
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const mix = (a, b, t) => a + (b - a) * t;
  const damp = (a, b, k, dt) => mix(a, b, 1 - Math.exp(-k * dt));
  const rnd = (() => { let s = 11; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();

  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "high-performance" }); }
  catch (e) { return; }
  renderer.autoClear = false;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x05405f, 11, 30);
  const cam = new THREE.PerspectiveCamera(35, 1, 0.1, 80);
  const uT = { value: 0 };

  // ------------------------------------------------------------ light
  // a tiny studio of soft panels, baked into reflections so the skin looks wet
  {
    const room = new THREE.Scene();
    const panel = (c, i, w, h, x, y, z) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide }));
      m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m);
    };
    room.add(new THREE.Mesh(new THREE.SphereGeometry(20, 32, 16), new THREE.ShaderMaterial({
      side: THREE.BackSide,
      vertexShader: "varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }",
      fragmentShader: "varying vec3 p; void main(){ gl_FragColor = vec4(mix(vec3(.004,.02,.05), vec3(.08,.42,.62), smoothstep(-.5,1.,p.y)), 1.); }"
    })));
    panel(0xd8f4ff, 9, 7, 3.5, 0, 11, 3);
    panel(0x9fdcff, 3.5, 2, 7, -9, 4, 6);
    panel(0x4f8dff, 2.5, 2, 7, 10, 1, -2);
    const pm = new THREE.PMREMGenerator(renderer);
    scene.environment = pm.fromScene(room, 0.03).texture;
    scene.environmentIntensity = 0.85;
  }
  const sun = new THREE.DirectionalLight(0xdff6ff, 2.6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = sun.shadow.camera.bottom = -3.4;
  sun.shadow.camera.right = sun.shadow.camera.top = 3.4;
  sun.shadow.radius = 5; sun.shadow.bias = -0.002; sun.shadow.normalBias = 0.03;
  const rimA = new THREE.DirectionalLight(0x37b6ff, 2.2); rimA.position.set(5, 1.5, -5);
  const rimB = new THREE.DirectionalLight(0x7a8cff, 1.2); rimB.position.set(-6, -1, -3);
  scene.add(sun, sun.target, rimA, rimB, new THREE.HemisphereLight(0x9fe2ff, 0x2b6fd6, 1.5));

  // ------------------------------------------------------------ skin
  function skin() {
    const m = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.36, clearcoat: 0.7, clearcoatRoughness: 0.22, sheen: 0.6, sheenRoughness: 0.5, sheenColor: new THREE.Color(0x8fc6ff) });
    m.onBeforeCompile = (s) => {
      s.uniforms.uT = uT;
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vWP;")
        .replace("#include <project_vertex>", "#include <project_vertex>\nvWP = (modelMatrix*vec4(transformed,1.)).xyz;");
      s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>
        varying vec3 vWP; uniform float uT;
        float ca(vec2 p){ float a = sin(p.x*1.7+sin(p.y*1.3+uT*.7))+sin(p.y*1.9+sin(p.x*1.1-uT*.9))+sin((p.x+p.y)*1.2+uT*.5); return pow(max(0.,1.-abs(a)*.55),4.); }`)
        .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        float fr = pow(1. - clamp(dot(normalize(vViewPosition), normal), 0., 1.), 2.6);
        totalEmissiveRadiance += vec3(.16,.52,1.) * fr * .7 + diffuseColor.rgb * .1;                     // light bleeding through the edges
        vec3 wn = inverseTransformDirection(normal, viewMatrix);
        totalEmissiveRadiance += vec3(.35,.62,.75) * ca(vWP.xz*2.1 + vWP.y*1.3) * smoothstep(.1,.9,wn.y) * .55; // caustics from the surface`);
    };
    return m;
  }

  // ------------------------------------------------------------ the octopus
  const octo = new THREE.Group(), tilt = new THREE.Group();
  octo.add(tilt);
  scene.add(octo);

  const HS = 0.8;                                           // head size against the arms
  // head: a soft dome that narrows before the arms
  const shape = (d) => {
    const y = d.y, w = 1 + 0.07 * Math.sin((y + 0.25) * 2.2) - 0.16 * (1 - sm(-0.95, -0.25, y));
    return new THREE.Vector3(d.x * w, y * (y > 0 ? 1.0 : 0.86), d.z * w * 0.94 - 0.1 * sm(0.1, 1, y));
  };
  const cTop = new THREE.Color(0x9ccbff), cMid = new THREE.Color(0x3f8bff), cLow = new THREE.Color(0x3a7bff), cSpot = new THREE.Color(0x2463e8), cPale = new THREE.Color(0xcfe4ff);
  const headGeo = new THREE.SphereGeometry(1, 96, 72);
  {
    const p = headGeo.attributes.position, col = new Float32Array(p.count * 3), c = new THREE.Color(), v = new THREE.Vector3();
    const spots = Array.from({ length: 26 }, () => { const a = rnd() * 6.28, y = 0.25 + rnd() * 0.72, r = Math.sqrt(1 - y * y); return [new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r), 0.03 + rnd() * 0.07]; });
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      c.copy(cMid).lerp(cTop, sm(0.15, 1, v.y) * 0.75).lerp(cLow, (1 - sm(-0.9, 0.1, v.y)) * 0.8);
      let sp = 0;
      spots.forEach((s) => { sp = Math.max(sp, 1 - sm(s[1] * 0.75, s[1] * 1.15, v.distanceTo(s[0]))); });
      c.lerp(cSpot, sp * 0.55);
      c.toArray(col, i * 3);
      const q = shape(v); p.setXYZ(i, q.x, q.y, q.z);
    }
    headGeo.setAttribute("color", new THREE.BufferAttribute(col, 3));
    headGeo.computeVertexNormals();
  }
  const head = new THREE.Mesh(headGeo, skin());
  head.castShadow = head.receiveShadow = true;
  head.scale.setScalar(HS);
  tilt.add(head);

  // face
  const face = new THREE.Group();
  head.add(face);
  const onFace = (x, y) => {                       // point and normal on the front of the head
    const at = (x, y) => { const d = new THREE.Vector3(x, y / (y > 0 ? 1.0 : 0.86), 0); for (let i = 0; i < 6; i++) { d.z = Math.sqrt(Math.max(0, 1 - d.x * d.x - d.y * d.y)); const q = shape(d); d.x += x - q.x; d.y += (y - q.y) * 0.9; } return shape(d); };
    const p = at(x, y), n = at(x + 0.02, y).sub(p).cross(at(x, y + 0.02).sub(p)).normalize();
    return { p, n };
  };
  const stick = (o, x, y, out) => { const f = onFace(x, y); o.position.copy(f.p).addScaledVector(f.n, out || 0); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), f.n); face.add(o); return o; };
  const ink = new THREE.MeshPhysicalMaterial({ color: 0x050b1c, roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.03 });
  const white = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  const dark = new THREE.MeshStandardMaterial({ color: 0x071129, roughness: 0.4 });
  const ball = new THREE.SphereGeometry(1, 32, 24);
  const eyes = [-1, 1].map((s) => {
    const e = stick(new THREE.Group(), s * 0.37, -0.2, 0);
    const open = new THREE.Group(), pupil = new THREE.Mesh(ball, ink), h1 = new THREE.Mesh(ball, white), h2 = new THREE.Mesh(ball, white);
    pupil.scale.set(0.165, 0.215, 0.07);
    h1.scale.set(0.06, 0.066, 0.02); h1.position.set(0.05, 0.085, 0.062);
    h2.scale.set(0.026, 0.028, 0.01); h2.position.set(-0.055, -0.085, 0.06);
    open.add(pupil, h1, h2);
    const arc = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.032, 12, 32, Math.PI), dark);
    arc.position.set(0, -0.05, 0.02); arc.visible = false;
    e.add(open, arc);
    return { open, arc, h1, h2 };
  });
  const smile = stick(new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.02, 10, 28, Math.PI), dark), 0, -0.38, 0.005);
  smile.rotateZ(Math.PI);
  const mouth = stick(new THREE.Group(), 0, -0.43, -0.01);
  const lips = new THREE.Mesh(ball, dark); lips.scale.set(1, 1, 0.3);
  const tongue = new THREE.Mesh(ball, new THREE.MeshStandardMaterial({ color: 0xff6f92, roughness: 0.5 })); tongue.scale.set(0.62, 0.42, 0.24); tongue.position.set(0, -0.48, 0.14);
  mouth.add(lips, tongue);
  {
    const cv = document.createElement("canvas"); cv.width = cv.height = 64;
    const g = cv.getContext("2d"), r = g.createRadialGradient(32, 32, 2, 32, 32, 31);
    r.addColorStop(0, "rgba(255,120,165,.85)"); r.addColorStop(1, "rgba(255,120,165,0)"); g.fillStyle = r; g.fillRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    [-1, 1].forEach((s) => { const m = stick(new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.22), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false })), s * 0.62, -0.42, 0.045); m.renderOrder = 2; });
  }

  // hats, for the jobs he does
  const hats = {};
  {
    const navy = new THREE.MeshStandardMaterial({ color: 0x14244f, roughness: 0.75 }), gold = new THREE.MeshStandardMaterial({ color: 0xffc75a, roughness: 0.3, metalness: 0.7 }), felt = new THREE.MeshStandardMaterial({ color: 0xf6f9ff, roughness: 0.8 });
    const add = (g, geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
    const cap = new THREE.Group();
    add(cap, new THREE.CylinderGeometry(0.4, 0.45, 0.26, 40, 1, true), navy, 0, 0.0, 0).material.side = THREE.DoubleSide;
    add(cap, new THREE.BoxGeometry(1.06, 0.045, 1.06), navy, 0, 0.14, 0).rotation.y = Math.PI / 4;
    add(cap, new THREE.SphereGeometry(0.045, 16, 10), gold, 0, 0.175, 0);
    const cord = new THREE.Group(); cord.position.set(0.5, 0.17, 0.26); cap.add(cord);
    const lead = add(cap, new THREE.CylinderGeometry(0.012, 0.012, 0.565, 6), gold, 0.25, 0.172, 0.13); lead.rotation.set(0, -0.48, Math.PI / 2);
    add(cord, new THREE.CylinderGeometry(0.012, 0.012, 0.3, 6), gold, 0, -0.15, 0); add(cord, new THREE.CylinderGeometry(0.03, 0.05, 0.16, 12), gold, 0, -0.36, 0);
    hats.learn = { g: cap, cord };
    const sea = new THREE.Group();
    add(sea, new THREE.CylinderGeometry(0.43, 0.42, 0.17, 44), navy, 0, 0, 0);
    add(sea, new THREE.TorusGeometry(0.43, 0.014, 8, 44), gold, 0, -0.04, 0).rotation.x = Math.PI / 2;
    const top = add(sea, new THREE.SphereGeometry(0.56, 44, 20), felt, 0, 0.18, -0.02); top.scale.set(1, 0.3, 1);
    const peak = add(sea, new THREE.CylinderGeometry(0.43, 0.56, 0.04, 40, 1, false, -0.95, 1.9), new THREE.MeshPhysicalMaterial({ color: 0x0a1430, roughness: 0.25, clearcoat: 1 }), 0, -0.08, 0.12); peak.rotation.x = 0.22;
    add(sea, new THREE.TorusGeometry(0.05, 0.014, 8, 20), gold, 0, 0.02, 0.44); add(sea, new THREE.CylinderGeometry(0.014, 0.014, 0.13, 8), gold, 0, 0.0, 0.44);
    hats.ship = { g: sea };
    Object.values(hats).forEach((h) => { h.g.position.set(0.06, 0.82, -0.16); h.g.rotation.set(-0.13, 0, -0.1); h.s = 0; h.v = 0; h.g.visible = false; head.add(h.g); });
  }

  // arms: each is a chain whose direction bends along its length, so any mix of two poses is still a tentacle
  const N = 48, R = 12, SUCK = 18, armMat = skin(), LEN = 3.5;
  const P0 = { e: -1.05, b: 1.0, c: 2.0, a: 0, l: 0, n: 1, w: 0.23, k: 1, ls: 0, sp: 0.74 }; // elevation, bend, end curl, azimuth, sideways, length, wave, how freely the tip coils, side wave, speed
  const keys = Object.keys(P0);
  const arms = [];
  const suckers = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 8), new THREE.MeshPhysicalMaterial({ color: 0xa9ccff, roughness: 0.45, clearcoat: 0.3 }), 8 * SUCK * 2);
  suckers.frustumCulled = false; tilt.add(suckers);
  const armIdx = [];
  for (let j = 0; j < N; j++) for (let i = 0; i < R; i++) { const a = j * (R + 1) + i, b = a + 1, c = a + R + 1, d = c + 1; armIdx.push(a, c, b, b, c, d); }
  for (let k = 0; k < 8; k++) {
    const az = (k * 45 + 22.5) * Math.PI / 180, g = new THREE.BufferGeometry(), cnt = (N + 1) * (R + 1), col = new Float32Array(cnt * 3), c = new THREE.Color();
    for (let j = 0; j <= N; j++) for (let i = 0; i <= R; i++) {
      const under = Math.cos(i / R * Math.PI * 2), s = j / N;
      c.copy(cLow).lerp(cMid, sm(0, 0.5, s) * 0.9).lerp(cTop, sm(0.5, 1, s) * 0.35).lerp(cPale, sm(0.35, 0.85, under) * 0.5);
      c.toArray(col, (j * (R + 1) + i) * 3);
    }
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(cnt * 3), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(cnt * 3), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    g.setIndex(armIdx);
    const mesh = new THREE.Mesh(g, armMat);
    mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true;
    tilt.add(mesh);
    arms.push({ az, g, ph: k * 1.7, pose: Object.assign({}, P0), vel: Object.fromEntries(keys.map((q) => [q, 0])), own: { e: (rnd() - 0.5) * 0.1, b: (rnd() - 0.5) * 0.12, c: (rnd() - 0.5) * 0.4 }, stiff: 2.3 + rnd() * 1.1, f1: rnd() * 6.28, f2: rnd() * 6.28, r1: 0.8 + rnd() * 0.45, r2: 0.75 + rnd() * 0.5, goal: P0, tip: new THREE.Vector3() });
  }
  const thick = (s) => mix(0.255, 0.045, Math.pow(s, 0.72)) * (1 - sm(0.94, 1, s) * 0.75);
  const V = () => new THREE.Vector3();
  const p = V(), T3 = V(), O = V(), S = V(), B = V(), nrm = V(), Z = V(), sc = V(), up = new THREE.Vector3(0, 1, 0), zax = new THREE.Vector3(0, 0, 1);
  const q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), M = new THREE.Matrix4();
  const ringC = Array.from({ length: R + 1 }, (_, i) => Math.cos(i / R * Math.PI * 2)), ringS = Array.from({ length: R + 1 }, (_, i) => Math.sin(i / R * Math.PI * 2));
  const drag = { x: 0, y: 0 };                                 // how far the water holds the arms back when he moves
  function bendArms(t, dt, swim) {
    tilt.getWorldQuaternion(q2).invert();
    Z.set(0, 0.1, 1).normalize().applyQuaternion(q2);
    let n = 0;
    arms.forEach((A, k8) => {
      const P = A.pose, G = A.goal, U = A.vel, W = poses.swim[k8], o2 = A.stiff;
      keys.forEach((k) => { const g = mix(G[k] + (A.own[k] || 0), W[k], swim); U[k] += (o2 * o2 * (g - P[k]) - 2 * o2 * U[k]) * dt; P[k] += U[k] * dt; }); // springs: eased in and out
      const pa = A.g.attributes.position.array, na = A.g.attributes.normal.array, L = LEN * P.n / N;
      p.set(Math.cos(A.az) * 0.5 * HS, -0.56 * HS, Math.sin(A.az) * 0.46 * HS);
      A.clock = (A.clock || A.ph) + dt * P.sp;
      const wt = A.clock;
      // each tip winds into a spiral and lets go again in its own time
      const coil = P.c * (1 + P.k * (0.42 * Math.sin(wt * 0.36 * A.r2 + A.f2) + 0.2 * Math.sin(wt * 0.83 * A.r1 + A.f1)));
      let next = 1, w = 0;
      for (let j = 0; j <= N; j++) {
        const s = j / N;
        // two waves of different length run from shoulder to tip and never quite repeat
        const grow = 0.1 + 1.15 * s * (1.25 - 0.45 * s);
        const el = P.e + P.b * s + coil * Math.pow(sm(0.36, 1.06, s), 1.5)
          + P.w * grow * (1.55 * Math.sin(wt - s * 5.4) + 0.8 * Math.sin(wt * 0.57 * A.r1 + A.f1 - s * 9.2)) + drag.y * s * 0.9;
        const az = A.az + P.a * sm(0, 0.45, s) + P.l * s
          + P.w * grow * (1.25 * Math.cos(wt * 0.8 - s * 4.4 + A.f2) + 0.6 * Math.sin(wt * 0.43 + A.f1 - s * 7.5)) + P.ls * Math.sin(t * 2.7 - s * 2.2) * s + drag.x * s * s;
        O.set(Math.cos(az), 0, Math.sin(az));
        T3.copy(O).multiplyScalar(Math.cos(el)).addScaledVector(up, Math.sin(el));
        // suckers face the viewer where they can, the underside where they cannot
        S.copy(Z).addScaledVector(T3, -Z.dot(T3));
        S.addScaledVector(O, 0.4 * Math.sin(el)).addScaledVector(up, -0.4 * Math.cos(el));
        S.addScaledVector(T3, -S.dot(T3)).normalize();
        B.crossVectors(T3, S);
        const r = thick(s);
        for (let i = 0; i <= R; i++) {
          const ca = ringC[i], sa = ringS[i], o = w++ * 3, nx = S.x * ca + B.x * sa, ny = S.y * ca + B.y * sa, nz = S.z * ca + B.z * sa;
          pa[o] = p.x + nx * r; pa[o + 1] = p.y + ny * r; pa[o + 2] = p.z + nz * r;
          na[o] = nx; na[o + 1] = ny; na[o + 2] = nz;
        }
        if (next <= SUCK && s >= 0.2 + (next - 1) / SUCK * 0.76) {
          const z = r * 0.2;
          q.setFromUnitVectors(zax, S);
          for (let d = -1; d < 2; d += 2) {
            nrm.copy(p).addScaledVector(S, r * 0.93).addScaledVector(B, d * r * 0.33);
            M.compose(nrm, q, sc.set(z, z, z * 0.34)); suckers.setMatrixAt(n++, M);
          }
          next++;
        }
        if (j === N) A.tip.copy(p);
        p.addScaledVector(T3, L);
      }
      A.g.attributes.position.needsUpdate = A.g.attributes.normal.needsUpdate = true;
    });
    suckers.count = n;
    suckers.instanceMatrix.needsUpdate = true;
  }

  // ------------------------------------------------------------ poses, one set per thing he says
  // arms by place: 0 right, 1 front right, 2 front left, 3 left, 4 back left, 5 and 6 behind, 7 back right.
  // The front and back ones swing out to the sides, so you see their whole length instead of their ends.
  const low = [
    { e: -0.62, b: 0.35, c: 4.6 }, { e: -0.98, b: 0.46, c: 4.5, a: -0.5 }, { e: -0.94, b: 0.42, c: 4.8, a: 0.5 }, { e: -0.58, b: 0.3, c: 4.4 },
    { e: -0.3, b: 0.2, c: 4.2, a: -0.1 }, { e: -0.7, b: 0.42, c: 3.8, a: -0.55 }, { e: -0.74, b: 0.45, c: 4.0, a: 0.55 }, { e: -0.34, b: 0.25, c: 4.4, a: 0.1 }
  ];
  const wide = { e: 0.0, b: 0.5, c: 4.2, n: 0.95 }, trail = { e: -1.38, b: -0.06, c: 0.5, w: 0.15, k: 0.4, sp: 2.3, n: 1 };
  const set = (o) => Array.from({ length: 8 }, (_, i) => Object.assign({}, P0, o[i] || o.all || low[i]));
  const poses = {
    swim: set({ all: trail }),
    hi: set({ 0: { e: 0.3, b: 1.0, c: 2.6, a: -0.1, n: 0.86, ls: 0.46, w: 0.11, k: 0.5 } }),
    school: set({ 0: wide, 3: wide, 7: Object.assign({}, wide, { e: 0.5, a: -0.3 }), 4: Object.assign({}, wide, { e: 0.5, a: 0.3 }) }),
    learn: set({ 0: { e: 0.16, b: 0.0, c: 3.6, a: -0.35, n: 0.92, w: 0.14 }, 3: { e: 0.16, b: 0.0, c: 3.6, a: 0.35, n: 0.92, w: 0.14 } }),
    ask: set({ 0: { e: -0.15, b: 1.1, c: 3.6, a: -0.25, n: 0.88, w: 0.15 }, 3: { e: -0.15, b: 1.1, c: 3.6, a: 0.25, n: 0.88, w: 0.15 } }),
    ship: set({ 0: { e: 0.7, b: 0.1, c: -3.2, a: -0.3, n: 0.82, w: 0.1 }, 3: { e: 0.2, b: 0.5, c: 3.4, a: 0.3, n: 0.86, w: 0.14 }, 4: { e: 0.6, b: 0.35, c: 3.2, a: 0.2, n: 0.8, w: 0.14 } }),
    reach: set({ 1: { e: -0.1, b: 0.5, c: 1.1, a: -0.5, n: 0.98, w: 0.08, k: 0.3 }, 0: { e: 0.12, b: 0.45, c: 3.8, a: -0.6, n: 0.86 } })
  };

  // ------------------------------------------------------------ the school: 250 members, and one more
  const COUNT = 251, FL = 0.3, coral = COUNT - 1; // the last one is coral-coloured, and could be you
  const fishGeo = (() => {
    // a small silver fish facing +x: body rings, then tail and dorsal fins
    const pos = [], col = [], idx = [], rings = 22, seg = 14, c = new THREE.Color(), back = new THREE.Color(0x2f86b8), side = new THREE.Color(0xf2fbff);
    for (let j = 0; j <= rings; j++) {
      const s = j / rings, x = 0.5 - s * 0.84, h = 0.12 * Math.pow(Math.sin(Math.PI * Math.min(1, s * 0.93 + 0.012)), 0.72) + 0.006, d = h * 0.5;
      for (let i = 0; i <= seg; i++) { const a = i / seg * 6.2832; pos.push(x, Math.sin(a) * h, Math.cos(a) * d); c.copy(side).lerp(back, sm(0.1, 0.85, Math.sin(a))); col.push(c.r, c.g, c.b); }
    }
    for (let j = 0; j < rings; j++) for (let i = 0; i < seg; i++) { const a = j * (seg + 1) + i; idx.push(a, a + 1, a + seg + 1, a + 1, a + seg + 2, a + seg + 1); }
    const tri = (pts) => { const b = pos.length / 3; pts.forEach((v) => { pos.push(v[0], v[1], 0); c.copy(side).lerp(back, 0.45); col.push(c.r, c.g, c.b); }); idx.push(b, b + 1, b + 2, b, b + 2, b + 1); };
    tri([[-0.27, 0], [-0.6, 0.2], [-0.44, 0]]); tri([[-0.27, 0], [-0.44, 0], [-0.6, -0.2]]);
    tri([[0.14, 0.1], [-0.1, 0.19], [-0.16, 0.07]]); tri([[0.02, -0.1], [-0.14, -0.17], [-0.14, -0.07]]);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx); g.computeVertexNormals();
    g.setAttribute("aPh", new THREE.InstancedBufferAttribute(Float32Array.from({ length: COUNT }, () => rnd() * 6.28), 1));
    return g;
  })();
  const fishMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.28, metalness: 0.35 });
  const youMat = new THREE.MeshStandardMaterial({ color: 0xff6a3d, emissive: 0xff3d14, emissiveIntensity: 0.25, roughness: 0.35, fog: false });
  const finish = (s) => { s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vFP;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvFP = position;"); s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vFP;"); };
  const swimShader = (s) => {
    s.uniforms.uT = uT;
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute float aPh; uniform float uT;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nfloat fk = .5 - position.x; transformed.z += sin(uT*10. + aPh - fk*4.5) * .13 * fk * fk;");
  };
  fishMat.onBeforeCompile = (s) => {
    swimShader(s); finish(s);
    s.fragmentShader = s.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>
      float fe = length(vFP.xy - vec2(.36, .02)); diffuseColor.rgb *= 1. - .35*smoothstep(.02, .0, abs(vFP.y - .03 + vFP.x*.02));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.01,.02,.05), smoothstep(.026, .019, fe));`);
  };
  // the newcomer gets a face: an eye, and one pale band
  youMat.onBeforeCompile = (s) => {
    swimShader(s); finish(s);
    s.fragmentShader = s.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>
      float band = smoothstep(.035, .022, abs(vFP.x - .15 - vFP.y*.12)), e = length(vFP.xy - vec2(.335, .022));
      diffuseColor.rgb = mix(diffuseColor.rgb * mix(1.25, .6, smoothstep(-.08, .12, vFP.y)), vec3(.95), band);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.95), smoothstep(.034, .029, e)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.01,.015,.04), smoothstep(.023, .018, e));`)
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance *= (1. - band) * step(.034, e);");
  };
  const school = new THREE.InstancedMesh(fishGeo, fishMat, COUNT);
  school.frustumCulled = false;
  const you = new THREE.InstancedMesh(fishGeo, youMat, 1);
  you.frustumCulled = false;
  scene.add(school, you);
  for (let i = 0; i < COUNT; i++) school.setColorAt(i, new THREE.Color().setScalar(0.85 + rnd() * 0.4));

  const swarm = Array.from({ length: COUNT }, () => [rnd() * 6.283, rnd(), rnd(), rnd()]);
  // Strokes are swum as thin loops, up one side and down the other, so the shape itself keeps moving
  const loopOf = (pts, w) => {
    const L = [], Rr = [];
    pts.forEach((a, i) => {
      const b = pts[Math.min(pts.length - 1, i + 1)], z = pts[Math.max(0, i - 1)], dx = b[0] - z[0], dy = b[1] - z[1], l = Math.hypot(dx, dy) || 1;
      L.push([a[0] - dy / l * w, a[1] + dx / l * w, a[2]]); Rr.unshift([a[0] + dy / l * w, a[1] - dx / l * w, a[2]]);
    });
    return L.concat(Rr);
  };
  const ring = (pts) => { // closed path with even spacing
    const P = pts.concat([pts[0]]), acc = [0];
    for (let i = 1; i < P.length; i++) acc.push(acc[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1], P[i][2] - P[i - 1][2]));
    const len = acc[acc.length - 1];
    return { len, at(d, out) { d = ((d % len) + len) % len; let i = 1; while (i < acc.length - 1 && acc[i] < d) i++; const f = (d - acc[i - 1]) / (acc[i] - acc[i - 1] || 1), a = P[i - 1], b = P[i]; return out.set(mix(a[0], b[0], f), mix(a[1], b[1], f), mix(a[2], b[2], f)); } };
  };
  const curve = (f, n) => Array.from({ length: n + 1 }, (_, i) => f(i / n));
  const formation = (loops, speed) => {
    const total = loops.reduce((s, l) => s + l.len, 0), plan = [];
    let acc = 0, k = 0;
    for (let i = 0; i < COUNT - 1; i++) {
      const d = (i + 0.5) / (COUNT - 1) * total;
      while (k < loops.length - 1 && d > acc + loops[k].len) { acc += loops[k].len; k++; }
      plan.push([loops[k], d - acc]);
    }
    return (i, t, out) => { // fish are not beads: each keeps its own distance, depth and drift
      const e = plan[i], s = swarm[i];
      e[0].at(e[1] + (s[1] - 0.5) * 0.3 + t * speed * 0.74 + Math.sin(t * 0.6 + s[0]) * 0.08, out);
      out.x += (s[2] - 0.5) * 0.17 + Math.sin(t * 1.1 + s[0] * 3) * 0.03; out.y += (s[3] - 0.5) * 0.17 + Math.cos(t * 1.3 + s[0] * 2) * 0.03; out.z += (s[1] - 0.5) * 0.5;
    };
  };
  let baseZ = 10, kx = 1, ky = 1, cy = 0.5, viewW = 12, viewH = 6.3, narrow = false;
  const shapes = {};
  function buildShapes() {
    const put = (a) => [a[0] * kx, cy + a[1] * ky, a[2] || 0];
    const st = (pts, w) => ring(loopOf(pts.map(put), w));
    const C = (pts) => ring(pts.map(put));
    // < /> around him: he is the component
    shapes.learn = formation([
      st([[-3.1, 1.45], [-3.75, 0.72], [-4.4, 0], [-3.75, -0.72], [-3.1, -1.45]], 0.13),
      st([[3.5, 1.55], [3.05, 0], [2.6, -1.55]], 0.13),
      st([[4.0, 1.45], [4.65, 0.72], [5.3, 0], [4.65, -0.72], [4.0, -1.45]], 0.13)
    ], 0.55);
    // two people talking, with him between them
    const talkBox = (x, y, w, h, t) => {
      const c = 0.34, out = [], corner = (cx, cy0, a0) => { for (let i = 0; i <= 5; i++) { const a = a0 + i / 5 * Math.PI / 2; out.push([cx + Math.cos(a) * c, cy0 + Math.sin(a) * c, 0]); } };
      corner(x + w - c, y + h - c, 0); corner(x - w + c, y + h - c, Math.PI / 2); corner(x - w + c, y - h + c, Math.PI);
      out.push([x + t * 0.1 - 0.2, y - h, 0], [x + t * 0.75, y - h - 0.55, 0], [x + t * 0.1 + 0.2, y - h, 0]); if (t < 0) { const l = out.length; out[l - 2][0] = x - 0.75; }
      corner(x + w - c, y - h + c, Math.PI * 1.5); return C(out);
    };
    const bit = (x, y, w) => st([[x - w, y], [x + w, y]], 0.05);
    shapes.ask = formation([
      talkBox(-3.75, 0.95, 1.2, 0.72, 1), bit(-3.85, 1.15, 0.72), bit(-4.05, 0.75, 0.5),
      talkBox(3.85, 0.55, 1.2, 0.72, -1), bit(3.75, 0.75, 0.72), bit(3.95, 0.35, 0.62)
    ], 0.45);
    // a ship, with him as the crew
    const hull = curve((s) => [mix(-3.1, 3.5, s), -0.62 + 0.42 * Math.pow(Math.abs(s * 2 - 1), 3), 1.25], 16)
      .concat(curve((s) => [mix(3.1, -2.6, s), -0.62 - 0.95 * Math.pow(Math.sin(Math.PI * mix(0.12, 0.88, s)), 0.6), 1.25], 16));
    shapes.ship = formation([
      C(hull), C(hull.map((a) => [a[0] * 0.95 + 0.02, -0.72 + (a[1] + 0.72) * 0.72, 1.25])),
      st([[-2.0, 1.72, -0.6], [-2.0, 0.6, -0.6], [-2.0, -0.5, -0.6]], 0.06), st([[2.05, 1.6, -0.6], [2.05, 0.6, -0.6], [2.05, -0.5, -0.6]], 0.06),
      C([[-2.28, 1.6, -0.6], [-3.1, 1.3, -0.5], [-3.4, 0.75, -0.4], [-3.1, 0.15, -0.5], [-2.28, -0.12, -0.6]]),
      C([[2.33, 1.6, -0.6], [3.15, 0.8, -0.5], [3.95, 0.0, -0.4], [3.1, -0.1, -0.5], [2.33, -0.14, -0.6]])
    ], 0.42);
    // the hive: one honeycomb cell, with him inside
    const hx = Math.min(1, kx * 1.75), hy = narrow ? 1.1 : 1;
    const hex = (r) => ring(Array.from({ length: 6 }, (_, i) => [Math.cos(i * Math.PI / 3) * r * hx, cy - 0.12 + Math.sin(i * Math.PI / 3) * r * hy, -0.8]));
    shapes.reach = formation([hex(1.86), hex(2.1), hex(2.36)], 0.6);
  }
  // loose school drifting behind the letters
  shapes.drift = (i, t, o) => { const s = swarm[i], a = s[0] + t * 0.16; o.set(Math.cos(a) * viewW * (0.16 + s[1] * 0.42) + Math.sin(t * 0.2) * 1.2, 0.35 + Math.sin(a * 2 + s[2] * 1.2) * viewH * 0.2 + (s[2] - 0.5) * 1.6, -1 - s[3] * 4); };
  shapes.hi = (i, t, o) => { const s = swarm[i], a = s[0] + t * 0.12; o.set(Math.cos(a) * viewW * (0.4 + s[1] * 0.24), cy + (s[2] - 0.5) * 4.6 + Math.sin(a * 2) * 0.4, -3.5 - s[3] * 5); };
  // a living ring around him, in front and behind
  shapes.school = (i, t, o) => {
    const s = swarm[i], a = s[0] + t * (0.44 + s[1] * 0.09), r = (2.35 + s[1] + 0.2 * Math.sin(a * 3 + t)) * (narrow ? 0.72 : 1.12);
    const yy = (s[2] - 0.5) * 0.95 + 0.12 * Math.sin(a * 5 + t * 1.3);
    o.set(Math.cos(a) * r, cy - 0.05 + yy + Math.sin(a) * -1.05 + Math.cos(a) * 0.35, Math.sin(a) * r * 0.95);
  };
  const fish = swarm.map((s) => ({ p: new THREE.Vector3((s[1] - 0.5) * 14, (s[2] - 0.5) * 6, -4 - s[3] * 4), v: new THREE.Vector3(0.4, 0, 0), d: new THREE.Vector3(1, 0, 0), k: 2.2 + s[3] * 2.6, z: 0.72 + s[2] * s[2] * 0.6 }));
  const goal = V(), g2 = V(), acc3 = V(), ptr = V(), mX = V(), mY = V(), mZ = V();
  const tipWorld = (k, out) => tilt.localToWorld(out.copy(arms[k].tip));
  const TIGHT = { learn: 1, ask: 1, ship: 1, reach: 1 };
  let nowName = "drift", wasName = "drift", swapAt = -9;
  function swimSchool(t, dt, name) {
    if (name !== nowName) { wasName = nowName; nowName = name; swapAt = t; }
    const since = t - swapAt;
    const sub = Math.min(dt, 0.04);
    for (let i = 0; i < COUNT; i++) {
      const a = fish[i];
      if (i === coral) {
        // the newcomer: it wanders at the edge, then settles by the arm held out to it
        if (name === "reach") { tipWorld(1, goal); goal.x += narrow ? -0.12 : 0.26; goal.y += (narrow ? 0.4 : 0.14) + Math.sin(t * 1.8) * 0.05; goal.z += 0.1; g2.copy(goal); }
        else { goal.set(viewW * (narrow ? 0.9 : 0.6) + Math.sin(t * 0.35) * 0.8, cy + 1.2, -4); g2.copy(goal); }
      } else { const f = shapes[since > swarm[i][3] * 0.7 ? name : wasName]; f(i, t, goal); f(i, t + 0.05, g2); }
      g2.sub(goal).multiplyScalar(20);                                  // how fast the target itself is moving
      const k = a.k * 0.82 * (TIGHT[name] ? mix(0.75, 2.1, sm(0.2, 1.9, since - swarm[i][3] * 0.7)) : mix(0.6, 1, sm(0, 1.6, since))), c = 2 * Math.sqrt(k) * 0.95;
      acc3.copy(goal).sub(a.p).multiplyScalar(k);
      const l = acc3.length(); if (l > 15) acc3.multiplyScalar(15 / l);
      acc3.addScaledVector(g2, c).addScaledVector(a.v, -c);
      const dx = a.p.x - ptr.x, dy = a.p.y - ptr.y, d2 = dx * dx + dy * dy;
      if (ptr.z && d2 < 0.9) { const w = (1 - d2 / 0.9) * 30 / (Math.sqrt(d2) + 0.12); acc3.x += dx * w; acc3.y += dy * w; }
      a.v.addScaledVector(acc3, sub);
      a.p.addScaledVector(a.v, sub);
      const sp = a.v.length();
      if (sp > 0.02) a.d.lerp(acc3.copy(a.v).divideScalar(sp), 1 - Math.exp(-6.5 * sub));
      if (i === coral && name === "reach" && sp < 1.2) a.d.lerp(acc3.set(-1, -0.12, 0.35), 1 - Math.exp(-5 * sub)); // it turns to face him
      mX.copy(a.d).normalize(); mZ.crossVectors(mX, up); if (mZ.lengthSq() < 0.02) mZ.copy(zax); mZ.normalize(); mY.crossVectors(mZ, mX);
      const z = FL * a.z * (i === coral ? 1.9 : 1) * (narrow ? 1.15 : 1);
      M.makeBasis(mX, mY, mZ).scale(sc.set(z * (1 + Math.min(0.35, sp * 0.06)), z, z)).setPosition(a.p);
      if (i === coral) { you.setMatrixAt(0, M); M.makeScale(0, 0, 0); }
      school.setMatrixAt(i, M);
    }
    you.instanceMatrix.needsUpdate = true;
    school.instanceMatrix.needsUpdate = true;
  }

  // ------------------------------------------------------------ bubbles
  const BUB = 34, bubbles = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshBasicMaterial({ color: 0xcff2ff, transparent: true, opacity: 0.3, depthWrite: false, fog: false }), BUB);
  bubbles.frustumCulled = false;
  scene.add(bubbles);
  const bub = Array.from({ length: BUB }, () => ({ p: new THREE.Vector3(0, -99, 0), r: 0, s: rnd() * 6 }));
  let bubNext = 0;
  const jig = V(), from = V();
  function puff(n, dy) { for (let i = 0; i < n; i++) { const b = bub[bubNext++ % BUB]; b.p.copy(octo.position).add(jig.set((rnd() - 0.5) * 0.9, dy + (rnd() - 0.5) * 0.5, 0.3 + (rnd() - 0.5) * 0.6)); b.r = 0.025 + rnd() * rnd() * 0.09; } }
  function rise(t, dt) {
    bub.forEach((b, i) => { b.p.y += (0.6 + b.r * 9) * dt; b.p.x += Math.sin(t * 3 + b.s) * 0.18 * dt; if (b.p.y > viewH) b.r = 0; M.makeScale(b.r, b.r * (1 + 0.1 * Math.sin(t * 8 + b.s)), b.r).setPosition(b.p); bubbles.setMatrixAt(i, M); });
    bubbles.instanceMatrix.needsUpdate = true;
  }

  // ------------------------------------------------------------ motes in the light
  {
    const n = 260, a = new Float32Array(n * 3), b = new Float32Array(n);
    for (let i = 0; i < n; i++) { a[i * 3] = (rnd() - 0.5) * 18; a[i * 3 + 1] = (rnd() - 0.5) * 11; a[i * 3 + 2] = -6 + rnd() * 12; b[i] = rnd(); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(a, 3)); g.setAttribute("aB", new THREE.BufferAttribute(b, 1));
    const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT },
      vertexShader: "attribute float aB; uniform float uT; varying float vA; void main(){ vec3 p = position; p.x += sin(uT*.12 + aB*40.)*.7; p.y = mod(p.y - uT*(.04+aB*.07) + 5.5, 11.) - 5.5; p.z += cos(uT*.1 + aB*23.)*.5; vec4 v = modelViewMatrix*vec4(p,1.); gl_Position = projectionMatrix*v; gl_PointSize = (9. + aB*20.)/-v.z * 1.6; vA = (.14 + .34*aB) * smoothstep(0.,2.,5.5-abs(p.y)) * (.7+.3*sin(uT*.9 + aB*60.)); }",
      fragmentShader: "varying float vA; void main(){ float d = length(gl_PointCoord-.5); gl_FragColor = vec4(.78,.94,1., vA*smoothstep(.5,.05,d)); }" }));
    m.frustumCulled = false; scene.add(m);
  }

  // ------------------------------------------------------------ the water behind and the ink in front (full-screen passes)
  const flat = new THREE.Camera(), tri = new THREE.BufferGeometry();
  tri.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const tex = new THREE.Texture();
  const bgU = { uMap: { value: tex }, uT, uAsp: { value: 1 }, uPan: { value: new THREE.Vector2() }, uLift: { value: 1 }, uOn: { value: 0 } };
  const pass = (u, fs) => {
    const s = new THREE.Scene(), m = new THREE.Mesh(tri, new THREE.ShaderMaterial({
      uniforms: u, transparent: true, premultipliedAlpha: true, depthTest: false, depthWrite: false, toneMapped: false,
      vertexShader: "varying vec2 vUv; void main(){ vUv = position.xy*.5+.5; gl_Position = vec4(position.xy,0.,1.); }", fragmentShader: fs
    }));
    m.frustumCulled = false; s.add(m); return s;
  };
  const water = pass(bgU, `varying vec2 vUv; uniform sampler2D uMap; uniform float uT, uAsp, uOn, uLift; uniform vec2 uPan;
    void main(){
      float a = uAsp / 1.777; vec2 uv = vUv - .5;
      uv *= a > 1. ? vec2(1., 1./a) : vec2(a, 1.); uv *= .955; uv += .5; uv += uPan;
      uv.y += a > 1. ? (1. - 1./a) * .5 * .7 : 0.;                             // keep the sunlit surface in frame on wide screens
      float top = smoothstep(.55, 1., uv.y);
      uv += top * .006 * vec2(sin(uv.y*38. + uT*1.1) + sin(uv.x*21. - uT*.8), cos(uv.x*30. + uT*.9));
      vec3 c = texture2D(uMap, uv).rgb;
      vec2 d = uv - vec2(.5, 1.12); float an = atan(d.x, -d.y);
      float ray = pow(.5+.5*sin(an*26. + uT*.35 + sin(an*9. - uT*.22)*1.6), 3.) * (.5+.5*sin(an*11. - uT*.27));
      c += vec3(.16,.5,.6) * ray * .34 * smoothstep(1.05, .1, length(d)) * smoothstep(.75, .0, abs(an));
      c += vec3(.02,.27,.40) * uLift * (1. - smoothstep(.1, .75, c.b)) * (.75 + .25*sin(uv.x*5. + uT*.3)); // brighter behind the letters
      gl_FragColor = vec4(c, 1.) * uOn;
    }`);
  const inkU = { uT, uAsp: bgU.uAsp, uIn: { value: 0 }, uOut: { value: 0 }, uC: { value: new THREE.Vector2(0, 0.06) } };
  const inkPass = pass(inkU, `varying vec2 vUv; uniform float uT, uAsp, uIn, uOut; uniform vec2 uC;
    float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
    float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
    float fbm(vec2 p){ float s=0., a=.5; for(int i=0;i<5;i++){ s+=a*n(p); p=mat2(1.6,1.2,-1.2,1.6)*p; a*=.5; } return s; }
    void main(){
      vec2 p = (vUv - .5) * vec2(uAsp, 1.) - uC; float far = length(vec2(uAsp, 1.) * .5) + .35;
      vec2 w = vec2(fbm(p*2.3 + uT*.07), fbm(p*2.3 + 7.3 - uT*.06)) - .5;
      float f = fbm(p*2.6 + w*2.6 - uT*.05), d = length(p + w*.5);
      float grow = uIn * (far + .9) - d + (f - .5) * 1.1 * smoothstep(0., .25, uIn);
      float a = smoothstep(0., .3, grow) * step(.001, uIn);
      float clear = uOut * (far + 1.3) - d - .1 + (f - .5) * 1.7;
      a *= 1. - smoothstep(0., .75, clear) * step(.001, uOut);
      a = max(a, 0.) * (1. - smoothstep(.85, 1., uOut));
      vec3 c = mix(vec3(.018,.065,.115), vec3(.05,.27,.40), smoothstep(.42,.75,f) * (1. - .6*smoothstep(0.,1.,grow)));
      gl_FragColor = vec4(c * a, a);
    }`);
  new THREE.ImageLoader().load(canvas.dataset.bg, (img) => { tex.image = img; tex.generateMipmaps = false; tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true; bgU.uOn.value = 1; });

  // ------------------------------------------------------------ size
  let W = 0, H = 0, ms = 1, qual = 1, slow = 0, dolly = 0;
  function size() {
    W = box.clientWidth; H = box.clientHeight;
    if (!W || !H) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, W < 800 ? 2 : 1.6) * qual);
    renderer.setSize(W, H, false);
    const asp = W / H, tan = Math.tan(17.5 * Math.PI / 180);
    narrow = asp < 1;
    cam.aspect = asp;
    cam.position.z = narrow ? Math.min(19, 5.7 / (2 * tan * asp)) : Math.max(10, 10.6 / (2 * tan * asp));
    // a phone held sideways: he moves right, his words take the left
    const short = H < 520 && W > H;
    if (short) cam.setViewOffset(W, H, -W * 0.21, 0, W, H); else cam.clearViewOffset();
    cam.updateProjectionMatrix();
    viewH = 2 * cam.position.z * tan; viewW = viewH * asp;
    scene.fog.near = cam.position.z + 1; scene.fog.far = cam.position.z + 19;
    kx = short ? 0.62 : Math.min(1, viewW / 11.4); ky = narrow ? 1.05 : 1; cy = short ? 0.25 : narrow ? viewH * 0.14 : 0.8;
    ms = narrow ? 0.78 : 0.9; baseZ = cam.position.z;
    bgU.uAsp.value = asp;
    buildShapes();
  }
  size();
  new ResizeObserver(size).observe(box);

  // ------------------------------------------------------------ what he is doing
  const BEATS = ["hi", "school", "learn", "ask", "ship", "reach"], PUSH = [-0.9, 0.1, 0.1, 0, 0.35, -0.2];
  const IN = 6.12, FULL = 6.74, OUT = 7.36;                // ink starts, covers the screen, has cleared
  let T = 0, want = 0, beat = -1, talk = 0, talkFor = 0, happy = 0, spin = 0, blinkAt = 2, blink = 0, mx = 0, my = 0, gx = 0, gy = 0, lx = 0, ly = 0, seen = -99, clock = 0, rx = 0, ry = 0, rz = 0;
  window.addEventListener("pointermove", (e) => { if (e.pointerType === "touch") return; mx = e.clientX / innerWidth * 2 - 1; my = 1 - e.clientY / innerHeight * 2; seen = clock; }, { passive: true });
  window.addEventListener("pointerdown", (e) => { // poke him
    if (T < 1.5 || T > IN || (e.target.closest && e.target.closest("a, button"))) return;
    from.copy(octo.position).project(cam);
    if (Math.hypot((e.clientX / innerWidth * 2 - 1 - from.x) * cam.aspect, 1 - e.clientY / innerHeight * 2 - from.y) < 0.3) { spin = 1; happy = 1.6; puff(14, 0); }
  });
  let wasY = 0, wasH = 0, vy = 0, vr = 0, last = 0, sdt = 1 / 60, idle = true, sq = 0, sqv = 0;

  function tick(now) {
    const on = want < OUT + 0.02 && want > -1.05;
    if (!on) { if (!idle) { idle = true; renderer.clear(); box.classList.add("is-through"); } return; }
    const t0 = now / 1000;
    if (idle) { idle = false; last = t0 - 1 / 60; T = want; }
    const raw = Math.min(0.1, Math.max(0.001, t0 - last)); last = t0;
    sdt = mix(sdt, Math.min(raw, 0.05), 0.2);                              // even out uneven frames
    const dt = sdt, t = (clock += dt);
    uT.value = t;
    T = Math.abs(want - T) > 1.6 ? want : damp(T, want, 8, dt);
    // a slow machine gets a slightly softer picture instead of a stutter
    slow = raw > 0.0215 ? slow + 1 : Math.max(0, slow - 2);
    if (slow > 50 && qual > 0.6) { qual *= 0.82; slow = 0; if (qual < 0.7) sun.castShadow = false; size(); }

    const scene3d = T < FULL, inkIn = Math.pow(sm(IN, FULL - 0.03, T), 1.25), inkOut = sm(FULL, OUT, T);
    renderer.clear();
    if (scene3d) {
      const name = T < 1.5 ? (T > 0.8 ? "hi" : "drift") : BEATS[Math.max(0, beat)], bi = Math.max(0, beat);
      // he watches the pointer; left alone, he looks around by himself
      const alone = sm(1.6, 3, clock - seen);
      gx = damp(gx, mix(mx, Math.sin(t * 0.55) * 0.55 + Math.sin(t * 0.23) * 0.3, alone), 3.4, dt);
      gy = damp(gy, mix(my, Math.sin(t * 0.41) * 0.25 + 0.05, alone), 3.4, dt);
      lx = damp(lx, gx, 2.4, dt); ly = damp(ly, gy, 2.4, dt);
      const arrive = sm(0.5, 1.8, T), leave = sm(IN, FULL - 0.05, T), swim = Math.max(1 - sm(0.78, 1, arrive), sm(0, 0.22, leave));
      // he starts as a speck in the deep and swims up to you
      const stroke = t * 2.9, pulse = swim * Math.pow(0.5 + 0.5 * Math.sin(stroke), 2);
      const near = 1 - Math.pow(1 - arrive, 2.2);
      octo.position.set(
        Math.sin(arrive * 4.2) * 1.5 * (1 - arrive) + Math.sin(t * 0.37) * 0.17,
        cy + 0.1 - (1 - arrive) * 2.2 + leave * leave * 7 + Math.sin(t * 0.62) * 0.13 + swim * Math.sin(stroke - 0.9) * 0.1,
        mix(-17, 0, near) - leave * 1.5);
      sqv += (-sq * 42 - sqv * 8) * dt; sq += sqv * dt;                 // a soft squash when he changes idea
      const st = sq + pulse * 0.1 + leave * 0.16 + Math.sin(t * 1.15) * 0.014;
      octo.scale.set(ms * (1 - st * 0.55), ms * (1 + st), ms * (1 - st * 0.55));
      spin = Math.max(0, spin - dt * 0.7);
      rx = damp(rx, -ly * 0.15 + (1 - arrive) * 0.35, 5, dt);
      ry = damp(ry, lx * 0.36 + (name === "school" ? Math.sin(t * 0.48) * 0.22 : 0) + (name === "ask" ? Math.sin(t * 0.62) * 0.24 : 0) + (name === "reach" ? 0.16 : 0), 4, dt);
      rz = damp(rz, name === "hi" ? -0.08 : name === "ask" ? Math.sin(t * 0.62) * 0.06 : 0, 4, dt);
      const turn = 1 - spin, ease = turn < 0.5 ? 4 * turn * turn * turn : 1 - Math.pow(-2 * turn + 2, 3) / 2;
      tilt.rotation.set(rx + talk * Math.sin(t * 6) * 0.018, ry - (spin > 0 ? ease * 6.2832 : 0), rz + Math.sin(t * 0.43) * 0.06);
      const goalSet = poses[name] || poses.hi;
      arms.forEach((A, i) => { A.goal = goalSet[i]; });
      octo.updateMatrixWorld(true);
      const turned = tilt.rotation.y - wasY; wasY = tilt.rotation.y;
      vy = damp(vy, clamp((octo.position.y - wasH) / dt, -5, 5), 2.4, dt); wasH = octo.position.y;
      vr = damp(vr, Math.abs(turned) > 1 ? vr : clamp(turned / dt, -5, 5), 1.9, dt);
      drag.x = clamp(vr * 0.6, -1.4, 1.4); drag.y = clamp(-vy * 0.95 - sq * 1.2, -0.85, 0.85);
      bendArms(t, dt, swim);

      // breathing: the mantle swells, the brow follows
      const br = Math.sin(t * 1.15 + 0.6) * 0.016;
      head.scale.set(HS * (1 + br), HS * (1 - br * 0.5), HS * (1 + br));

      // face
      talkFor = Math.max(0, talkFor - dt); happy = Math.max(0, happy - dt);
      const wantTalk = talkFor > 0 ? 0.22 + 0.6 * Math.abs(Math.sin(t * 7.2) * Math.sin(t * 4.6 + 1)) + 0.12 * Math.sin(t * 13) : 0;
      talk = damp(talk, happy > 0 ? 0.9 : wantTalk, 14, dt);
      mouth.visible = talk > 0.07; smile.visible = !mouth.visible;
      mouth.scale.set(0.12 + (1 - talk) * 0.02 + (happy > 0 ? 0.04 : 0), 0.03 + talk * 0.105, 0.12);
      blinkAt -= dt; if (blinkAt < 0) { blink = 1; blinkAt = 2.2 + Math.random() * 3.6; }
      blink = Math.max(0, blink - dt * 4.6);                                // 0.2 s, down and up
      const shut = Math.sin(Math.min(1, blink) * Math.PI);
      eyes.forEach((e) => {
        const laugh = happy > 0; e.open.visible = !laugh; e.arc.visible = laugh;
        e.open.scale.y = 1 - shut * 0.92; e.h1.visible = e.h2.visible = shut < 0.5;
        e.open.position.set(gx * 0.035, gy * 0.03, 0);
        e.h1.position.x = 0.05 - gx * 0.02; e.h1.position.y = 0.085 - gy * 0.015;
      });
      // hats drop on with a little bounce; the tassel swings after the head
      Object.keys(hats).forEach((k) => {
        const h = hats[k], on = name === k && T < IN ? 1 : 0;
        h.v += ((on - h.s) * 120 - h.v * 13) * dt; h.s += h.v * dt;
        h.g.visible = h.s > 0.02; const z = Math.max(0.001, h.s) * 0.92; h.g.scale.setScalar(z); h.g.position.y = 0.97 + (1 - Math.min(1, h.s)) * 0.7;
        if (h.cord) { h.cord.rotation.z = Math.sin(t * 2.1) * 0.12 - h.v * 0.04; h.cord.rotation.x = Math.cos(t * 1.7) * 0.1; }
      });

      ptr.set(mx * viewW / 2, my * viewH / 2, clock - seen < 1.2 && T > 0.9 ? 1 : 0);
      swimSchool(t, dt, name);
      if (Math.random() < dt * mix(0.9, 9, swim)) puff(1, mix(0.6, -1, swim));
      rise(t, dt);
      octo.visible = T > 0.45;
      dolly = damp(dolly, T > 1.5 ? PUSH[bi] * (narrow ? 0.5 : 1) : 0, 1.05, dt);      // the camera leans in and out between lines
      cam.position.set(lx * 0.3 + Math.sin(t * 0.21) * 0.22, ly * 0.17 + Math.sin(t * 0.27 + 1) * 0.1, baseZ + dolly + Math.sin(t * 0.19) * 0.14); cam.lookAt(0, 0, 0);
      bgU.uLift.value = 1 - sm(0.5, 1.45, T);
      bgU.uPan.value.set(lx * 0.006, ly * 0.005);
      sun.target.position.copy(octo.position); sun.position.copy(octo.position).add(jig.set(-1.2, 8, 4.5));
      renderer.render(water, flat);
      renderer.render(scene, cam);
    }
    if (inkIn > 0) { inkU.uIn.value = inkIn; inkU.uOut.value = inkOut; renderer.render(inkPass, flat); }
    box.classList.toggle("is-through", !scene3d);
  }

  // draw everything once, off to the side, so nothing has to be prepared mid-scroll
  {
    const show = [octo, mouth, smile, ...Object.values(hats).map((h) => h.g)], was = show.map((o) => o.visible);
    show.forEach((o) => { o.visible = true; });
    octo.position.set(0, cy, 0); octo.updateMatrixWorld(true);
    arms.forEach((A, i) => { A.goal = poses.hi[i]; }); bendArms(0, 0.016, 0); swimSchool(0, 0.016, "drift");
    inkU.uIn.value = 0.01; renderer.render(water, flat); renderer.render(scene, cam); renderer.render(inkPass, flat); renderer.clear();
    show.forEach((o, i) => { o.visible = was[i]; });
  }

  window.dhiveOcto = {
    set(v) { want = v; },
    tick,
    say(i, seconds) { if (i === beat) return; beat = i; if (i < 0) return; talkFor = seconds; sqv += 0.85; puff(4, 0.4); }
  };
  window.dispatchEvent(new Event("dhive:octo"));
}
