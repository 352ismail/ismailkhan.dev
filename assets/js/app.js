/* ismail.dev — makes the page feel alive */
(() => {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = matchMedia("(pointer: fine)").matches;

  /* ---------- split hero name into letters ---------- */
  $$(".split").forEach((el) => {
    const text = el.dataset.text || el.textContent;
    el.setAttribute("aria-label", text);
    el.innerHTML = [...text]
      .map((c, i) => c === " " ? " " : `<span class="ch" aria-hidden="true" style="animation-delay:${0.25 + i * 0.045}s">${c}</span>`)
      .join("");
  });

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

  /* ---------- live agent terminal ---------- */
  const term = $("#terminal");
  const script = [
    ["d", "$ agents run tender-analysis --tenant acme"],
    ["k", "▸ planner    ", "split doc into 14 sections"],
    ["k", "▸ technical  ", "extracting requirements…"],
    ["k", "▸ financial  ", "pricing & payment terms…"],
    ["k", "▸ compliance ", "checking mandatory criteria…"],
    ["y", "◆ retriever  ", "hybrid search → 12 chunks (reranked)"],
    ["g", "✓ validator  ", "pydantic schema OK"],
    ["g", "✓ scorer     ", "win probability 0.82 → GO"],
    ["d", "  trace → langfuse · eval: 9.1/10"],
    ["d", ""],
    ["d", "$ agents run factory --board sprint-42"],
    ["k", "▸ picker     ", "BUG-318 'invoice total rounding'"],
    ["y", "◆ code-graph ", "AST context: 3 files, 1.2k tokens"],
    ["k", "▸ coder      ", "patch generated, tests passing"],
    ["g", "✓ git (MCP)  ", "PR #142 opened for review"],
    ["d", ""],
  ];
  if (term) {
    const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
    const lines = [];
    let li = 0, ci = 0;
    const render = (partial) => {
      const all = partial ? [...lines, partial] : lines;
      term.innerHTML = all.slice(-8).join("\n");
    };
    const fmt = (l, upto) => {
      const [cls, a, b = ""] = l;
      const full = a + b;
      const shown = full.slice(0, upto);
      if (cls === "d") return `<span class="d">${esc(shown)}</span>`;
      const head = shown.slice(0, a.length), tail = shown.slice(a.length);
      return `<span class="${cls}">${esc(head)}</span>${esc(tail)}`;
    };
    if (reduced) { script.slice(0, 8).forEach((l) => lines.push(fmt(l, 999))); render(); }
    else {
      const step = () => {
        const l = script[li];
        const full = l[1] + (l[2] || "");
        ci += l[0] === "d" ? 3 : 2;
        if (ci >= full.length) {
          lines.push(fmt(l, full.length)); render();
          li = (li + 1) % script.length; ci = 0;
          setTimeout(step, full.length ? 380 : 700);
        } else { render(fmt(l, ci)); setTimeout(step, 18); }
      };
      setTimeout(step, 1200);
    }
  }

  /* ---------- hero agent-graph canvas ---------- */
  const cv = $("#agentGraph");
  if (cv && !reduced) {
    const ctx = cv.getContext("2d");
    let W, H, dpr, nodes = [], packets = [], mouse = { x: -999, y: -999 }, visible = true;
    const N = () => Math.min(70, Math.floor((W * H) / 22000));
    const resize = () => {
      dpr = Math.min(devicePixelRatio || 1, 2);
      W = cv.clientWidth; H = cv.clientHeight;
      cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      nodes = Array.from({ length: N() }, () => ({
        x: Math.random() * W, y: Math.random() * H,
        vx: (Math.random() - 0.5) * 0.25, vy: (Math.random() - 0.5) * 0.25,
        r: Math.random() * 1.6 + 0.8, hub: Math.random() < 0.12,
      }));
    };
    const LINK = 150;
    const frame = () => {
      if (!visible) return requestAnimationFrame(frame);
      ctx.clearRect(0, 0, W, H);
      for (const n of nodes) {
        n.x += n.vx; n.y += n.vy;
        if (n.x < 0 || n.x > W) n.vx *= -1;
        if (n.y < 0 || n.y > H) n.vy *= -1;
        const dx = n.x - mouse.x, dy = n.y - mouse.y, d = Math.hypot(dx, dy);
        if (d < 120) { n.x += dx / d * 0.6; n.y += dy / d * 0.6; }
      }
      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const a = nodes[i], b = nodes[j];
          const d = Math.hypot(a.x - b.x, a.y - b.y);
          if (d < LINK) {
            ctx.strokeStyle = `rgba(255,255,255,${(1 - d / LINK) * 0.09})`;
            ctx.lineWidth = 1;
            ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
            if (packets.length < 26 && Math.random() < 0.0009) packets.push({ a, b, t: 0 });
          }
        }
      }
      packets = packets.filter((p) => {
        p.t += 0.012;
        if (p.t >= 1 || Math.hypot(p.a.x - p.b.x, p.a.y - p.b.y) > LINK) return false;
        const x = p.a.x + (p.b.x - p.a.x) * p.t, y = p.a.y + (p.b.y - p.a.y) * p.t;
        const g = ctx.createRadialGradient(x, y, 0, x, y, 8);
        g.addColorStop(0, "rgba(255,80,90,.9)"); g.addColorStop(1, "rgba(255,59,71,0)");
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 8, 0, Math.PI * 2); ctx.fill();
        return true;
      });
      for (const n of nodes) {
        ctx.fillStyle = n.hub ? "rgba(255,59,71,.85)" : "rgba(255,255,255,.35)";
        ctx.beginPath(); ctx.arc(n.x, n.y, n.hub ? n.r + 1.5 : n.r, 0, Math.PI * 2); ctx.fill();
        if (n.hub) { ctx.strokeStyle = "rgba(255,59,71,.25)"; ctx.beginPath(); ctx.arc(n.x, n.y, n.r + 6, 0, Math.PI * 2); ctx.stroke(); }
      }
      requestAnimationFrame(frame);
    };
    resize(); frame();
    addEventListener("resize", () => { clearTimeout(resize.t); resize.t = setTimeout(resize, 200); });
    cv.parentElement.addEventListener("pointermove", (e) => { const r = cv.getBoundingClientRect(); mouse = { x: e.clientX - r.left, y: e.clientY - r.top }; });
    cv.parentElement.addEventListener("pointerleave", () => (mouse = { x: -999, y: -999 }));
    new IntersectionObserver(([e]) => (visible = e.isIntersecting)).observe(cv);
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
    if (reduced) { el.classList.add("in"); $$("[data-count]", el).forEach((c) => (c.textContent = c.dataset.count)); $$("[data-score]", el).forEach((c) => (c.textContent = c.dataset.score)); }
    else io.observe(el);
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
    const glow = $(".cursor-glow");
    addEventListener("pointermove", (e) => { glow.style.opacity = 1; glow.style.transform = `translate(${e.clientX - 260}px, ${e.clientY - 260}px)`; }, { passive: true });
    glow.style.left = glow.style.top = "0"; glow.style.translate = "0 0";
    glow.style.transform = "translate(-999px,-999px)";

    $$(".magnetic").forEach((b) => {
      b.addEventListener("pointermove", (e) => {
        const r = b.getBoundingClientRect();
        b.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * 0.18}px, ${(e.clientY - r.top - r.height / 2) * 0.28}px)`;
      });
      b.addEventListener("pointerleave", () => (b.style.transform = ""));
    });

    $$(".project").forEach((c) => {
      c.addEventListener("pointermove", (e) => {
        const r = c.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
        c.style.setProperty("--mx", `${x}px`); c.style.setProperty("--my", `${y}px`);
        c.style.transform = `perspective(1000px) rotateX(${(y / r.height - 0.5) * -3}deg) rotateY(${(x / r.width - 0.5) * 3}deg)`;
      });
      c.addEventListener("pointerleave", () => (c.style.transform = ""));
    });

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
    $$(".project").forEach((p) => {
      const show = f === "all" || p.dataset.cat.split(" ").includes(f);
      p.classList.toggle("hide", !show);
      if (show) { p.classList.remove("in"); requestAnimationFrame(() => p.classList.add("in")); }
    });
  }));

  /* ---------- live GitHub repos ---------- */
  const gh = $("#ghList");
  if (gh) {
    const LANG = { "C#": "#178600", Python: "#3572A5", JavaScript: "#f1e05a", HTML: "#e34c26", TypeScript: "#3178c6", CSS: "#563d7c" };
    const ago = (d) => {
      const s = (Date.now() - new Date(d)) / 1000, u = [[31536000, "y"], [2592000, "mo"], [86400, "d"], [3600, "h"], [60, "m"]];
      for (const [n, l] of u) if (s >= n) return `${Math.floor(s / n)}${l} ago`;
      return "just now";
    };
    fetch("https://api.github.com/users/352ismail/repos?sort=pushed&per_page=12")
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((repos) => {
        const list = repos.filter((r) => !r.fork && r.name !== "352ismail").slice(0, 6);
        if (!list.length) throw 0;
        gh.innerHTML = list.map((r) => `
          <a class="gh-repo" href="${r.html_url}" target="_blank" rel="noopener">
            <strong>${r.name}</strong>
            <small>${r.language ? `<b><span style="color:${LANG[r.language] || "#999"}">●</span> ${r.language}</b>` : ""}<span>★ ${r.stargazers_count}</span><span>${ago(r.pushed_at)}</span></small>
          </a>`).join("");
      })
      .catch(() => { gh.innerHTML = `<p class="muted">Browse all repositories on <a class="accent" href="https://github.com/352ismail" target="_blank" rel="noopener">GitHub ↗</a></p>`; });
  }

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

  /* ---------- local Islamabad clock ---------- */
  const clock = $("#localTime");
  const tickClock = () => {
    if (clock) clock.textContent = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Karachi" }).format(new Date());
  };
  tickClock(); setInterval(tickClock, 30000);
  const yr = $("#year"); if (yr) yr.textContent = new Date().getFullYear();

  /* ---------- showreel modal ---------- */
  const modal = $("#reelModal"), video = $("#reelVideo");
  const openReel = () => { modal.hidden = false; document.body.style.overflow = "hidden"; video.play().catch(() => {}); };
  const closeReel = () => { modal.hidden = true; document.body.style.overflow = ""; video.pause(); };
  $("#reelBtn")?.addEventListener("click", openReel);
  $$("[data-close]", modal).forEach((el) => el.addEventListener("click", closeReel));
  addEventListener("keydown", (e) => { if (e.key === "Escape" && !modal.hidden) closeReel(); });

  /* ---------- contact form (existing email API) ---------- */
  const form = $("#contactForm"), status = $("#formStatus"), sendBtn = $("#sendBtn");
  form?.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!form.checkValidity()) { status.className = "form-status err"; status.textContent = "Please fill in every field with a valid email."; return; }
    const data = Object.fromEntries(new FormData(form));
    sendBtn.disabled = true; $(".send-label", sendBtn).textContent = "Sending…";
    status.className = "form-status"; status.textContent = "";
    try {
      const res = await fetch("https://ismailemailapi.runasp.net/api/SendEmail", {
        method: "POST",
        headers: { accept: "*/*", "Content-Type": "application/json", apikey: "ES.IKnBtDcM^vlnGo%lzBGNW^8unTupR4q6s3%+y0HcsDSSs0=" },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error();
      status.className = "form-status ok"; status.textContent = "✓ Message sent — I'll get back to you soon.";
      form.reset();
    } catch {
      status.className = "form-status err";
      status.innerHTML = 'Couldn\'t send right now. Email me directly at <a href="mailto:352ismailkhan@gmail.com">352ismailkhan@gmail.com</a>.';
    } finally {
      sendBtn.disabled = false; $(".send-label", sendBtn).textContent = "Send message";
    }
  });
})();
