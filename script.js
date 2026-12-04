// Bump this when data/assets change so browsers fetch fresh files.
const ASSET_VERSION = "14";
const dataUrl = (name) => `${name}?v=${ASSET_VERSION}`;

// --- UI enhancements: reveal-on-scroll, subtle parallax, scrollspy ---
const initUiEnhancements = () => {
  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const parallaxEls = Array.from(document.querySelectorAll("[data-parallax]"));
  const navLinks = Array.from(document.querySelectorAll(".navbar .nav-link"));

  // Map each nav link to the section element it points at (#top => hero/about).
  const spyTargets = navLinks
    .map((link) => {
      const hash = (link.getAttribute("href") || "").replace("#", "");
      const id = hash === "top" ? "about" : hash;
      const section = document.getElementById(id);
      return section ? { link, section } : null;
    })
    .filter(Boolean);

  const setActiveLink = () => {
    if (!spyTargets.length) return;
    const marker = window.scrollY + 120; // just below the sticky navbar
    let current = spyTargets[0];
    for (const target of spyTargets) {
      if (target.section.offsetTop <= marker) current = target;
    }
    navLinks.forEach((l) => l.classList.remove("active-section"));
    if (current) current.link.classList.add("active-section");
  };

  const onScroll = () => {
    if (!prefersReducedMotion) {
      const y = window.scrollY;
      for (const el of parallaxEls) {
        const factor = parseFloat(el.dataset.parallax) || 0;
        el.style.transform = `translate3d(0, ${(y * factor).toFixed(1)}px, 0)`;
      }
    }
    setActiveLink();
  };

  // rAF-throttled scroll listener
  let ticking = false;
  const requestTick = () => {
    if (!ticking) {
      window.requestAnimationFrame(() => {
        onScroll();
        ticking = false;
      });
      ticking = true;
    }
  };
  window.addEventListener("scroll", requestTick, { passive: true });
  window.addEventListener("resize", requestTick, { passive: true });
  onScroll();

  // Reveal-on-scroll with a gentle per-group stagger.
  const revealEls = Array.from(document.querySelectorAll(".reveal"));
  if (prefersReducedMotion || !("IntersectionObserver" in window)) {
    revealEls.forEach((el) => el.classList.add("is-visible"));
  } else {
    // Stagger siblings that share a parent so groups cascade in.
    const groupCounters = new Map();
    revealEls.forEach((el) => {
      const parent = el.parentElement;
      const n = groupCounters.get(parent) || 0;
      groupCounters.set(parent, n + 1);
      el.style.transitionDelay = `${Math.min(n * 90, 360)}ms`;
    });

    const observer = new IntersectionObserver(
      (entries, obs) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            obs.unobserve(entry.target);
          }
        });
      },
      // Threshold 0: a long list on a phone can be taller than the screen, so
      // it would never show a fixed share of itself at once.
      { rootMargin: "0px 0px -10% 0px", threshold: 0 }
    );
    revealEls.forEach((el) => observer.observe(el));
  }

  // Close the mobile menu after tapping a nav link.
  const navCollapse = document.getElementById("navbarNav");
  if (navCollapse) {
    navLinks.forEach((link) => {
      link.addEventListener("click", () => {
        if (navCollapse.classList.contains("show") && window.bootstrap) {
          window.bootstrap.Collapse.getOrCreateInstance(navCollapse).hide();
        }
      });
    });
  }
};

// --- Scroll-linked motion for project images (top-left stays pinned) ---
const initImageParallax = (images) => {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  if (!images.length) return;

  let ticking = false;
  const update = () => {
    const vh = window.innerHeight || document.documentElement.clientHeight;
    images.forEach((img) => {
      const r = img.getBoundingClientRect();
      if (r.bottom < -80 || r.top > vh + 80) return; // skip off-screen
      // progress 0 (entering from bottom) -> 1 (leaving past top)
      const p = Math.min(1, Math.max(0, (vh - r.top) / (vh + r.height)));
      const scale = (1 + p * 0.07).toFixed(4);
      img.style.transform = `scale(${scale})`;
    });
    ticking = false;
  };
  const onScroll = () => {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(update);
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll, { passive: true });
  update();
};

// --- Inline walkthrough videos on project cards ---
// Autoplays only while the card is on screen; swaps to the static preview
// image if the video can't be loaded.
const initCardVideos = (videos) => {
  if (!videos.length) return;
  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  videos.forEach((video) => {
    video.addEventListener("error", () => {
      const img = document.createElement("img");
      img.src = video.dataset.fallbackImage || video.poster;
      img.className = "project-card-image";
      img.alt = "Project preview";
      img.loading = "lazy";
      video.replaceWith(img);
    });
    // Reduced motion: no autoplay, but keep the video watchable on demand.
    if (prefersReducedMotion) video.controls = true;
  });

  if (prefersReducedMotion || !("IntersectionObserver" in window)) return;

  const observer = new IntersectionObserver((entries) => {
    entries.forEach(({ target, isIntersecting }) => {
      if (isIntersecting) {
        target.play().catch(() => { target.controls = true; });
      } else {
        target.pause();
      }
    });
  }, { threshold: 0.35 });
  videos.forEach((video) => observer.observe(video));
};

// --- Splat Designer particle logo mark ---
// A compact, animated "S" rendered as drifting, twinkling gradient particles —
// the same rendering language as the standalone Splat Designer wordmark, sized
// down to a 40px brand mark. Pauses when off-screen; static under reduced motion.
const initSplatMarks = (canvases) => {
  if (!canvases.length) return;
  const DPR = Math.min(window.devicePixelRatio || 1, 2);
  const STOPS = [[0, "#38E0C8"], [0.28, "#4EA8FF"], [0.54, "#8B7BFF"], [0.78, "#FF6AAE"], [1, "#FFB454"]];
  const hex = (c) => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
  const palette = (t) => {
    t = Math.max(0, Math.min(1, t));
    for (let i = 1; i < STOPS.length; i++) {
      if (t <= STOPS[i][0]) {
        const a = STOPS[i - 1], b = STOPS[i], k = (t - a[0]) / (b[0] - a[0]), ca = hex(a[1]), cb = hex(b[1]);
        return [ca[0] + (cb[0] - ca[0]) * k, ca[1] + (cb[1] - ca[1]) * k, ca[2] + (cb[2] - ca[2]) * k];
      }
    }
    return hex(STOPS[STOPS.length - 1][1]);
  };
  const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const build = (canvas) => {
    const rect = canvas.getBoundingClientRect();
    const W = rect.width || 40, H = rect.height || 40;
    canvas.width = W * DPR; canvas.height = H * DPR;
    const ctx = canvas.getContext("2d");
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

    // Sample a bold "S" into particles.
    const SS = 120, src = document.createElement("canvas");
    src.width = SS; src.height = SS;
    const sx = src.getContext("2d");
    sx.fillStyle = "#000";
    sx.font = '800 104px "Helvetica Neue",Arial,sans-serif';
    sx.textAlign = "center"; sx.textBaseline = "middle";
    sx.fillText("S", SS / 2, SS / 2 + 4);
    const data = sx.getImageData(0, 0, SS, SS).data;

    const gap = 3.3, raw = [];
    for (let y = 0; y < SS; y += gap) {
      const yi = y | 0;
      for (let x = 0; x < SS; x += gap) {
        const xi = x | 0;
        if (data[(yi * SS + xi) * 4 + 3] > 128) {
          raw.push({ x: xi + (Math.random() - 0.5) * gap, y: yi + (Math.random() - 0.5) * gap, a: 1 });
          // A few particles scatter off toward the trailing edge (the "splat" dissolve).
          if (xi > SS * 0.5 && Math.random() < 0.12) {
            raw.push({ x: xi + Math.random() * 16 + 4, y: yi + (Math.random() - 0.5) * 16, a: 0.55 });
          }
        }
      }
    }

    const scale = Math.min(W * 0.86 / SS, H * 0.86 / SS);
    const ox = (W - SS * scale) / 2, oy = (H - SS * scale) / 2;
    const parts = raw.map((p) => ({
      x: ox + p.x * scale, y: oy + p.y * scale, a: p.a,
      col: palette(p.x / SS), ph: Math.random() * 6.2832, rs: Math.random(),
      amp: 1.15 * scale * (p.a < 1 ? 2 : 1),
    }));
    return { ctx, W, H, parts, r: 1.9 * scale };
  };

  const draw = (rec, t) => {
    const { ctx, W, H, parts, r } = rec;
    ctx.clearRect(0, 0, W, H);
    ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i];
      const dx = Math.sin(t * 0.9 + p.ph) * p.amp, dy = Math.cos(t * 0.72 + p.ph * 1.3) * p.amp;
      const tw = 0.84 + 0.16 * Math.sin(t * 1.7 + p.ph * 1.7);
      const X = p.x + dx, Y = p.y + dy, c = p.col, rr = r * (0.82 + 0.36 * p.rs);
      ctx.globalAlpha = 0.16 * p.a * tw;
      ctx.fillStyle = "rgb(" + (c[0] | 0) + "," + (c[1] | 0) + "," + (c[2] | 0) + ")";
      ctx.beginPath(); ctx.arc(X, Y, rr * 2.6, 0, 6.2832); ctx.fill();
      const cr = c[0] + (255 - c[0]) * 0.5, cg = c[1] + (255 - c[1]) * 0.5, cb = c[2] + (255 - c[2]) * 0.5;
      ctx.globalAlpha = p.a * tw;
      ctx.fillStyle = "rgb(" + (cr | 0) + "," + (cg | 0) + "," + (cb | 0) + ")";
      ctx.beginPath(); ctx.arc(X, Y, rr * 0.9, 0, 6.2832); ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
  };

  canvases.forEach((canvas) => {
    let rec = build(canvas), startT = null, lastT = -1e9, rafId = null, visible = true;
    const frame = (ts) => {
      if (startT == null) startT = ts;
      if (ts - lastT >= 32) { lastT = ts; draw(rec, (ts - startT) / 1000); }
      rafId = requestAnimationFrame(frame);
    };
    const stop = () => { if (rafId) { cancelAnimationFrame(rafId); rafId = null; } };
    const play = () => { if (!rafId && visible && !reduce) { startT = null; lastT = -1e9; rafId = requestAnimationFrame(frame); } };

    if (reduce) { draw(rec, 0); }
    else { play(); }

    if ("IntersectionObserver" in window) {
      new IntersectionObserver((entries) => {
        visible = entries[0].isIntersecting;
        if (visible) { if (reduce) draw(rec, 0); else play(); } else stop();
      }, { threshold: 0.1 }).observe(canvas);
    }

    let rt;
    window.addEventListener("resize", () => {
      clearTimeout(rt);
      rt = setTimeout(() => { stop(); rec = build(canvas); if (reduce) draw(rec, 0); else play(); }, 200);
    });
  });
};

// --- Horizontal project carousel: arrows, dots, swipe, gentle auto-rotate ---
const initProjectCarousel = ({ carousel, track, prevBtn, nextBtn, dots }) => {
  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const cards = Array.from(track.children);
  if (!cards.length) return;

  const AUTO_MS = 6500;
  let autoTimer = null;
  let step = track.clientWidth;   // width of one card incl. gap
  let perView = 1;
  let pageCount = 1;

  const measure = () => {
    step = cards.length > 1 ? Math.round(cards[1].offsetLeft - cards[0].offsetLeft) : track.clientWidth;
    if (step < 1) step = track.clientWidth;
    perView = Math.max(1, Math.round(track.clientWidth / step));
    pageCount = Math.max(1, Math.ceil(cards.length / perView));
  };

  const currentPage = () => Math.round(track.scrollLeft / (perView * step));

  const goToPage = (page) => {
    const p = ((page % pageCount) + pageCount) % pageCount; // wrap both ways
    track.scrollTo({ left: p * perView * step, behavior: "smooth" });
  };

  const buildDots = () => {
    dots.innerHTML = "";
    for (let i = 0; i < pageCount; i++) {
      const dot = document.createElement("button");
      dot.className = "carousel-dot";
      dot.setAttribute("aria-label", `Go to project group ${i + 1}`);
      dot.addEventListener("click", () => { goToPage(i); restartAuto(); });
      dots.appendChild(dot);
    }
    updateUI();
  };

  const updateUI = () => {
    const cur = currentPage();
    Array.from(dots.children).forEach((d, i) => d.classList.toggle("active", i === cur));
    const single = pageCount <= 1;
    carousel.classList.toggle("is-single", single);
  };

  const stopAuto = () => { clearInterval(autoTimer); autoTimer = null; };
  const startAuto = () => {
    if (prefersReducedMotion || pageCount <= 1) return;
    stopAuto();
    autoTimer = setInterval(() => goToPage(currentPage() + 1), AUTO_MS);
  };
  const restartAuto = () => { if (autoTimer) startAuto(); };

  prevBtn.addEventListener("click", () => { goToPage(currentPage() - 1); restartAuto(); });
  nextBtn.addEventListener("click", () => { goToPage(currentPage() + 1); restartAuto(); });

  // Reflect scroll position in dots (throttled)
  let ticking = false;
  track.addEventListener("scroll", () => {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(() => { updateUI(); ticking = false; });
  }, { passive: true });

  // Pause auto-rotation while the user is engaging with it
  ["mouseenter", "focusin", "touchstart", "pointerdown"].forEach((ev) =>
    carousel.addEventListener(ev, stopAuto, { passive: true }));
  ["mouseleave", "focusout"].forEach((ev) =>
    carousel.addEventListener(ev, startAuto, { passive: true }));

  const setup = () => { measure(); buildDots(); };
  setup();
  startAuto();

  let resizeTimer = null;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      const page = currentPage();
      setup();
      track.scrollTo({ left: page * perView * step });
    }, 150);
  }, { passive: true });
};

// --- Rendering helpers ---
// Escape text that ends up inside an HTML attribute.
const escAttr = (s) => String(s ?? "")
  .replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const levelDots = (level) => Array.from({ length: 5 }, (_, i) =>
  `<span class="${i < level ? "dot filled" : "dot"}"></span>`).join("");

// --- Publications: one list where venue, authors and links are always visible ---
const OWN_NAME = /^Christoph (J\.|Johannes) Weber$/;

// "IMX '25: Proceedings of …" -> { short: "IMX '25", long: "Proceedings of …" }
const splitVenue = (venue = "") => {
  const i = venue.indexOf(": ");
  return i === -1 ? { short: "", long: venue } : { short: venue.slice(0, i), long: venue.slice(i + 2) };
};

// Entries other than regular papers carry a category ("Demo", "Preprint", …).
const pubKind = (pub) => (pub.category && pub.category !== "Article" ? pub.category : "");

// Small list thumbnails live in images/thumbs/ under the same name (as .jpg);
// when one is missing the full image is loaded instead (see the error handler).
const pubThumb = (pub) =>
  pub.thumb || pub.img.replace(/^images\//, "images/thumbs/").replace(/\.\w+$/, ".jpg");

const renderPublication = (pub, index) => {
  const venue = splitVenue(pub.conference || pub.journal);
  const kind = pubKind(pub);
  const primary = pub.link || pub.poster || pub.doi || pub.project || "";
  const authors = (pub.authors || "").split(/,\s*/).filter(Boolean)
    .map((name) => (OWN_NAME.test(name) ? `<strong class="me">${name}</strong>` : name))
    .join(", ");
  const where = [venue.long, pub.location, pub.pages ? `pp. ${pub.pages}` : ""].filter(Boolean).join(" · ");
  const tool = pub.tool && pub.tool.link ? pub.tool : null;
  const abstractId = `pub-abstract-${index}`;

  const action = (href, icon, label, title = "") =>
    `<a class="pub-action" href="${escAttr(href)}" target="_blank" rel="noopener"${title ? ` title="${escAttr(title)}"` : ""}><i class="${icon}" aria-hidden="true"></i>${label}</a>`;

  const actions = [
    pub.link ? action(pub.link, "fas fa-file-lines", "PDF") : "",
    pub.doi ? action(pub.doi, "fas fa-arrow-up-right-from-square", "DOI") : "",
    pub.poster ? action(pub.poster, "fas fa-image", "Poster") : "",
    pub.project ? action(pub.project, "fas fa-globe", "Project page") : "",
    tool ? action(tool.link, /github\.com/.test(tool.link) ? "fab fa-github" : "fas fa-wand-magic-sparkles",
      tool.title || "Tool", tool.description) : "",
    pub.abstract
      ? `<button type="button" class="pub-action pub-toggle" aria-expanded="false" aria-controls="${abstractId}"><i class="fas fa-chevron-down" aria-hidden="true"></i>Abstract</button>`
      : "",
  ].join("");

  // Entries without an image get a neutral document icon in the same slot.
  const thumbImg = pub.img
    ? `<img src="${escAttr(pubThumb(pub))}" data-full="${escAttr(pub.img)}" alt="" loading="lazy" decoding="async">`
    : `<i class="fas fa-file-lines"></i>`;
  // The thumbnail repeats the title's link, so it is hidden from keyboard and screen readers.
  const thumb = primary
    ? `<a class="pub-thumb" href="${escAttr(primary)}" target="_blank" rel="noopener" tabindex="-1" aria-hidden="true">${thumbImg}</a>`
    : `<span class="pub-thumb" aria-hidden="true">${thumbImg}</span>`;

  const title = primary
    ? `<a href="${escAttr(primary)}" target="_blank" rel="noopener">${pub.title}</a>`
    : pub.title;

  return `
    <li class="pub" data-type="${escAttr(pub.type)}">
      ${thumb}
      <div class="pub-body">
        <div class="pub-meta">
          ${venue.short ? `<span class="pub-chip pub-venue">${venue.short}</span>` : ""}
          ${kind ? `<span class="pub-chip">${kind}</span>` : ""}
          ${pub.bestPaperAward ? `<span class="pub-chip pub-award"><i class="fas fa-trophy" aria-hidden="true"></i>Best Paper Award</span>` : ""}
          <span class="pub-date">${pub.published || pub.date || ""}</span>
        </div>
        <h3 class="pub-title">${title}</h3>
        ${authors ? `<p class="pub-authors">${authors}</p>` : ""}
        ${where ? `<p class="pub-where">${where}</p>` : ""}
        ${actions ? `<div class="pub-actions">${actions}</div>` : ""}
        ${pub.abstract ? `<div class="pub-abstract" id="${abstractId}" hidden><p>${pub.abstract}</p></div>` : ""}
      </div>
    </li>`;
};

const initPublications = (pubs) => {
  const list = document.getElementById("pub-list");
  const filters = document.getElementById("pub-filters");
  if (!list) return;

  const sorted = [...pubs].sort((a, b) => b.sortDate.localeCompare(a.sortDate));
  list.innerHTML = sorted.map(renderPublication).join("");

  // A missing thumbnail falls back to the full-size image (error events don't
  // bubble, hence the capturing listener).
  list.addEventListener("error", (e) => {
    const img = e.target;
    if (img.tagName === "IMG" && img.dataset.full) {
      img.src = img.dataset.full;
      delete img.dataset.full;
    }
  }, true);

  // Abstracts expand in place.
  list.addEventListener("click", (e) => {
    const btn = e.target.closest(".pub-toggle");
    if (!btn) return;
    const panel = document.getElementById(btn.getAttribute("aria-controls"));
    if (!panel) return;
    const open = btn.getAttribute("aria-expanded") !== "true";
    btn.setAttribute("aria-expanded", String(open));
    panel.hidden = !open;
  });

  // Authorship filter with counts.
  if (filters) {
    const options = [["all", "All"], ["first-author", "First author"], ["co-author", "Co-author"]];
    filters.innerHTML = options.map(([key, label], i) => {
      const count = key === "all" ? sorted.length : sorted.filter((p) => p.type === key).length;
      return `<button type="button" class="filter-btn" data-filter="${key}" aria-pressed="${i === 0}">${label}<span class="count">${count}</span></button>`;
    }).join("");
    filters.addEventListener("click", (e) => {
      const btn = e.target.closest(".filter-btn");
      if (!btn) return;
      filters.querySelectorAll(".filter-btn").forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
      const key = btn.dataset.filter;
      list.querySelectorAll(".pub").forEach((item) => {
        item.hidden = key !== "all" && item.dataset.type !== key;
      });
    });
  }

  // Hero pill: point at the newest entry.
  const latest = sorted[0];
  const pill = document.getElementById("hero-latest");
  if (latest && pill) {
    const venue = splitVenue(latest.conference || latest.journal).short;
    const label = [pubKind(latest) || "Paper", venue].filter(Boolean).join(" at ");
    pill.querySelector(".hero-latest-text").innerHTML =
      `<span class="hero-latest-venue">${label}</span> ${latest.title}`;
    pill.classList.remove("is-empty");
  }
};

// --- CV rows (talks, experience, education): date left, entry right ---
// `topics` lists what a recurring course covered in a given year.
const cvRow = ({ when, title, link, where, text, topics }, tag = "h3") => `
  <article class="cv-row">
    <div class="cv-when">${when || ""}</div>
    <div class="cv-what">
      <${tag} class="cv-title">${link
        ? `<a href="${escAttr(link)}" target="_blank" rel="noopener">${title}<i class="fas fa-arrow-up-right-from-square" aria-hidden="true"></i></a>`
        : title}</${tag}>
      ${where ? `<div class="cv-where">${where}</div>` : ""}
      ${text ? `<p>${text}</p>` : ""}
      ${topics && topics.length
        ? `<ul class="cv-topics">${topics.map((t) =>
            `<li><span class="cv-topic-year">${t.year}</span><span>${t.topic}</span></li>`).join("")}</ul>`
        : ""}
    </div>
  </article>`;

// --- Skills: one aligned row per category (name, skills, level dots) ---
const renderSkillRow = (cat) => {
  const level = cat.level ?? 0;
  const items = [...cat.skills]
    .sort((a, b) => b.level - a.level)   // stable: keeps the file's order within a level
    .map((skill) =>
      `<li class="lvl-${skill.level}">${skill.name}<span class="visually-hidden"> (level ${skill.level} of 5)</span></li>`)
    .join(" ");
  return `
    <article class="skill-row">
      <h3 class="skill-cat">${cat.category}</h3>
      <ul class="skill-list">${items}</ul>
      <span class="skill-dots" role="img" aria-label="Level ${level} of 5">${levelDots(level)}</span>
    </article>`;
};

const init = () => {
  initUiEnhancements();

  // Load projects — rendered as a horizontal, rotating carousel.
  // Cards appear in file order: projects.json lists the newest project first.
  fetch(dataUrl("projects.json"))
    .then((response) => response.json())
    .then((projects) => {
      const container = document.getElementById("project-grid-container");
      if (!container) return;

      const track = document.createElement("div");
      track.className = "carousel-track";

      projects.forEach((proj) => {
        const tagsHtml = proj.tags.map(t => `<span class="badge tag-badge">${t}</span>`).join("");

        // Brand lockup. For projects with a logo glyph the coloured mark stands
        // in for the first letter of the name (like the Asset Hub site header:
        // an "A" glyph followed by "sset Hub"); the rest of the name follows as
        // text. Non-glyph projects keep the small square mark + title.
        const rest = proj.title.slice(1);
        let brandMarkup;
        if (proj.useSvgLogo) {
          const glyph = `
            <svg class="wordmark-svg" xmlns="http://www.w3.org/2000/svg" viewBox="225 260 600 600" role="img" aria-hidden="true">
              <defs>
                <linearGradient id="g-logo-${proj.id}" x1="150" y1="210" x2="780" y2="210" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stop-color="#7a2cff"/>
                  <stop offset="25%" stop-color="#8c7bff"/>
                  <stop offset="52%" stop-color="#1ec8e8"/>
                  <stop offset="65%" stop-color="#46d17a"/>
                  <stop offset="78%" stop-color="#f0cf4c"/>
                  <stop offset="90%" stop-color="#ff9540"/>
                  <stop offset="100%" stop-color="#ff4338"/>
                </linearGradient>
              </defs>
              <g transform="translate(110,100) scale(0.9)">
                <polygon fill="url(#g-logo-${proj.id})" points="150,810 370,210 500,210 280,810"/>
                <polygon fill="url(#g-logo-${proj.id})" points="430,210 650,810 780,810 560,210"/>
              </g>
            </svg>`;
          brandMarkup = `<h3 class="project-card-title project-wordmark mb-0" aria-label="${proj.title}"><span class="wordmark-glyph">${glyph}</span><span class="wordmark-rest">${rest}</span></h3>`;
        } else if (proj.splatLogo) {
          // The particle "S" replaces the first capital S of the name, wherever
          // it sits: "Virtual Splat Designer" → Virtual [S]plat Designer.
          const at = Math.max(0, proj.title.indexOf("S"));
          const lead = proj.title.slice(0, at).trim();
          const leadMarkup = lead ? `<span class="wordmark-lead">${lead}</span>` : "";
          brandMarkup = `<h3 class="project-card-title project-wordmark mb-0" aria-label="${proj.title}">${leadMarkup}<span class="wordmark-glyph"><canvas class="splat-mark-canvas" aria-hidden="true"></canvas></span><span class="wordmark-rest">${proj.title.slice(at + 1)}</span></h3>`;
        } else {
          // Square mark: the project's own icon when it has one, else its initials.
          const mark = proj.logoImage
            ? `<img class="project-logo-mark project-logo-img" src="${proj.logoImage}" alt="" aria-hidden="true">`
            : `<span class="project-logo-mark vr-setdesigner-mark">${proj.logoText}</span>`;
          brandMarkup = `${mark}<h3 class="project-card-title mb-0">${proj.title}</h3>`;
        }

        // Prefer a walkthrough video when the project provides one; the
        // static preview image stays as poster and error fallback.
        const visualMarkup = proj.video
          ? `<video src="${proj.video}" poster="${proj.videoPoster || proj.image}" class="project-card-video"
               muted loop playsinline preload="metadata" data-fallback-image="${proj.image}"
               aria-label="${proj.title} walkthrough video"></video>`
          : `<img src="${proj.image}" class="project-card-image" alt="${proj.title} Preview" loading="lazy">`;

        const card = document.createElement("article");
        card.className = "project-card";
        card.innerHTML = `
          <div class="project-visual-wrapper">
            ${visualMarkup}
            <span class="project-visual-scrim"></span>
            <span class="badge project-badge ${proj.status === 'Live' ? 'bg-live' : 'bg-research'}">${proj.status}</span>
          </div>
          <div class="project-card-inner">
            <div class="project-brand mb-2">
              ${brandMarkup}
            </div>
            <p class="project-card-subtitle">${proj.subtitle}</p>
            <p class="project-card-description">${proj.description}</p>
            <div class="project-tags mb-3">${tagsHtml}</div>
            <div class="project-links mt-auto">
              <a href="${proj.link}" class="btn btn-project-primary w-100" target="_blank">
                Visit Project <i class="fas fa-external-link-alt ms-1"></i>
              </a>
            </div>
          </div>
        `;
        track.appendChild(card);
      });

      // Assemble carousel shell
      const carousel = document.createElement("div");
      carousel.className = "project-carousel";

      const prevBtn = document.createElement("button");
      prevBtn.className = "carousel-arrow carousel-prev";
      prevBtn.setAttribute("aria-label", "Previous projects");
      prevBtn.innerHTML = '<i class="fas fa-chevron-left"></i>';

      const nextBtn = document.createElement("button");
      nextBtn.className = "carousel-arrow carousel-next";
      nextBtn.setAttribute("aria-label", "Next projects");
      nextBtn.innerHTML = '<i class="fas fa-chevron-right"></i>';

      const dots = document.createElement("div");
      dots.className = "carousel-dots";

      const controls = document.createElement("div");
      controls.className = "carousel-controls";
      controls.appendChild(prevBtn);
      controls.appendChild(dots);
      controls.appendChild(nextBtn);

      carousel.appendChild(track);
      carousel.appendChild(controls);
      container.appendChild(carousel);

      initProjectCarousel({ carousel, track, prevBtn, nextBtn, dots });
      initImageParallax(Array.from(track.querySelectorAll(".project-card-image")));
      initCardVideos(Array.from(track.querySelectorAll(".project-card-video")));
      initSplatMarks(Array.from(track.querySelectorAll(".splat-mark-canvas")));
    });
  // Load publications
  fetch(dataUrl("publications.json"))
    .then((response) => response.json())
    .then(initPublications);

  // Load talks
  fetch(dataUrl("talks.json"))
    .then((response) => response.json())
    .then((data) => {
      const container = document.getElementById("talks-container");
      if (!container) return;
      container.innerHTML = data.map((talk) => cvRow({
        when: talk.date,
        title: talk.title,
        link: talk.link,
        where: talk.location,
        text: talk.description,
        topics: talk.topics,
      })).join("");
    });

  // Load experience — work first, then education, each under its own label
  fetch(dataUrl("experience.json"))
    .then((response) => response.json())
    .then((data) => {
      const container = document.getElementById("experience-container");
      if (!container) return;
      const group = (label, type) => {
        const rows = data.filter((exp) => exp.type === type);
        if (!rows.length) return "";
        return `<h3 class="cv-group">${label}</h3>` + rows.map((exp) => cvRow({
          when: exp.duration,
          title: exp.role,
          where: exp.organization,
          text: exp.description,
        }, "h4")).join("");
      };
      container.innerHTML = group("Work experience", "work") + group("Education", "education");
    });

  // Load skills
  fetch(dataUrl("skills.json"))
    .then((response) => response.json())
    .then((data) => {
      const container = document.getElementById("skills-container");
      if (!container) return;
      container.innerHTML = data.map(renderSkillRow).join("");
    });
};

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", init);
} else {
  init();
}
