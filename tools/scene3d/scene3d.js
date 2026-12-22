/*
 * Scroll-driven 3D background (three.js)
 * ------------------------------------------------------------------
 * One fixed WebGL canvas behind the page. ~2400 points morph between
 * a shape per section as you scroll; the camera drifts with scroll
 * and mouse. Single draw call, morph done on the GPU.
 *
 * Built with three@0.170.0 + esbuild@0.24.0 (npm i three@0.170.0 esbuild@0.24.0).
 * Build:  npx esbuild tools/scene3d/scene3d.js --bundle --minify --format=esm \
 *           --outfile=assets/js/scene3d.min.js
 */
import {
  WebGLRenderer, Scene, PerspectiveCamera, BufferGeometry, BufferAttribute,
  ShaderMaterial, Points, AdditiveBlending, NormalBlending, Vector3,
} from "three";

export function start({ canvas, reduced = false }) {
  const N = innerWidth < 700 ? 1400 : 2400;
  const TAU = Math.PI * 2;
  const rnd = (a = 1) => (Math.random() * 2 - 1) * a;

  /* ---------- one shape per section (same order as <main> sections) ---------- */
  const fib = (i, n, r) => {            // even points on a sphere
    const y = 1 - (i / (n - 1)) * 2, rad = Math.sqrt(1 - y * y), th = i * 2.39996;
    return [Math.cos(th) * rad * r, y * r, Math.sin(th) * rad * r];
  };
  const SHAPES = {
    hero:         (i) => { const p = fib(i, N, 2.3); const j = 0.04; return [p[0] + rnd(j), p[1] + rnd(j), p[2] + rnd(j)]; },
    showreel:     (i) => { const u = (i / N) * TAU * 7, v = Math.random() * TAU, R = 2.2, r = 0.35;          // torus = film reel
                           return [(R + r * Math.cos(v)) * Math.cos(u), r * Math.sin(v) * 1.4, (R + r * Math.cos(v)) * Math.sin(u)]; },
    about:        (i) => { const t = i / N, a = t * TAU * 4, s = i % 2 ? Math.PI : 0, rr = 1.1;              // double helix
                           return i % 7 === 0 ? [rnd(0.9) * Math.cos(a), (t - 0.5) * 6, rnd(0.9) * Math.sin(a)]
                                              : [Math.cos(a + s) * rr, (t - 0.5) * 6, Math.sin(a + s) * rr]; },
    experience:   (i) => { const t = i / N, a = t * TAU * 3; const r = 0.4 + t * 2;                           // rising spiral = timeline
                           return [Math.cos(a) * r + rnd(0.06), (t - 0.5) * 5, Math.sin(a) * r + rnd(0.06)]; },
    projects:     (i) => { const c = i % 6, cx = ((c % 3) - 1) * 1.9, cy = (Math.floor(c / 3) - 0.5) * 1.9;   // 6 cubes
                           const f = Math.floor(Math.random() * 3), s = 0.55, q = [rnd(s), rnd(s), rnd(s)]; q[f] = Math.sign(q[f] || 1) * s;
                           return [cx + q[0], cy + q[1], q[2]]; },
    skills:       (i) => { const arm = i % 4, t = Math.pow(Math.random(), 0.7), a = arm * TAU / 4 + t * 4.2;   // galaxy
                           const r = 0.2 + t * 3; return [Math.cos(a) * r + rnd(0.18), rnd(0.22) * (1 - t), Math.sin(a) * r + rnd(0.18)]; },
    cv:           (i) => { const w = 2.1, h = 2.9;                                                            // paper sheet with text lines
                           if (i % 3 === 0) { const e = Math.random() * 2 * (w + h); const x = e < w ? e : e < w + h ? w : e < 2 * w + h ? 2 * w + h - e : 0;
                             const y = e < w ? 0 : e < w + h ? e - w : e < 2 * w + h ? h : 2 * (w + h) - e; return [x - w / 2, y - h / 2, 0]; }
                           const line = Math.floor(Math.random() * 11), len = line % 3 === 2 ? 0.55 : 0.85;
                           return [-w / 2 + 0.25 + Math.random() * (w - 0.5) * len, h / 2 - 0.45 - line * 0.22, rnd(0.02)]; },
    testimonials: (i) => { const ring = i % 3, r = 0.9 + ring * 0.75, a = Math.random() * TAU;               // speech rings
                           return [Math.cos(a) * r, Math.sin(a) * r * 0.62 + ring * 0.08, rnd(0.08) + ring * 0.3]; },
    gallery:      (i) => { const g = Math.ceil(Math.sqrt(N)), x = (i % g) / g * 6 - 3, z = Math.floor(i / g) / g * 6 - 3;  // wave plane
                           return [x, Math.sin(x * 1.6) * 0.35 + Math.cos(z * 1.3) * 0.35, z]; },
    contact:      (i) => { const t = (i / N) * TAU, p = 2, q = 3, r = 1.5 + 0.55 * Math.cos(q * t);           // torus knot
                           return [r * Math.cos(p * t) + rnd(0.05), r * Math.sin(p * t) + rnd(0.05), 0.55 * Math.sin(q * t) + rnd(0.05)]; },
  };
  // where each shape sits on screen (x offset), keeps text readable
  const PLACE = { hero: 2.15, showreel: 0, about: 2.4, experience: 2.6, projects: 0, skills: 0, cv: -2.4, testimonials: 0, gallery: 0, contact: 2.4 };

  const sections = [...document.querySelectorAll("main > section")];
  const keys = sections.map((s) => (SHAPES[s.id] ? s.id : "skills"));
  const build = (key) => { const f = SHAPES[key], a = new Float32Array(N * 3); for (let i = 0; i < N; i++) a.set(f(i), i * 3); return a; };
  const cache = new Map();
  const shape = (k) => { if (!cache.has(k)) cache.set(k, build(k)); return cache.get(k); };

  /* ---------- geometry + GPU morph ---------- */
  const geo = new BufferGeometry();
  const from = new BufferAttribute(shape(keys[0]).slice(), 3);
  const to = new BufferAttribute(shape(keys[1] || keys[0]).slice(), 3);
  geo.setAttribute("position", from);          // used for bounding sphere only
  geo.setAttribute("aFrom", from);
  geo.setAttribute("aTo", to);
  const seed = new Float32Array(N), tint = new Float32Array(N);
  for (let i = 0; i < N; i++) { seed[i] = Math.random(); tint[i] = Math.random(); }
  geo.setAttribute("aSeed", new BufferAttribute(seed, 1));
  geo.setAttribute("aTint", new BufferAttribute(tint, 1));
  geo.boundingSphere = null;

  const mat = new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending,
    uniforms: {
      uMix: { value: 0 }, uTime: { value: 0 }, uSize: { value: 4.6 },
      uPR: { value: 1 }, uAlpha: { value: 0.75 },
      uC1: { value: new Vector3(1, 0.23, 0.28) }, uC2: { value: new Vector3(1, 0.54, 0.24) }, uC3: { value: new Vector3(1, 1, 1) },
    },
    vertexShader: /* glsl */`
      attribute vec3 aFrom; attribute vec3 aTo; attribute float aSeed; attribute float aTint;
      uniform float uMix, uTime, uSize, uPR;
      varying float vTint; varying float vFade;
      void main() {
        // each point travels on its own schedule -> organic morph
        float m = smoothstep(0.0, 1.0, clamp((uMix - aSeed * 0.35) / 0.65, 0.0, 1.0));
        vec3 p = mix(aFrom, aTo, m);
        // swirl a little while in transit
        float lift = sin(m * 3.14159) * (0.6 + aSeed);
        p += vec3(sin(aSeed * 40.0), cos(aSeed * 31.0), sin(aSeed * 23.0)) * lift * 0.35;
        p += vec3(sin(uTime * 0.6 + aSeed * 20.0), cos(uTime * 0.5 + aSeed * 17.0), 0.0) * 0.03;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = uSize * uPR * (0.6 + aSeed) * (7.0 / -mv.z);
        gl_Position = projectionMatrix * mv;
        vTint = aTint; vFade = clamp(1.4 - (-mv.z - 6.0) * 0.12, 0.25, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uC1, uC2, uC3; uniform float uAlpha;
      varying float vTint; varying float vFade;
      void main() {
        vec2 c = gl_PointCoord - 0.5; float d = length(c);
        if (d > 0.5) discard;
        float a = smoothstep(0.5, 0.0, d);
        vec3 col = vTint < 0.55 ? uC1 : (vTint < 0.8 ? uC2 : uC3);
        gl_FragColor = vec4(col, a * uAlpha * vFade);
      }`,
  });
  const points = new Points(geo, mat);
  points.frustumCulled = false;

  const scene = new Scene();
  scene.add(points);
  const camera = new PerspectiveCamera(45, 1, 0.1, 100);
  camera.position.set(0, 0, 9);

  const renderer = new WebGLRenderer({ canvas, antialias: false, alpha: true, powerPreference: "low-power" });
  renderer.setClearColor(0x000000, 0);

  /* ---------- theme colours ---------- */
  let baseAlpha = 0.85;
  const readTheme = () => {
    const cs = getComputedStyle(document.documentElement);
    const rgb = (v, d) => (cs.getPropertyValue(v).trim() || d).split(/\s+/).map((n) => +n / 255);
    mat.uniforms.uC1.value.set(...rgb("--accent-rgb", "255 59 71"));
    mat.uniforms.uC2.value.set(...rgb("--accent-2-rgb", "255 138 61"));
    mat.uniforms.uC3.value.set(...rgb("--fg-rgb", "255 255 255"));
    const light = document.documentElement.dataset.theme === "light";
    mat.blending = light ? NormalBlending : AdditiveBlending;   // additive glow vanishes on white
    baseAlpha = light ? 0.6 : 0.85;
    mat.uniforms.uAlpha.value = baseAlpha * (innerWidth < 760 ? 0.5 : 1);
    mat.needsUpdate = true;
  };
  readTheme();
  document.addEventListener("themechange", readTheme);

  /* ---------- size ---------- */
  let mobile = false;
  // adaptive quality: render scale steps down if the device can't keep up
  const QUALITY = [1, 0.75, 0.55];
  let q = 0, lite = false;
  const resize = () => {
    const w = innerWidth, h = innerHeight;
    mobile = w < 760;
    const pr = Math.min(devicePixelRatio || 1, 1.25) * QUALITY[q];
    renderer.setPixelRatio(pr);
    renderer.setSize(w, h, false);
    mat.uniforms.uPR.value = pr;
    mat.uniforms.uSize.value = mobile ? 3.6 : 4.6;
    mat.uniforms.uAlpha.value = baseAlpha * (mobile ? 0.5 : 1);   // calmer behind text on phones
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  resize();
  addEventListener("resize", () => { clearTimeout(resize.t); resize.t = setTimeout(resize, 150); });

  /* ---------- scroll -> section progress ---------- */
  let tops = [];
  const measure = () => { tops = sections.map((s) => s.getBoundingClientRect().top + scrollY); };
  measure();
  addEventListener("resize", measure);
  addEventListener("load", measure);
  setTimeout(measure, 1500);

  const progress = () => {               // continuous section index, e.g. 2.4
    const y = scrollY + innerHeight * 0.45;
    let i = 0;
    while (i < tops.length - 1 && y >= tops[i + 1]) i++;
    const start = tops[i], end = tops[i + 1] ?? start + innerHeight;
    // morph happens in the last 45% of a section, so each shape holds while you read
    const t = Math.min(1, Math.max(0, (y - start) / Math.max(1, end - start)));
    return i + Math.max(0, (t - 0.55) / 0.45);
  };

  let pair = -1;                          // which (from,to) pair is loaded on the GPU
  const loadPair = (i) => {
    if (i === pair) return;
    pair = i;
    from.array.set(shape(keys[i]));
    to.array.set(shape(keys[Math.min(i + 1, keys.length - 1)]));
    from.needsUpdate = true; to.needsUpdate = true;
  };

  /* ---------- mouse ---------- */
  const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  addEventListener("pointermove", (e) => { mouse.tx = e.clientX / innerWidth - 0.5; mouse.ty = e.clientY / innerHeight - 0.5; }, { passive: true });

  /* ---------- loop (capped, paused when hidden) ---------- */
  let raf = 0, last = 0, active = 0, cur = progress(), offX = PLACE[keys[0]] ?? 0;
  addEventListener("scroll", () => { active = performance.now(); wake(); }, { passive: true });
  addEventListener("pointermove", () => { active = performance.now(); }, { passive: true });

  // frame-time watchdog: sample real rAF gaps, step quality down when slow
  let prevRaf = 0, gaps = 0, gapSum = 0;
  const bootAt = performance.now();
  const watchdog = (now) => {
    if (prevRaf) { gapSum += now - prevRaf; gaps++; }
    prevRaf = now;
    if (gaps < 45 || now - bootAt < 1500) return;
    const avg = gapSum / gaps; gaps = 0; gapSum = 0;
    if (avg > 26) {                                    // below ~38fps
      if (q < QUALITY.length - 1) { q++; resize(); }
      else lite = true;                                 // last resort: no idle drift, draw only when needed
    }
  };

  const frame = (now) => {
    raf = 0;
    if (document.hidden) { prevRaf = 0; return; }
    raf = requestAnimationFrame(frame);
    watchdog(now);
    const busy = now - active < 1200;
    if (now - last < (busy ? 15 : 40)) return;   // ~60fps while you interact, ~25fps at rest
    const dt = Math.min(0.1, (now - last) / 1000); last = now;

    const target = progress();
    cur += (target - cur) * (reduced ? 1 : Math.min(1, dt * 6));
    const i = Math.min(keys.length - 1, Math.floor(cur));
    loadPair(i);
    const m = cur - i;
    mat.uniforms.uMix.value = m;
    if (!reduced) mat.uniforms.uTime.value = now / 1000;

    const kA = keys[i], kB = keys[Math.min(i + 1, keys.length - 1)];
    const x = mobile ? 0 : (PLACE[kA] ?? 0) * (1 - m) + (PLACE[kB] ?? 0) * m;
    offX += (x - offX) * Math.min(1, dt * 5);
    points.position.x = offX;

    mouse.x += (mouse.tx - mouse.x) * Math.min(1, dt * 3);
    mouse.y += (mouse.ty - mouse.y) * Math.min(1, dt * 3);
    points.rotation.y = (reduced ? 0 : now / 1000 * 0.06) + cur * 0.9 + mouse.x * 0.5;
    points.rotation.x = 0.25 + Math.sin(cur * 1.3) * 0.25 + mouse.y * 0.3;
    camera.position.z = (mobile ? 11 : 9) - Math.sin(m * Math.PI) * 0.8;

    renderer.render(scene, camera);
    // reduced motion / lite mode: stop drawing once things settle; scrolling wakes it again
    if ((reduced || lite) && !busy && Math.abs(target - cur) < 0.002) { cancelAnimationFrame(raf); raf = 0; prevRaf = 0; }
  };
  const wake = () => { if (!raf && !document.hidden) raf = requestAnimationFrame(frame); };
  document.addEventListener("visibilitychange", wake);
  document.addEventListener("themechange", wake);
  addEventListener("resize", wake);
  wake();
  canvas.classList.add("ready");
  return { renderer };
}
