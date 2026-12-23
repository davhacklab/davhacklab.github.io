// Seven days as a night sea, seen half above and half below the surface. Busy days lift the water and glow,
// the DHIVE mark floats on the chosen day and lights it, and plankton glows wherever the water is stirred.

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const clamp = (value, low, high) => Math.min(high, Math.max(low, value));

// How much light each patch of water still holds after something moved through it.
const COLUMNS = 128;
const ROWS = 64;

const VERTEX = "attribute vec2 corner; void main() { gl_Position = vec4(corner, 0.0, 1.0); }";
const FRAGMENT = `
precision highp float;
uniform vec2 size;
uniform float scale;
uniform float time;
uniform float base;
uniform float rise;
uniform vec2 grid;
uniform float levels[7];
uniform vec3 mark;
uniform vec3 splash;
uniform vec3 pulse;
uniform sampler2D stir;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}

float busy(float x) {
  float at = (x - grid.x) / grid.y - 0.5;
  float sum = 0.0;
  for (int i = 0; i < 7; i++) sum += levels[i] * (0.5 + 0.5 * cos(3.14159 * clamp(abs(at - float(i)), 0.0, 1.0)));
  return sum;
}

// getSurface() below must stay the same formula: the mark rides on it.
float surface(float x) {
  float ripple = 4.0 * sin(x * 0.011 + time * 0.55) + 2.6 * sin(x * 0.023 - time * 0.8 + 1.3) + 1.3 * sin(x * 0.051 + time * 1.35);
  float away = abs(x - splash.x) - splash.y * 300.0;
  ripple += splash.z * exp(-splash.y * 2.0) * 12.0 * cos(away * 0.06) * exp(-away * away / 4000.0);
  return base - rise * busy(x) + ripple;
}

// x: plankton that twinkles by itself, y: the same plankton once something wakes it
vec2 plankton(vec2 p, float cell, float seed) {
  vec2 id = floor(p / cell);
  float r = hash(id + seed);
  vec2 place = (vec2(hash(id + seed + 3.1), hash(id + seed + 7.7)) - 0.5) * cell * 0.7;
  place += 3.0 * vec2(sin(time * 0.4 + r * 40.0), cos(time * 0.33 + r * 70.0));
  float grain = 0.6 + 1.5 * r * r * r;
  float far = length(p - (id + 0.5) * cell - place);
  float light = exp(-far * far / (grain * grain)) + 0.1 * exp(-far / (grain * 3.0));
  float twinkle = pow(0.5 + 0.5 * sin(time * (0.5 + r * 1.3) + r * 60.0), 5.0);
  return light * vec2(twinkle, 0.5 + 0.5 * twinkle);
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, size.y * scale - gl_FragCoord.y) / scale;
  float top = surface(p.x);
  float slope = (surface(p.x + 2.0) - top) / 2.0;
  float d = (p.y - top) / sqrt(1.0 + slope * slope);

  vec3 blue = vec3(0.04, 0.40, 1.0);
  vec3 cyan = vec3(0.34, 0.86, 1.0);
  float height = clamp(p.y / base, 0.0, 1.0);
  vec3 air = mix(vec3(0.006, 0.026, 0.056), vec3(0.014, 0.075, 0.13), height * height * height);
  vec3 color = air;

  if (d > -170.0) {
    float flow = noise(vec2(p.x * 0.012 - time * 0.10, time * 0.07)) * 0.65 + noise(vec2(p.x * 0.041 + time * 0.16, 4.0)) * 0.35;
    float lamp = mark.z * exp(-pow((p.x - mark.x) / 120.0, 2.0));
    float alive = (0.22 + 0.95 * busy(p.x)) * (0.35 + 1.3 * flow) + 0.6 * lamp;

    air += blue * alive * 0.16 * exp(min(d, 0.0) / 46.0);

    float depth = max(d, 0.0);
    vec3 water = mix(vec3(0.006, 0.027, 0.056), vec3(0.014, 0.135, 0.225), exp(-depth / 210.0));
    water += blue * alive * (0.40 * exp(-depth / 26.0) + 0.16 * exp(-depth / 110.0));

    // glowing foam: fine threads pulled along the surface, broken up where the water is calm
    vec2 q = vec2(p.x * 0.0052 - time * 0.022, depth * 0.034 - 0.35 * sin(p.x * 0.004 + time * 0.2));
    float curl = noise(q * 2.1 + vec2(0.0, time * 0.05)) * 1.5 + noise(q * vec2(5.0, 3.0) - time * 0.04) * 0.55;
    float broad = 1.0 - abs(2.0 * noise(q * vec2(1.0, 1.7) + curl) - 1.0);
    float fine = 1.0 - abs(2.0 * noise(q * vec2(3.4, 3.6) + curl * 1.6 + 11.0) - 1.0);
    float torn = smoothstep(0.32, 0.8, noise(vec2(p.x * 0.019 + time * 0.05, depth * 0.05 + 3.0)));
    float foam = pow(broad, 7.0) * 0.34 + pow(fine, 9.0) * 0.5;
    water += mix(blue, cyan, 0.62) * foam * torn * alive * (0.95 * exp(-depth / 34.0) + 0.24 * exp(-depth / 120.0));

    // the light under the mark opens into the day below it
    float spread = 34.0 + depth * 0.34;
    float across = (p.x - mark.x) / spread;
    water += vec3(0.05, 0.30, 0.46) * mark.z * exp(-across * across) * exp(-depth / 230.0) * (0.55 + 0.6 * noise(vec2(across * 3.5, time * 0.25)));

    vec2 wind = vec2(noise(p * 0.018 + time * 0.12), noise(p * 0.018 - time * 0.12 + 9.0)) - 0.5;
    float woken = texture2D(stir, (p + wind * 46.0) / size).r;
    float ring = length(p - pulse.xy) - pulse.z * 760.0;
    woken += 0.9 * exp(-ring * ring / 7000.0) * exp(-pulse.z * 1.2);
    water += (blue * 0.42 + cyan * 0.10) * woken * (0.4 + 0.9 * noise(p * 0.03 + wind * 2.0));

    vec2 dots = plankton(p, 19.0, 1.0) + plankton(p + 7.0, 34.0, 5.0) + plankton(p + 19.0, 57.0, 9.0);
    water += mix(cyan, vec3(0.75, 0.97, 1.0), 0.4) * (dots.x * (0.75 * exp(-depth / 150.0) + 0.10) * (0.5 + alive) + dots.y * woken * 1.5);

    color = mix(air, water, smoothstep(-0.8, 0.8, d));
    color += cyan * exp(-d * d / 1.5) * (0.30 + 1.15 * alive);
    color += blue * exp(-abs(d) / 7.0) * 0.55 * alive;
  }

  color = 1.0 - exp(-1.35 * color);
  // a little grain hides the steps between dark tones
  color += (hash(gl_FragCoord.xy + fract(time)) - 0.5) / 160.0;
  gl_FragColor = vec4(color, 1.0);
}`;

function connect(canvas) {
    const gl = canvas.getContext("webgl", { alpha: false, antialias: false, powerPreference: "low-power" });
    if (!gl) return null;
    const program = gl.createProgram();
    [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]].forEach(([type, source]) => {
        const shader = gl.createShader(type);
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        gl.attachShader(program, shader);
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost()) console.error(gl.getShaderInfoLog(shader));
    });
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
    gl.useProgram(program);

    // one triangle that covers the whole canvas
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(gl.getAttribLocation(program, "corner"));
    gl.vertexAttribPointer(gl.getAttribLocation(program, "corner"), 2, gl.FLOAT, false, 0, 0);

    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER].forEach((name) => gl.texParameteri(gl.TEXTURE_2D, name, gl.LINEAR));
    [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach((name) => gl.texParameteri(gl.TEXTURE_2D, name, gl.CLAMP_TO_EDGE));
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);

    const places = {};
    return {
        gl,
        set(name, ...values) {
            places[name] ??= gl.getUniformLocation(program, name);
            gl[`uniform${values.length}f`](places[name], ...values);
        },
        setLevels(values) {
            places.levels ??= gl.getUniformLocation(program, "levels");
            gl.uniform1fv(places.levels, values);
        }
    };
}

export function createTide(stage, days, mark) {
    const canvas = stage.querySelector("canvas");
    const light = new Float32Array(COLUMNS * ROWS);
    const bytes = new Uint8Array(COLUMNS * ROWS);
    const pointer = { x: 0, y: 0, isKnown: false };

    let sea = connect(canvas);
    let width = 0;
    let height = 0;
    let base = 0;
    let rise = 0;
    let left = 0;
    let column = 0;
    let scale = 1;
    let levels = new Float32Array(7);
    let shown = new Float32Array(7);
    let target = 0;
    let position = 0;
    let time = 0;
    let splash = { x: 0, age: 9, power: 0 };
    let pulse = { x: 0, y: 0, age: 9 };
    let lastMark = null;
    let frame = 0;
    let last = 0;
    let isVisible = false;
    let isReady = false;
    let slow = 0;

    function getBusy(x) {
        const at = (x - left) / column - 0.5;
        return shown.reduce((sum, level, index) => sum + level * (0.5 + 0.5 * Math.cos(Math.PI * clamp(Math.abs(at - index), 0, 1))), 0);
    }

    function getSurface(x) {
        const ripple = 4 * Math.sin(x * 0.011 + time * 0.55) + 2.6 * Math.sin(x * 0.023 - time * 0.8 + 1.3) + 1.3 * Math.sin(x * 0.051 + time * 1.35);
        const away = Math.abs(x - splash.x) - splash.age * 300;
        const ring = splash.power * Math.exp(-splash.age * 2) * 12 * Math.cos(away * 0.06) * Math.exp(-away * away / 4000);
        return base - rise * getBusy(x) + ripple + ring;
    }

    function wake(x, y, power, radius = 30) {
        const cellX = width / COLUMNS;
        const cellY = height / ROWS;
        const [fromX, toX] = [x - radius * 2, x + radius * 2].map((value) => clamp(Math.floor(value / cellX), 0, COLUMNS - 1));
        const [fromY, toY] = [y - radius * 2, y + radius * 2].map((value) => clamp(Math.floor(value / cellY), 0, ROWS - 1));
        for (let row = fromY; row <= toY; row += 1) {
            for (let cell = fromX; cell <= toX; cell += 1) {
                const far = ((cell + 0.5) * cellX - x) ** 2 + ((row + 0.5) * cellY - y) ** 2;
                const at = row * COLUMNS + cell;
                light[at] = Math.min(1, light[at] + power * Math.exp(-far / (radius * radius)));
            }
        }
    }

    function draw(elapsed) {
        const markX = left + (position + 0.5) * column;
        const markY = getSurface(markX);
        const tilt = Math.atan2(getSurface(markX + 14) - getSurface(markX - 14), 28);
        mark.style.transform = `translate(${markX}px, ${markY}px) rotate(${tilt}rad)`;
        if (lastMark !== null && Math.abs(markX - lastMark) > 0.4) wake(markX, markY + 16, Math.min(0.5, Math.abs(markX - lastMark) / 40), 34);
        lastMark = markX;
        if (!sea) return;

        const fade = Math.exp(-elapsed / 1000);
        for (let index = 0; index < light.length; index += 1) {
            light[index] *= fade;
            bytes[index] = light[index] * 255;
        }
        const { gl, set, setLevels } = sea;
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, COLUMNS, ROWS, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, bytes);
        set("size", width, height);
        set("scale", scale);
        set("time", time);
        set("base", base);
        set("rise", rise);
        set("grid", left, column);
        setLevels(shown);
        set("mark", markX, markY, 1);
        set("splash", splash.x, splash.age, splash.power);
        set("pulse", pulse.x, pulse.y, pulse.age);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    function step(now) {
        frame = 0;
        // Screens above 72 pictures a second would only cost battery here.
        if (now - last < 12) {
            run();
            return;
        }
        const elapsed = Math.min(now - last, 50);
        // A weak graphics chip gets fewer pixels instead of fewer frames.
        slow = now - last > 24 ? slow + 1 : Math.max(0, slow - 0.5);
        last = now;
        if (slow > 40 && scale > 0.6) {
            slow = 0;
            scale *= 0.75;
            fit();
        }
        time += elapsed / 1000;
        splash.age += elapsed / 1000;
        pulse.age += elapsed / 1000;

        // Each frame covers part of what is left, so a new day can take over at any moment without a jump.
        const part = 1 - Math.exp(-elapsed / 170);
        position += (target - position) * part;
        shown.forEach((level, index) => { shown[index] = level + (levels[index] - level) * part; });
        draw(elapsed);
        run();
    }

    function run() {
        if (frame || !width || !isReady || !isVisible || reducedMotion.matches) return;
        frame = window.requestAnimationFrame(step);
    }

    function fit() {
        canvas.width = Math.round(width * scale);
        canvas.height = Math.round(height * scale);
        sea?.gl.viewport(0, 0, canvas.width, canvas.height);
    }

    function measure() {
        if (!stage.clientWidth) return; // the page lies in a tab that is not shown
        const box = stage.getBoundingClientRect();
        const daysBox = days.getBoundingClientRect();
        width = stage.clientWidth;
        height = stage.clientHeight;
        left = daysBox.left - box.left;
        column = daysBox.width / 7;
        base = daysBox.top - box.top;
        rise = width < 640 ? 34 : 72;
        scale = Math.min(window.devicePixelRatio || 1, 1.5);
        fit();
        if (isReady) draw(0);
    }

    new ResizeObserver(measure).observe(stage);
    new IntersectionObserver(([entry]) => {
        isVisible = entry.isIntersecting;
        last = performance.now();
        run();
    }).observe(stage);
    canvas.addEventListener("webglcontextlost", (event) => {
        event.preventDefault();
        sea = null;
    });
    canvas.addEventListener("webglcontextrestored", () => {
        sea = connect(canvas);
        measure();
    });
    // The page lies on top of the sea, so the pointer is followed on what holds both.
    stage.parentElement.addEventListener("pointermove", (event) => {
        const box = stage.getBoundingClientRect();
        const x = event.clientX - box.left;
        const y = event.clientY - box.top;
        const way = Math.hypot(x - pointer.x, y - pointer.y);
        if (pointer.isKnown && way < 400) {
            const steps = Math.ceil(way / 12);
            for (let index = 1; index <= steps; index += 1) {
                const at = index / steps;
                const [stepX, stepY] = [pointer.x + (x - pointer.x) * at, pointer.y + (y - pointer.y) * at];
                if (stepY > getSurface(stepX)) wake(stepX, stepY, 0.16);
            }
        }
        Object.assign(pointer, { x, y, isKnown: true });
    }, { passive: true });

    return {
        // levels: seven numbers from 0 (free) to 1 (full). day: the column the mark floats on, from 0.
        show(nextLevels, day) {
            levels = Float32Array.from(nextLevels);
            target = day;
            if (!width) measure();
            if (!isReady) position = target;
            isReady = true;
            if (reducedMotion.matches || document.hidden) {
                shown = Float32Array.from(levels);
                position = target;
                draw(0);
            }
            run();
        },
        // something breaks through the surface at x, in pixels from the left of the stage
        splash(x) {
            splash = { x, age: 0, power: 1 };
            for (let step = 0; step < 5; step += 1) wake(x + (step - 2) * 14, getSurface(x) + 12 + step * 5, 0.8, 26);
        },
        // one ring of light travels from the mark through the whole sea
        celebrate() {
            const x = left + (position + 0.5) * column;
            pulse = { x, y: getSurface(x), age: 0 };
            splash = { x, age: 0, power: 1.4 };
        }
    };
}
