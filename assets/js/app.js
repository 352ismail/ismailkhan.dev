/* ismail.dev — makes the page feel alive */
(() => {
  "use strict";
  const SCRIPT_URL = document.currentScript?.src || location.href;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  // set in <head>: follows the OS setting unless the visitor picked Full/Reduced in the theme panel
  const reduced = document.documentElement.classList.contains("reduce-motion");
  const finePointer = matchMedia("(pointer: fine)").matches;

  /* ---------- split hero name into letters ---------- */
  $$(".split").forEach((el) => {
    const text = el.dataset.text || el.textContent;
    el.setAttribute("aria-label", text);
    el.innerHTML = [...text]
      .map((c, i) => c === " " ? " " : `<span class="ch" aria-hidden="true" style="animation-delay:${0.25 + i * 0.045}s">${c}</span>`)
      .join("");
  });

  /* ---------- split section headings into words ---------- */
  $$("h2.words").forEach((h) => {
    let n = 0;
    const wrap = (node) => {
      [...node.childNodes].forEach((c) => {
        if (c.nodeType === 3) {
          const frag = document.createDocumentFragment();
          c.textContent.split(/(\s+)/).forEach((w) => {
            if (!w) return;
            if (/^\s+$/.test(w)) { frag.append(w); return; }
            const sp = document.createElement("span");
            sp.className = "w"; sp.style.setProperty("--wi", n++); sp.textContent = w;
            frag.append(sp);
          });
          c.replaceWith(frag);
        } else if (c.nodeType === 1) { c.classList.add("w"); c.style.setProperty("--wi", n++); }
      });
    };
    wrap(h);
  });

  /* ---------- stagger chips inside skill cards ---------- */
  $$(".chips").forEach((c) => [...c.children].forEach((ch, i) => ch.style.setProperty("--ci", i)));

  /* ---------- typed roles ---------- */
  const typedEl = $("#typed");
  const roles = [
    "multi-agent AI systems",
    "production RAG pipelines",
    "MCP-connected agents",
    "multi-tenant platforms",
    "ASP.NET Core & FastAPI backends",
    "evals, tracing & guardrails",
  ];
  if (typedEl && !reduced) {
    let r = 0, i = roles[0].length, del = true;
    const tick = () => {
      const word = roles[r];
      i += del ? -1 : 1;
      typedEl.textContent = word.slice(0, i);
      let wait = del ? 28 : 55;
      if (!del && i === word.length) { del = true; wait = 1900; }
      else if (del && i === 0) { del = false; r = (r + 1) % roles.length; wait = 300; }
      setTimeout(tick, wait);
    };
    setTimeout(tick, 2200);
  }

  /* ---------- hero agent-graph canvas ---------- */
  const cv = $("#agentGraph");
    // canvas colours follow the active theme
    const C = { fg: "255 255 255", ac: "255 59 71", line: 0.09, node: 0.35 };
    const readColors = () => {
      const cs = getComputedStyle(document.documentElement);
      C.fg = cs.getPropertyValue("--fg-rgb").trim() || C.fg;
      C.ac = cs.getPropertyValue("--accent-rgb").trim() || C.ac;
      const light = document.documentElement.dataset.theme === "light";
      C.line = light ? 0.14 : 0.09; C.node = light ? 0.4 : 0.35;
    };
    readColors();
    document.addEventListener("themechange", readColors);
  if (cv && !reduced) {
    // perf: ≤42 nodes, ≤1.5x DPR, 30fps cap, batched line strokes, fully stopped when off-screen / tab hidden
    const ctx = cv.getContext("2d", { alpha: true });
    let W, H, nodes = [], packets = [], mouse = { x: -999, y: -999 }, inView = true, raf = 0, last = 0;
    const LINK = 140, LINK2 = LINK * LINK, BUCKETS = 4, FRAME_MS = 1000 / 30;
    const resize = () => {
      const dpr = Math.min(devicePixelRatio || 1, 1.5);
      W = cv.clientWidth; H = cv.clientHeight;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = Math.max(14, Math.min(42, Math.floor((W * H) / 30000)));
      nodes = Array.from({ length: n }, () => ({
        x: Math.random() * W, y: Math.random() * H,
        vx: (Math.random() - 0.5) * 0.5, vy: (Math.random() - 0.5) * 0.5,
        r: Math.random() * 1.6 + 0.8, hub: Math.random() < 0.12,
      }));
      packets = [];
    };
    const paths = Array.from({ length: BUCKETS }, () => []);
    const draw = (t) => {
      raf = 0;
      if (!inView || document.hidden) return;
      raf = requestAnimationFrame(draw);
      if (t - last < FRAME_MS) return;
      last = t;
      ctx.clearRect(0, 0, W, H);
      for (const n of nodes) {
        n.x += n.vx; n.y += n.vy;
        if (n.x < 0 || n.x > W) n.vx *= -1;
        if (n.y < 0 || n.y > H) n.vy *= -1;
        const dx = n.x - mouse.x, dy = n.y - mouse.y, d2 = dx * dx + dy * dy;
        if (d2 < 14400) { const d = Math.sqrt(d2) || 1; n.x += dx / d * 1.2; n.y += dy / d * 1.2; }
      }
      for (const b of paths) b.length = 0;
      for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i];
        for (let j = i + 1; j < nodes.length; j++) {
          const b = nodes[j], dx = a.x - b.x, dy = a.y - b.y, d2 = dx * dx + dy * dy;
          if (d2 < LINK2) {
            const k = Math.min(BUCKETS - 1, Math.floor((d2 / LINK2) * BUCKETS));
            paths[k].push(a.x, a.y, b.x, b.y);
            if (packets.length < 14 && Math.random() < 0.0015) packets.push({ a, b, t: 0 });
          }
        }
      }
      ctx.lineWidth = 1;
      for (let k = 0; k < BUCKETS; k++) {
        const seg = paths[k];
        if (!seg.length) continue;
        ctx.strokeStyle = `rgb(${C.fg} / ${((1 - (k + 0.5) / BUCKETS) * C.line).toFixed(3)})`;
        ctx.beginPath();
        for (let q = 0; q < seg.length; q += 4) { ctx.moveTo(seg[q], seg[q + 1]); ctx.lineTo(seg[q + 2], seg[q + 3]); }
        ctx.stroke();
      }
      ctx.fillStyle = `rgb(${C.ac} / .9)`;
      packets = packets.filter((p) => {
        p.t += 0.024;
        const dx = p.a.x - p.b.x, dy = p.a.y - p.b.y;
        if (p.t >= 1 || dx * dx + dy * dy > LINK2) return false;
        const x = p.a.x - dx * p.t, y = p.a.y - dy * p.t;
        ctx.globalAlpha = 0.25; ctx.beginPath(); ctx.arc(x, y, 6, 0, 6.2832); ctx.fill();
        ctx.globalAlpha = 1; ctx.beginPath(); ctx.arc(x, y, 2.4, 0, 6.2832); ctx.fill();
        return true;
      });
      ctx.fillStyle = `rgb(${C.fg} / ${C.node})`;
      ctx.beginPath();
      for (const n of nodes) if (!n.hub) { ctx.moveTo(n.x + n.r, n.y); ctx.arc(n.x, n.y, n.r, 0, 6.2832); }
      ctx.fill();
      ctx.fillStyle = `rgb(${C.ac} / .85)`;
      ctx.beginPath();
      for (const n of nodes) if (n.hub) { ctx.moveTo(n.x + n.r + 1.5, n.y); ctx.arc(n.x, n.y, n.r + 1.5, 0, 6.2832); }
      ctx.fill();
    };
    const start = () => { if (!raf && inView && !document.hidden) raf = requestAnimationFrame(draw); };
    resize(); start();
    addEventListener("resize", () => { clearTimeout(resize.t); resize.t = setTimeout(resize, 200); });
    const host = cv.parentElement;
    host.addEventListener("pointermove", (e) => { const r = cv.getBoundingClientRect(); mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top; }, { passive: true });
    host.addEventListener("pointerleave", () => { mouse.x = mouse.y = -999; });
    new IntersectionObserver(([e]) => { inView = e.isIntersecting; start(); }).observe(cv);
    document.addEventListener("scene3d-ready", () => { inView = false; cv.style.display = "none"; });
    document.addEventListener("visibilitychange", start);
  }

  /* ---------- reveal on scroll + counters ---------- */
  const countUp = (el) => {
    const end = +el.dataset.count, dur = 1400, t0 = performance.now();
    const step = (t) => {
      const p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(end * e);
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  const scoreUp = (el) => {
    const end = +el.dataset.score; let v = 0;
    const id = setInterval(() => { v += 2; el.textContent = Math.min(v, end); if (v >= end) clearInterval(id); }, 24);
  };
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      e.target.classList.add("in");
      $$("[data-count]", e.target).forEach(countUp);
      $$("[data-score]", e.target).forEach(scoreUp);
      io.unobserve(e.target);
    });
  }, { threshold: 0.14, rootMargin: "0px 0px -40px 0px" });
  // stagger siblings
  $$(".reveal").forEach((el) => {
    const sibs = [...el.parentElement.children].filter((c) => c.classList.contains("reveal"));
    const idx = sibs.indexOf(el);
    if (idx > 0) el.style.setProperty("--d", `${Math.min(idx, 6) * 0.08}s`);
    io.observe(el);
  });

  /* ---------- scroll: progress bar, nav hide, timeline fill, active link ---------- */
  const bar = $(".scroll-progress"), nav = $("#nav"), fill = $(".timeline-fill"), tl = $("#timeline");
  const links = $$(".nav-links a"), sections = links.map((a) => $(a.getAttribute("href")));
  let lastY = 0, ticking = false;
  const onScroll = () => {
    const y = scrollY, max = document.documentElement.scrollHeight - innerHeight;
    bar.style.transform = `scaleX(${max > 0 ? y / max : 0})`;
    nav.classList.toggle("hidden", y > lastY && y > 400 && !nav.classList.contains("open"));
    lastY = y;
    if (tl && fill) {
      const r = tl.getBoundingClientRect();
      const p = Math.min(1, Math.max(0, (innerHeight * 0.6 - r.top) / r.height));
      fill.style.height = `${p * 100}%`;
    }
    let cur = -1;
    sections.forEach((s, i) => { if (s && s.getBoundingClientRect().top < innerHeight * 0.4) cur = i; });
    links.forEach((a, i) => a.classList.toggle("active", i === cur));
    ticking = false;
  };
  addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  onScroll();

  /* ---------- mobile nav ---------- */
  const toggle = $("#navToggle");
  toggle?.addEventListener("click", () => {
    const open = nav.classList.toggle("open");
    toggle.setAttribute("aria-expanded", open);
  });
  links.forEach((a) => a.addEventListener("click", () => { nav.classList.remove("open"); toggle?.setAttribute("aria-expanded", "false"); }));

  /* ---------- pointer effects (desktop only) ---------- */
  if (finePointer && !reduced) {
    $$(".magnetic").forEach((b) => {
      b.addEventListener("pointermove", (e) => {
        const r = b.getBoundingClientRect();
        b.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * 0.18}px, ${(e.clientY - r.top - r.height / 2) * 0.28}px)`;
      });
      b.addEventListener("pointerleave", () => (b.style.transform = ""));
    });

    // every card tilts gently toward the cursor and a soft glow follows it
    const TILT = { ".project": 3, ".skill-card": 5, ".stat": 7, ".cred": 3, ".cv-card": 3, ".tl-item": 1.5, ".facts li": 4 };
    Object.entries(TILT).forEach(([sel, deg]) => $$(sel).forEach((c) => {
      if (!c.querySelector(":scope > .spot") && sel !== ".project") {
        const s = document.createElement("span"); s.className = "spot"; s.setAttribute("aria-hidden", "true"); c.prepend(s);
      }
      let raf = 0;
      c.addEventListener("pointermove", (e) => {
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(() => {
          const r = c.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
          c.style.setProperty("--mx", `${x}px`); c.style.setProperty("--my", `${y}px`);
          c.style.transform = `perspective(900px) rotateX(${(y / r.height - 0.5) * -deg}deg) rotateY(${(x / r.width - 0.5) * deg}deg) translateY(-3px)`;
        });
      });
      c.addEventListener("pointerleave", () => { cancelAnimationFrame(raf); c.style.transform = ""; });
    }));

    const p = $("[data-tilt]");
    p?.addEventListener("pointermove", (e) => {
      const r = p.getBoundingClientRect();
      p.style.transform = `perspective(900px) rotateY(${((e.clientX - r.left) / r.width - 0.5) * 10}deg) rotateX(${((e.clientY - r.top) / r.height - 0.5) * -8}deg)`;
    });
    p?.addEventListener("pointerleave", () => (p.style.transform = ""));
  }

  /* ---------- project filters ---------- */
  $$(".filter").forEach((btn) => btn.addEventListener("click", () => {
    $$(".filter").forEach((b) => { b.classList.toggle("active", b === btn); b.setAttribute("aria-selected", b === btn); });
    const f = btn.dataset.filter;
    const cards = $$(".project");
    // FLIP: remember where cards were, filter, then glide them from old to new spots
    const before = new Map(cards.filter((p) => !p.classList.contains("hide")).map((p) => [p, p.getBoundingClientRect()]));
    cards.forEach((p) => p.classList.toggle("hide", !(f === "all" || p.dataset.cat.split(" ").includes(f))));
    cards.filter((p) => !p.classList.contains("hide")).forEach((p, i) => {
      const old = before.get(p), now = p.getBoundingClientRect();
      if (reduced) return;
      if (old) {
        const dx = old.left - now.left, dy = old.top - now.top;
        if (dx || dy) p.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }], { duration: 600, easing: "cubic-bezier(.2,.8,.2,1)" });
      } else {
        p.animate([{ opacity: 0, transform: "translateY(24px) scale(.96)" }, { opacity: 1, transform: "none" }], { duration: 550, delay: i * 60, easing: "cubic-bezier(.2,.8,.2,1)", fill: "backwards" });
      }
    });
  }));

  /* ---------- JSON CV viewer ---------- */
  const tree = $("#jsonTree"), raw = $("#jsonRaw");
  if (tree) {
    const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
    const prim = (v) => {
      if (typeof v === "string") {
        return /^https?:\/\//.test(v)
          ? `<a class="jt-str" href="${esc(v)}" target="_blank" rel="noopener">"${esc(v)}"</a>`
          : `<span class="jt-str">"${esc(v)}"</span>`;
      }
      if (typeof v === "number") return `<span class="jt-num">${v}</span>`;
      if (typeof v === "boolean" || v === null) return `<span class="jt-bool">${v}</span>`;
      return "";
    };
    const node = (key, val, depth, last) => {
      const k = key === null ? "" : `<span class="jt-key">"${esc(key)}"</span><span class="jt-punc">: </span>`;
      const comma = last ? "" : `<span class="jt-punc">,</span>`;
      if (val && typeof val === "object") {
        const isArr = Array.isArray(val), entries = isArr ? val.map((v, i) => [null, v]) : Object.entries(val);
        const [o, c] = isArr ? ["[", "]"] : ["{", "}"];
        const label = isArr ? `${val.length} items` : (val.name || val.title || val.institution || val.language || val.position || `${entries.length} keys`);
        const open = depth < 1 || key === "basics";
        return `<li class="${open ? "open" : ""}"><button class="jt-toggle" type="button">${k}<span class="jt-punc">${o}</span><span class="jt-meta">${esc(label)} …${c}</span></button>
          <ul>${entries.map(([ck, cv], i) => node(ck, cv, depth + 1, i === entries.length - 1)).join("")}</ul><span class="jt-punc">${c}</span>${comma}</li>`;
      }
      return `<li><span class="jt-row">${k}${prim(val)}${comma}</span></li>`;
    };
    fetch("resume.json")
      .then((r) => r.json())
      .then((data) => {
        const text = JSON.stringify(data, null, 2);
        tree.innerHTML = `<ul>${node(null, data, 0, true)}</ul>`;
        raw.textContent = text;
        tree.addEventListener("click", (e) => {
          const t = e.target.closest(".jt-toggle");
          if (!t) return;
          const li = t.parentElement; li.classList.toggle("open");
          if (li.classList.contains("open")) { li.classList.add("flash"); setTimeout(() => li.classList.remove("flash"), 1200); }
        });
        let expanded = false;
        $("#jsonExpand").addEventListener("click", (e) => {
          expanded = !expanded;
          $$("li", tree).forEach((li) => li.querySelector(":scope > ul") && li.classList.toggle("open", expanded || li.parentElement.parentElement === tree));
          e.currentTarget.textContent = expanded ? "Collapse all" : "Expand all";
        });
        $("#jsonCopy").addEventListener("click", async (e) => {
          const b = e.currentTarget;
          try { await navigator.clipboard.writeText(text); b.textContent = "Copied ✓"; }
          catch { b.textContent = "Copy failed"; }
          setTimeout(() => (b.textContent = "Copy"), 1600);
        });
      })
      .catch(() => { tree.innerHTML = `<p class="muted">Couldn't load the JSON here — <a class="accent" href="resume.json">open resume.json</a>.</p>`; });
    $$(".json-tab").forEach((tab) => tab.addEventListener("click", () => {
      $$(".json-tab").forEach((t) => { t.classList.toggle("active", t === tab); t.setAttribute("aria-selected", t === tab); });
      const rawView = tab.dataset.view === "raw";
      raw.hidden = !rawView; tree.hidden = rawView;
      $("#jsonExpand").hidden = rawView;
    }));
  }

  const yr = $("#year"); if (yr) yr.textContent = new Date().getFullYear();

  /* ---------- looping showreel ---------- */
  const video = $("#reelVideo"), frame = $("#reelFrame");
  if (video && frame) {
    const soundBtn = $("#reelSound"), bar = $("#reelProgress");
    new IntersectionObserver(([e]) => {
      if (e.isIntersecting) video.play().catch(() => {});
      else video.pause();
    }, { threshold: 0.25 }).observe(frame);
    video.addEventListener("timeupdate", () => {
      if (video.duration) bar.style.transform = `scaleX(${video.currentTime / video.duration})`;
    });
    soundBtn.addEventListener("click", () => {
      video.muted = !video.muted;
      if (!video.muted) video.play().catch(() => {});
      soundBtn.setAttribute("aria-pressed", String(!video.muted));
      soundBtn.classList.toggle("on", !video.muted);
      $("span", soundBtn).textContent = video.muted ? "Sound off" : "Sound on";
    });
    $("#reelFull").addEventListener("click", () => {
      if (video.requestFullscreen) video.requestFullscreen();
      else if (video.webkitEnterFullscreen) video.webkitEnterFullscreen();
    });
    // scroll-linked zoom: the frame grows into place as you scroll to it
    if (!reduced) {
      const zoom = () => {
        const r = frame.getBoundingClientRect();
        const p = Math.min(1, Math.max(0, (innerHeight - r.top) / (innerHeight * 0.8)));
        frame.style.setProperty("--reel-p", p.toFixed(3));
      };
      let zq = 0;
      addEventListener("scroll", () => { if (!zq) zq = requestAnimationFrame(() => { zq = 0; zoom(); }); }, { passive: true });
      zoom();
    }
  }

  /* ---------- contact form → FormSubmit (no backend needed) ----------
     Messages are posted straight from the browser to formsubmit.co, which
     emails them to the inbox below. The very first message triggers a one-time
     "Activate form" email; until it is clicked, messages are held (not lost).
     After activating, FormSubmit sends a random alias string — put it in
     FORM_INBOX instead of the address to keep the email out of the page source. */
  const FORM_INBOX = "352ismailkhan@gmail.com";
  const FORM_ENDPOINT = `https://formsubmit.co/ajax/${FORM_INBOX}`;
  const form = $("#contactForm"), status = $("#formStatus"), sendBtn = $("#sendBtn");
  const mailtoFallback = (d) =>
    `mailto:352ismailkhan@gmail.com?subject=${encodeURIComponent(d.subject || "Hello from your portfolio")}&body=${encodeURIComponent(`${d.message || ""}\n\n— ${d.name || ""} (${d.email || ""})`)}`;

  form?.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!form.checkValidity()) {
      status.className = "form-status err";
      status.textContent = "Please fill in every field with a valid email.";
      form.querySelector(":invalid")?.focus();
      return;
    }
    const d = Object.fromEntries(new FormData(form));
    if (d._honey) { form.reset(); status.className = "form-status ok"; status.textContent = "✓ Message sent."; return; } // bot

    sendBtn.disabled = true; $(".send-label", sendBtn).textContent = "Sending…";
    status.className = "form-status"; status.textContent = "";
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 15000);
      const res = await fetch(FORM_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          name: d.name,
          email: d.email,
          subject: d.subject,
          message: d.message,
          _subject: `Portfolio message: ${d.subject}`,
          _replyto: d.email,
          _template: "table",
          _captcha: "false",
          _url: location.href,
        }),
        signal: ctrl.signal,
      });
      clearTimeout(timer);
      const out = await res.json().catch(() => ({}));
      const ok = res.ok && out.success !== false && out.success !== "false";
      if (!ok) throw new Error(out.message || `HTTP ${res.status}`);
      status.className = "form-status ok";
      status.textContent = "✓ Message sent — I'll get back to you soon.";
      sendBtn.classList.remove("flying"); void sendBtn.offsetWidth; sendBtn.classList.add("flying");
      form.reset();
    } catch (err) {
      status.className = "form-status err";
      status.innerHTML = `Couldn't send right now. <a href="${mailtoFallback(d)}">Open it in your email app</a> instead — your message is already filled in.`;
    } finally {
      sendBtn.disabled = false; $(".send-label", sendBtn).textContent = "Send message";
    }
  });

  /* ---------- runtime theme switcher ---------- */
  const THEMES = { crimson: "Crimson", light: "Light", ocean: "Ocean", glass: "Glass", emerald: "Emerald", gold: "Gold" };
  const ORDER = Object.keys(THEMES);
  const root = document.documentElement;
  const wrap = $("#themeWrap"), tbtn = $("#themeBtn"), toast = $("#themeToast");
  const metaTheme = $('meta[name="theme-color"]');
  let toastT;

  const markActive = (t) => {
    $$(".theme-opt").forEach((o) => o.setAttribute("aria-pressed", String(o.dataset.themeOpt === t)));
  };
  const commit = (t) => {
    root.setAttribute("data-theme", t);
    try { localStorage.setItem("ik-theme", t); } catch (e) {}
    markActive(t);
    if (metaTheme) metaTheme.setAttribute("content", getComputedStyle(root).getPropertyValue("--bg").trim());
    document.dispatchEvent(new CustomEvent("themechange", { detail: t }));
  };
  const showToast = (t) => {
    if (!toast) return;
    $("span", toast).textContent = `Theme · ${THEMES[t]}`;
    toast.classList.add("show");
    clearTimeout(toastT); toastT = setTimeout(() => toast.classList.remove("show"), 1600);
  };
  const setTheme = (t, x = innerWidth - 60, y = 36) => {
    if (!THEMES[t] || t === root.dataset.theme) return;
    if (!document.startViewTransition || reduced) {
      root.classList.add("theme-fade");
      commit(t);
      setTimeout(() => root.classList.remove("theme-fade"), 550);
    } else {
      const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
      const vt = document.startViewTransition(() => commit(t));
      vt.ready.then(() => {
        root.animate(
          { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
          { duration: 750, easing: "cubic-bezier(.65,0,.35,1)", pseudoElement: "::view-transition-new(root)" }
        );
      }).catch(() => {});
    }
    showToast(t);
  };

  markActive(root.dataset.theme);
  const openPanel = (open) => {
    wrap.classList.toggle("open", open);
    tbtn.setAttribute("aria-expanded", String(open));
  };
  tbtn?.addEventListener("click", (e) => { e.stopPropagation(); openPanel(!wrap.classList.contains("open")); });
  $$(".theme-opt").forEach((o) => o.addEventListener("click", (e) => {
    const r = o.getBoundingClientRect();
    setTheme(o.dataset.themeOpt, e.clientX || r.left + r.width / 2, e.clientY || r.top + r.height / 2);
  }));
  document.addEventListener("click", (e) => { if (wrap && !wrap.contains(e.target)) openPanel(false); });
  addEventListener("keydown", (e) => {
    if (e.key === "Escape") openPanel(false);
    const typing = /input|textarea|select/i.test(document.activeElement?.tagName || "") || document.activeElement?.isContentEditable;
    if (!typing && !e.metaKey && !e.ctrlKey && !e.altKey && (e.key === "t" || e.key === "T")) {
      const next = ORDER[(ORDER.indexOf(root.dataset.theme) + 1) % ORDER.length];
      const b = tbtn.getBoundingClientRect();
      setTheme(next, b.left + b.width / 2, b.top + b.height / 2);
    }
  });
  // follow the OS theme live, but only if the visitor never picked one
  matchMedia("(prefers-color-scheme: light)").addEventListener?.("change", (e) => {
    let saved = null; try { saved = localStorage.getItem("ik-theme"); } catch (err) {}
    if (!saved) commit(e.matches ? "light" : "crimson");
  });

  /* ---------- gallery: lazy Facebook embeds, scaled to fit ---------- */
  const gCards = $$(".g-card");
  if (gCards.length) {
    const fit = () => gCards.forEach((c) => c.style.setProperty("--s", Math.min(1, c.clientWidth / 500).toFixed(4)));
    fit();
    addEventListener("resize", () => { clearTimeout(fit.t); fit.t = setTimeout(fit, 120); });
    const load = (c) => {
      const f = $("iframe", c);
      if (!f || f.src) return;
      f.addEventListener("load", () => c.classList.add("loaded"), { once: true });
      f.src = f.dataset.src;
      setTimeout(() => c.classList.add("loaded"), 8000); // never leave the shimmer forever
    };
    const gio = new IntersectionObserver((es) => es.forEach((e) => {
      if (e.isIntersecting) { load(e.target); gio.unobserve(e.target); }
    }), { rootMargin: "300px 0px" });
    gCards.forEach((c) => gio.observe(c));
  }

  /* =========================================================
     Interactive micro-animations (light: transform/opacity only)
     ========================================================= */

  /* ripple from the click point on buttons */
  document.addEventListener("pointerdown", (e) => {
    const b = e.target.closest(".btn, .filter, .json-btn, .json-tab, .theme-opt, .reel-btn, .theme-btn, .to-top");
    if (!b) return;
    const r = b.getBoundingClientRect(), d = Math.max(r.width, r.height) * 2.2;
    const s = document.createElement("span");
    s.className = "ripple";
    s.style.cssText = `width:${d}px;height:${d}px;left:${e.clientX - r.left - d / 2}px;top:${e.clientY - r.top - d / 2}px`;
    b.append(s);
    s.addEventListener("animationend", () => s.remove());
  });

  /* section labels unscramble when they scroll in */
  const GLYPHS = "!<>-_/[]{}=+*^?#01";
  const scramble = (el) => {
    const final = el.dataset.text || el.textContent;
    el.dataset.text = final;
    let frame = 0;
    const total = 22;
    const step = () => {
      const p = frame / total;
      el.textContent = [...final].map((c, i) => (c === " " || i / final.length < p) ? c : GLYPHS[(Math.random() * GLYPHS.length) | 0]).join("");
      if (++frame <= total) requestAnimationFrame(step); else el.textContent = final;
    };
    step();
  };
  if (!reduced) {
    const sio = new IntersectionObserver((es) => es.forEach((e) => {
      if (e.isIntersecting) { scramble(e.target); sio.unobserve(e.target); }
    }), { threshold: 1 });
    $$(".eyebrow").forEach((el) => sio.observe(el));
    $$(".eyebrow").forEach((el) => el.addEventListener("pointerenter", () => scramble(el)));
  }

  /* timeline: the job you're reading lights up */
  const tio = new IntersectionObserver((es) => es.forEach((e) => e.target.classList.toggle("focus", e.isIntersecting)),
    { rootMargin: "-42% 0px -42% 0px" });
  $$(".tl-item").forEach((el) => tio.observe(el));

  /* nav: a pill glides to the hovered / current link */
  const navLinksEl = $("#navLinks");
  if (navLinksEl && !reduced) {
    const pill = document.createElement("span");
    pill.className = "nav-pill"; pill.setAttribute("aria-hidden", "true");
    navLinksEl.prepend(pill);
    const moveTo = (a) => {
      if (!a || innerWidth <= 1000) { pill.style.opacity = 0; return; }
      pill.style.opacity = 1;
      pill.style.width = `${a.offsetWidth}px`;
      pill.style.transform = `translateX(${a.offsetLeft}px)`;
    };
    const current = () => $(".nav-links a.active");
    $$(".nav-links a").forEach((a) => a.addEventListener("pointerenter", () => moveTo(a)));
    navLinksEl.addEventListener("pointerleave", () => moveTo(current()));
    let pq = 0;
    addEventListener("scroll", () => { if (!pq) pq = requestAnimationFrame(() => { pq = 0; if (!navLinksEl.matches(":hover")) moveTo(current()); }); }, { passive: true });
    addEventListener("resize", () => moveTo(current()));
  }

  /* hero: depth parallax + bouncy letters */
  const heroEl = $("#hero");
  if (heroEl && finePointer && !reduced) {
    let hraf = 0;
    heroEl.addEventListener("pointermove", (e) => {
      cancelAnimationFrame(hraf);
      hraf = requestAnimationFrame(() => {
        const x = e.clientX / innerWidth - 0.5, y = e.clientY / innerHeight - 0.5;
        heroEl.style.setProperty("--px", x.toFixed(3));
        heroEl.style.setProperty("--py", y.toFixed(3));
      });
    });
    heroEl.addEventListener("pointerleave", () => { heroEl.style.setProperty("--px", 0); heroEl.style.setProperty("--py", 0); });
  }
  $$(".hero-name .ch").forEach((ch) => ch.addEventListener("pointerenter", () => {
    if (reduced) return;
    ch.style.animationDelay = "0s";
    ch.classList.remove("boing"); void ch.offsetWidth; ch.classList.add("boing");
  }));
  $$(".hero-name .ch").forEach((ch) => ch.addEventListener("animationend", (e) => {
    if (e.animationName === "rise") ch.classList.add("done");
    if (e.animationName === "boing") ch.classList.remove("boing");
  }));
  // fallback in case animationend is skipped (e.g. background tab)
  setTimeout(() => $$(".hero-name .ch").forEach((ch) => ch.classList.add("done")), 2600);

  /* back-to-top with a progress ring */
  const toTop = document.createElement("a");
  toTop.href = "#top"; toTop.className = "to-top"; toTop.setAttribute("aria-label", "Back to top");
  toTop.innerHTML = '<svg viewBox="0 0 44 44" class="ring" aria-hidden="true"><circle cx="22" cy="22" r="20"/><circle class="prog" cx="22" cy="22" r="20"/></svg><svg viewBox="0 0 24 24" class="arrow" aria-hidden="true"><path d="M12 19V5m0 0-6 6m6-6 6 6"/></svg>';
  document.body.append(toTop);
  const ring = $(".prog", toTop), CIRC = 2 * Math.PI * 20;
  ring.style.strokeDasharray = CIRC;
  const tick = () => {
    const max = document.documentElement.scrollHeight - innerHeight;
    const p = max > 0 ? scrollY / max : 0;
    ring.style.strokeDashoffset = CIRC * (1 - p);
    toTop.classList.toggle("show", scrollY > 700);
  };
  let tq = 0;
  addEventListener("scroll", () => { if (!tq) tq = requestAnimationFrame(() => { tq = 0; tick(); }); }, { passive: true });
  tick();

  /* skill chips: a tiny wave runs through the card when you enter it */
  $$(".skill-card").forEach((card) => card.addEventListener("pointerenter", () => {
    if (reduced) return;
    $$(".chips span", card).forEach((c, i) => {
      c.animate([{ transform: "translateY(0)" }, { transform: "translateY(-4px)" }, { transform: "translateY(0)" }],
        { duration: 420, delay: i * 28, easing: "ease-out" });
    });
  }));

  /* social icons spin a little on hover */
  $$(".socials a").forEach((a) => a.addEventListener("pointerenter", () => {
    if (reduced) return;
    $("svg", a)?.animate([{ transform: "rotate(0)" }, { transform: "rotate(-14deg) scale(1.15)" }, { transform: "rotate(10deg)" }, { transform: "rotate(0)" }], { duration: 500, easing: "ease-out" });
  }));

  /* ---------- motion toggle (Full / Reduced) ---------- */
  const sysReduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const mode = reduced ? "reduced" : "full";
  $$("[data-motion]").forEach((b) => {
    b.setAttribute("aria-checked", String(b.dataset.motion === mode));
    b.addEventListener("click", () => {
      if (b.dataset.motion === mode) return;
      try { localStorage.setItem("ik-motion", b.dataset.motion); } catch (e) {}
      document.documentElement.classList.toggle("reduce-motion", b.dataset.motion === "reduced");
      sessionStorage.setItem("ik-reopen-theme", "1");
      setTimeout(() => location.reload(), 180);
    });
  });
  const note = $("#motionNote");
  if (note) note.hidden = !(sysReduce && reduced);
  // after a motion switch, reopen the panel so the change feels connected
  try {
    if (sessionStorage.getItem("ik-reopen-theme")) {
      sessionStorage.removeItem("ik-reopen-theme");
      setTimeout(() => { wrap?.classList.add("open"); tbtn?.setAttribute("aria-expanded", "true"); showToast && toast && ($("span", toast).textContent = reduced ? "Motion · Reduced" : "Motion · Full", toast.classList.add("show"), setTimeout(() => toast.classList.remove("show"), 1600)); }, 400);
    }
  } catch (e) {}

  /* ---------- section snapping ----------
     When scrolling stops and a section is at least 80% visible but cut
     off, finish the move so the whole section is on screen.
     Below 80% the scroll position is left exactly where it is.
     (For sections taller than the screen, "80% visible" means it fills
     80% of the screen; the glide then lines up its nearer edge.) */
  (() => {
    const SNAP_AT = 0.80;
    const sections = $$("main > section");
    const navEl = $("#nav");
    let snapping = false, pointerDown = false, idleT = 0, lockT = 0, lastY = scrollY;

    const navClear = (sec) => {
      const pad = parseFloat(getComputedStyle(sec).paddingTop) || 0;
      const navBottom = navEl ? Math.max(0, navEl.getBoundingClientRect().bottom) : 0;
      return Math.max(0, navBottom + 12 - pad); // keep the heading clear of the floating nav
    };

    const settle = () => {
      if (snapping) { snapping = false; clearTimeout(lockT); return; } // our own glide just ended
      if (pointerDown || navEl?.classList.contains("open")) return;
      if (/input|textarea|select/i.test(document.activeElement?.tagName || "")) return;
      const vh = innerHeight;
      let best = null;
      for (const sec of sections) {
        const r = sec.getBoundingClientRect();
        if (r.bottom <= 0 || r.top >= vh) continue;               // off screen
        const cutTop = r.top < -2, cutBottom = r.bottom > vh + 2;
        if (!cutTop && !cutBottom) continue;                       // already fully visible
        const visible = Math.min(r.bottom, vh) - Math.max(r.top, 0);
        const frac = visible / Math.min(r.height, vh);
        if (frac < SNAP_AT || frac > 0.995) continue;
        if (!best || frac > best.frac) best = { sec, r, frac, cutTop, cutBottom };
      }
      if (!best) return;
      const { sec, r, cutTop } = best;
      let target;
      if (r.height <= vh) {
        // short section: bring all of it in (top-aligned, below the nav)
        target = scrollY + r.top - navClear(sec);
      } else if (cutTop && r.bottom <= vh) {
        // tall section, we're at its end: line up its bottom edge
        target = scrollY + (r.bottom - vh);
      } else {
        // tall section entering from below: line up its top
        target = scrollY + r.top - navClear(sec);
      }
      const max = document.documentElement.scrollHeight - vh;
      target = Math.round(Math.max(0, Math.min(max, target)));
      if (Math.abs(target - scrollY) < 4) return;
      snapping = true;
      scrollTo({ top: target, behavior: reduced ? "auto" : "smooth" });
      clearTimeout(lockT);
      lockT = setTimeout(() => (snapping = false), 2500); // safety net
    };

    // "scrolling stopped" = no scroll events for a short moment (works everywhere, incl. iOS Safari)
    const onIdle = () => { clearTimeout(idleT); idleT = setTimeout(settle, 180); };
    addEventListener("scroll", () => { if (scrollY !== lastY) { lastY = scrollY; onIdle(); } }, { passive: true });
    addEventListener("pointerdown", () => (pointerDown = true), { passive: true });
    addEventListener("pointerup", () => { pointerDown = false; onIdle(); }, { passive: true });
    addEventListener("pointercancel", () => (pointerDown = false), { passive: true });
  })();

  /* ---------- testimonials carousel ---------- */
  (() => {
    const track = $("#tTrack");
    if (!track) return;
    const cards = $$(".t-card", track), dotsEl = $("#tDots"), timer = $("#tTimer");
    const carousel = track.closest(".t-carousel");
    const DUR = 6000;
    let idx = 0, autoT = 0, hovering = false, inView = false;

    const dots = cards.map((_, i) => {
      const d = document.createElement("button");
      d.type = "button"; d.className = "t-dot"; d.setAttribute("role", "tab");
      d.setAttribute("aria-label", `Testimonial ${i + 1}`);
      d.addEventListener("click", () => go(i, true));
      dotsEl.append(d);
      return d;
    });
    const perView = () => Math.max(1, Math.round(track.clientWidth / (cards[0].offsetWidth || 1)));
    const lastStart = () => Math.max(0, cards.length - perView());

    const mark = (i) => {
      idx = i;
      cards.forEach((c, k) => c.classList.toggle("current", k === i));
      dots.forEach((d, k) => d.setAttribute("aria-selected", String(k === i)));
    };
    const restartTimer = () => {
      clearTimeout(autoT);
      timer.classList.remove("run"); void timer.offsetWidth;
      if (reduced || !inView) return;
      timer.style.setProperty("--t-dur", `${DUR}ms`);
      timer.classList.add("run");
    };
    const go = (i, user) => {
      i = (i + cards.length) % cards.length;
      mark(i);
      const target = Math.min(i, lastStart());
      track.scrollTo({ left: cards[target].offsetLeft - track.offsetLeft - 2, behavior: reduced ? "auto" : "smooth" });
      restartTimer();
      if (user) carousel.classList.remove("paused");
    };
    timer.addEventListener("animationend", () => { if (!hovering) go(idx + 1); });

    $("#tPrev").addEventListener("click", () => go(idx - 1, true));
    $("#tNext").addEventListener("click", () => go(idx + 1, true));
    track.addEventListener("keydown", (e) => {
      if (e.key === "ArrowRight") { e.preventDefault(); go(idx + 1, true); }
      if (e.key === "ArrowLeft") { e.preventDefault(); go(idx - 1, true); }
    });

    // pause while the visitor is reading
    const pause = (p) => { hovering = p; carousel.classList.toggle("paused", p); };
    carousel.addEventListener("pointerenter", () => pause(true));
    carousel.addEventListener("pointerleave", () => pause(false));
    carousel.addEventListener("focusin", () => pause(true));
    carousel.addEventListener("focusout", () => pause(false));

    // click a dimmed card to bring it forward
    cards.forEach((c, i) => c.addEventListener("click", () => { if (!moved) go(i, true); }));

    // mouse drag (touch uses native swipe)
    let down = false, startX = 0, startLeft = 0, moved = false;
    track.addEventListener("pointerdown", (e) => {
      if (e.pointerType !== "mouse") return;
      down = true; moved = false; startX = e.clientX; startLeft = track.scrollLeft;
    });
    addEventListener("pointermove", (e) => {
      if (!down) return;
      const dx = e.clientX - startX;
      if (Math.abs(dx) > 4) { moved = true; track.classList.add("dragging"); }
      if (moved) track.scrollLeft = startLeft - dx;
    });
    addEventListener("pointerup", () => {
      if (!down) return;
      down = false;
      if (!moved) return;
      track.classList.remove("dragging");
      const near = cards.reduce((best, c, i) => Math.abs(c.offsetLeft - track.offsetLeft - track.scrollLeft) < Math.abs(cards[best].offsetLeft - track.offsetLeft - track.scrollLeft) ? i : best, 0);
      go(near, true);
      setTimeout(() => (moved = false), 0);
    });

    // after a native swipe, highlight the card that settled in front
    let swipeT = 0;
    track.addEventListener("scroll", () => {
      if (down) return;
      clearTimeout(swipeT);
      swipeT = setTimeout(() => {
        const near = cards.reduce((best, c, i) => Math.abs(c.offsetLeft - track.offsetLeft - track.scrollLeft) < Math.abs(cards[best].offsetLeft - track.offsetLeft - track.scrollLeft) ? i : best, 0);
        if (Math.min(idx, lastStart()) !== near) { mark(near); restartTimer(); }
      }, 160);
    }, { passive: true });

    // only auto-play while the section is on screen
    new IntersectionObserver(([e]) => { inView = e.isIntersecting; restartTimer(); }, { threshold: 0.35 }).observe(carousel);
    mark(0);

    // card tilt + glow like the other cards
    if (finePointer && !reduced) cards.forEach((c) => {
      const s = document.createElement("span"); s.className = "spot"; s.setAttribute("aria-hidden", "true"); c.prepend(s);
      c.addEventListener("pointermove", (e) => {
        if (down) return;
        const r = c.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
        c.style.setProperty("--mx", `${x}px`); c.style.setProperty("--my", `${y}px`);
        c.style.transform = `perspective(900px) rotateX(${(y / r.height - 0.5) * -4}deg) rotateY(${(x / r.width - 0.5) * 4}deg)`;
      });
      c.addEventListener("pointerleave", () => (c.style.transform = ""));
    });
  })();

  /* ---------- perf: pause looping CSS animations in off-screen sections ---------- */
  const offIO = new IntersectionObserver((es) => es.forEach((e) => e.target.classList.toggle("offscreen", !e.isIntersecting)),
    { rootMargin: "100px 0px" });
  $$("main > section").forEach((sec) => offIO.observe(sec));

  /* ---------- three.js scroll scene (loaded after the page is ready) ---------- */
  (() => {
    const canvas = $("#scene3d");
    if (!canvas) return;
    const saveData = navigator.connection?.saveData;
    let gl = null;
    try { gl = document.createElement("canvas").getContext("webgl2") || document.createElement("canvas").getContext("webgl"); } catch (e) {}
    if (!gl || saveData || /[?&]no3d(&|$)/.test(location.search)) { canvas.remove(); return; }
    const boot = () => import(new URL("scene3d.min.js?v=4", SCRIPT_URL).href)
      .then((m) => { m.start({ canvas, reduced }); document.dispatchEvent(new Event("scene3d-ready")); })
      .catch(() => canvas.remove());                 // keep the 2D fallback
    const idle = () => ("requestIdleCallback" in window ? requestIdleCallback(boot, { timeout: 2000 }) : setTimeout(boot, 300));
    if (document.readyState === "complete") idle(); else addEventListener("load", idle, { once: true });
  })();
})();
