let canvas;
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
let phase = 0;
let animation;

function blend(a, b, t) {
  const channels = [16, 8, 0].map((shift) => {
    const start = (a >> shift) & 255;
    return Math.round(start + (((b >> shift) & 255) - start) * t);
  });
  return "rgb(" + channels.join(",") + ")";
}

function draw() {
  const c = canvas;
  if (!c) return;
  let seed = 7,
    r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const h = 180,
    w = Math.round((c.clientWidth * h) / c.clientHeight);
  if (!w) return;
  if (c.width !== w || c.height !== h) {
    c.width = w;
    c.height = h;
  }
  const g = c.getContext("2d"),
    { sin, cos } = Math;
  function box(x, y, a, b, col) {
    g.fillStyle = col;
    g.fillRect(Math.floor(x), Math.floor(y), Math.ceil(a), Math.ceil(b));
  }
  // All layers share a reversible day (0) → twilight (0.5) → night (1) clock.
  const t = phase * phase * (3 - 2 * phase);
  const twilight = (day, dusk, night) =>
    t < 0.5 ? blend(day, dusk, t * 2) : blend(dusk, night, 2 * t - 1);
  const colors = [
    twilight(0x81bcf6, 0xd27689, 0x5555a7),
    twilight(0x639be7, 0x92538a, 0x393b88),
    twilight(0x328dbb, 0x573f75, 0x1c3066),
    twilight(0x207f87, 0x352d57, 0x0c1a40),
  ];
  const grad = g.createLinearGradient(0, 0, 0, 160);
  grad.addColorStop(0, twilight(0x406af6, 0x403b91, 0x080d30));
  grad.addColorStop(0.53, twilight(0x6dbbfb, 0xf48486, 0x32256e));
  grad.addColorStop(0.8, twilight(0x84ccff, 0xffc676, 0x513b98));
  grad.addColorStop(1, twilight(0x95e5ff, 0xffdf9d, 0x674ab2));
  box(0, 0, w, h, grad);
  // Keep random samples constant so stars, trees and flowers never jump.
  const stars = Math.max(0, (t - 0.32) / 0.68);
  for (let i = 0; i < Math.max(60, w * 0.55); i++) {
    g.globalAlpha = i < 60 ? 1 : stars;
    let x = r() * w,
      y = 26 + r() * 107;
    box(x, y, 1, 1, "#fff");
    if (i % 6 === 0) {
      box(x - 1, y, 3, 1, "white");
      box(x, y - 1, 1, 3, "white");
    }
  }
  g.globalAlpha = 1;
  const cloudTop = blend(0xfffdf8, 0xffb395, Math.min(1, t * 2));
  const cloudBase = blend(0xbfe4ff, 0xe68299, Math.min(1, t * 2));
  function cloud(x, y, s) {
    for (let j = 0; j < 2; j++)
      for (let k = -20; k <= 20; k++) {
        let t =
          Math.floor(
            (Math.sqrt(Math.max(0, 100 - (k + 4) ** 2)) * 0.9 +
              Math.sqrt(Math.max(0, 42 - (k - 7) ** 2)) * 0.8 +
              Math.sqrt(Math.max(0, 17 - (k + 14) ** 2)) * 0.8) /
              2,
          ) * 2;
        box(
          x + k * s,
          y - (t + 2) * s + j * -2 * s,
          s,
          (t + 2) * s,
          j ? cloudTop : cloudBase,
        );
      }
  }
  // Opposite arcs meet below the mountain ridge.
  function orb(moon) {
    const angle = ((moon ? 1 - t : t) * Math.PI) / 2;
    const cx = Math.round(w * (0.5 + (moon ? -0.395 : 0.395) * cos(angle)));
    const cy = Math.round(41 + 124 * sin(angle));
    const radius = w < 200 ? 8 : 12;
    if (cy - radius > 144) return;
    const glow = g.createRadialGradient(cx, cy, 0, cx, cy, radius * 3.4);
    glow.addColorStop(0, moon ? "#fff3ba55" : "#ffdd78dd");
    glow.addColorStop(1, moon ? "#fff3ba00" : "#ffdd7800");
    box(cx - radius * 4, cy - radius * 4, 8 * radius, 8 * radius, glow);
    for (let y = -radius; y <= radius; y++) {
      for (let x = -radius; x <= radius; x++) {
        const d = x * x + y * y;
        if (d > radius ** 2) continue;
        if (
          moon &&
          (x - radius * 0.52) ** 2 + (y + radius * 0.35) ** 2 <=
            (radius * 0.91) ** 2
        )
          continue;
        box(
          cx + x,
          cy + y,
          1,
          1,
          moon ? "#fff2ab" : d > (radius - 1) ** 2 ? "#ffbe42" : "#fff18a",
        );
      }
    }
  }
  orb(false);
  orb(true);
  g.globalAlpha = stars;
  for (const [x, y] of [
    [0.29, 28],
    [0.84, 95],
    [0.54, 35],
  ])
    for (let k = 0; k < 10; k++)
      box(w * x + k * 2, y - k, 2, 1, "rgba(175,216,255," + (1 - k / 10) + ")");
  g.globalAlpha = (1 - t) ** 2;
  cloud(w * 0.04, 56, 1.7);
  cloud(w * 0.99, 61, 0.85);
  cloud(w * 0.87, 99, 1.6);
  cloud(w * 0.17, 107, 1);
  for (let x = 0; x < w + 30; x += 20) cloud(x, 143 + r() * 6, 1 + r() * 2);
  g.globalAlpha = 1;
  for (let j = 0; j < 4; j++)
    for (let x = 0; x < w; x++) {
      let y = 131 + j * 8 + sin(x * 0.032 + j * 4) * 9 + cos(x * 0.061 + j) * 4;
      box(x, y, 1, 60, colors[j]);
      if (j >= 2 && r() < 0.16) {
        let t = r() * 11 + 4;
        for (let i = 0; i < t; i++)
          box(x - i * 0.32, y - t + i, i * 0.65 + 1, 4, colors[j]);
      }
    }
  box(0, 158, w, 22, blend(0x212e60, 0x080d29, t));
  box(0, 158, w, 7, blend(0x52b442, 0x15637a, t));
  box(0, 158, w, 3, blend(0xbef13d, 0x61ebc5, t));
  const grass = blend(0xb6ed40, 0x41d5bd, t);
  const edge = blend(0x347451, 0x19405b, t);
  const stone = blend(0x323e77, 0x14204b, t);
  const stem = blend(0x409744, 0x42a695, t);
  for (let i = 0; i < w; i++) {
    let x = r() * w;
    box(x, 158 - r() * 3, 1, 3, grass);
    box(x, 164, 2, r() * 4, edge);
    box(x, 168 + r() * 11, 3, 2, stone);
    if (r() < 0.04) {
      box(x, 154, 1, 4, stem);
      box(x - 1, 153, 3, 2, r() < 0.5 ? "#fff" : "#ffcf33");
    }
  }
  let x = w * 0.87;
  box(x, 119, 2, 39, blend(0x23355f, 0xa4b9da, t));
  box(x - 1, 118, 4, 3, "#ffd848");
  for (let i = 0; i < 16; i++)
    box(x + 2 + i, 122 + i * 0.35, 1, 12 - i * 0.7, "#ff4233");
}
const root = document.documentElement;
const theme = document.querySelector("#theme");
function refreshTheme(animate = false) {
  const night = root.dataset.theme === "dark";
  theme.setAttribute("aria-pressed", night);
  theme.title = night ? "라이트 모드로 전환" : "다크 모드로 전환";
  cancelAnimationFrame(animation);
  if (!canvas) return;
  const target = night ? 1 : 0;
  if (!animate || reducedMotion.matches || phase === target) {
    phase = target;
    draw();
    return;
  }
  const start = phase,
    began = performance.now();
  function step(now) {
    const elapsed = Math.max(0, now - began) / 2000;
    phase =
      start +
      Math.sign(target - start) * Math.min(Math.abs(target - start), elapsed);
    draw();
    if (phase !== target) animation = requestAnimationFrame(step);
  }
  animation = requestAnimationFrame(step);
}
reducedMotion.addEventListener("change", () => refreshTheme());
theme.addEventListener("click", () => {
  root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark";
  try {
    if (systemTheme.matches === (root.dataset.theme === "dark")) {
      sessionStorage.removeItem("jmh-theme");
    } else {
      sessionStorage.setItem("jmh-theme", root.dataset.theme);
    }
  } catch {}
  refreshTheme(true);
});
systemTheme.addEventListener("change", () => {
  try {
    sessionStorage.removeItem("jmh-theme");
  } catch {}
  root.dataset.theme = systemTheme.matches ? "dark" : "light";
  refreshTheme(true);
});
window.addEventListener("resize", draw);
window.addEventListener("pageshow", (event) => {
  if (event.persisted) {
    root.dataset.theme = preferredTheme();
    refreshTheme();
  }
});

function readingGuide(article) {
  const headings = [...article.querySelectorAll("h1,h2,h3")];
  if (!headings.length) return;
  const toc = document.querySelector("#toc");
  const panel = toc.closest("details");
  const mobile = matchMedia("(max-width: 960px)");
  const meter = panel.querySelector("progress");
  const label = panel.querySelector("#location");
  const percent = panel.querySelector("#percent");
  function fit() {
    panel.open = !mobile.matches;
  }
  fit();
  mobile.addEventListener("change", fit);
  const links = headings.map((heading, i) => {
    if (!heading.id) heading.id = "section-" + i;
    const link = document.createElement("a");
    link.href = "#" + encodeURIComponent(heading.id);
    link.textContent = heading.textContent;
    link.className = heading.localName;
    link.addEventListener("click", () => {
      if (mobile.matches) panel.open = false;
    });
    toc.append(link);
    return link;
  });
  let previous = -1;
  function update() {
    const rect = article.getBoundingClientRect();
    const distance = rect.height - innerHeight;
    meter.value =
      distance <= 0
        ? 100
        : Math.round(100 * Math.min(1, Math.max(0, -rect.top / distance)));
    percent.textContent = meter.value + "%";
    let index = 0;
    for (let i = 1; i < headings.length; i++) {
      if (headings[i].getBoundingClientRect().top > 112) break;
      index = i;
    }
    if (rect.bottom <= innerHeight + 1) index = headings.length - 1;
    if (previous === index) return;
    links[previous]?.removeAttribute("aria-current");
    const active = links[index];
    active.setAttribute("aria-current", "location");
    label.textContent = active.textContent;
    previous = index;
    const offset =
      active.getBoundingClientRect().top - toc.getBoundingClientRect().top;
    if (offset < 0 || offset + active.offsetHeight > toc.clientHeight)
      toc.scrollTop += offset - toc.clientHeight / 2;
  }
  window.addEventListener("scroll", update, { passive: true });
  window.addEventListener("resize", update);
  const observer = new ResizeObserver(update);
  observer.observe(article);
  update();
  return () => {
    observer.disconnect();
    mobile.removeEventListener("change", fit);
    window.removeEventListener("scroll", update);
    window.removeEventListener("resize", update);
  };
}

function selectSkill(event) {
  const button = event.target.closest("button[data-info]");
  if (!button) return;
  const inventory = button.closest(".inventory");
  for (const slot of inventory.querySelectorAll("button")) {
    slot.setAttribute("aria-pressed", slot === button);
  }
  inventory.querySelector(".skill-info b").textContent =
    button.textContent.trim();
  inventory.querySelector(".skill-info span").textContent = button.dataset.info;
}

document.addEventListener("click", selectSkill);

// Keep the selected game when returning from a project via browser history.
let selectedGame;
function mountShelf() {
  const shelf = document.querySelector(".shelf");
  if (!shelf) return;
  const games = [...shelf.querySelectorAll(".cart")];
  if (!games.length) return;
  const details = shelf.querySelectorAll(".game-info");
  const controls = shelf.querySelectorAll("[data-step]");
  const play = shelf.querySelector(".shelf-play");
  const rack = shelf.querySelector(".rack");
  let current = Math.max(
    0,
    games.findIndex((game) => game.id === selectedGame),
  );

  function choose(index) {
    current = (index + games.length) % games.length;
    selectedGame = games[current].id;
    play.href = details[current].dataset.url;
    play.setAttribute(
      "aria-label",
      "A PLAY · " + games[current].getAttribute("aria-label"),
    );
    games.forEach((game, i) => {
      game.setAttribute("aria-pressed", current === i);
      details[i].hidden = current !== i;
    });
    if (rack.scrollWidth > rack.clientWidth) {
      const game = games[current];
      rack.scrollLeft =
        game.offsetLeft + (game.offsetWidth - rack.clientWidth) / 2;
    }
  }

  games.forEach((game, index) =>
    game.addEventListener("click", () => choose(index)),
  );
  controls.forEach((button) =>
    button.addEventListener("click", () =>
      choose(current + Number(button.dataset.step)),
    ),
  );
  shelf.addEventListener("keydown", (event) => {
    if (event.altKey || event.metaKey || event.ctrlKey) return;
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -1, ArrowDown: 1 }[
      event.key
    ];
    if (!step) return;
    event.preventDefault();
    choose(current + step);
    games[current].focus({ preventScroll: true });
  });
  choose(current);
}

// Preserve the selected story across the site's in-page navigation.
let selectedStory;
function mountBlog() {
  const store = document.querySelector(".blog-store");
  if (!store) return;
  const slides = [...store.querySelectorAll(".store-slide")];
  if (!slides.length) return;
  const dots = store.querySelectorAll("[data-slide]");
  const filters = store.querySelectorAll("[data-filter]");
  const entries = [...store.querySelectorAll(".store-entry")];
  const count = store.querySelector(".store-bar small");
  let current = 0;

  function choose(index) {
    current = (index + slides.length) % slides.length;
    selectedStory = slides[current].href;
    slides.forEach((slide, i) => {
      if (current === i) slide.removeAttribute("aria-hidden");
      else slide.setAttribute("aria-hidden", "true");
    });
    dots.forEach((dot, i) => dot.setAttribute("aria-pressed", current === i));
  }

  function filter(topic) {
    filters.forEach((button) =>
      button.setAttribute("aria-pressed", button.dataset.filter === topic),
    );
    entries.forEach((entry) => {
      entry.hidden = !!topic && entry.dataset.topic !== topic;
    });
    const total = entries.filter((entry) => !entry.hidden).length;
    count.textContent =
      String(total).padStart(2, "0") + (total === 1 ? " POST" : " POSTS");
    const index = slides.findIndex((slide) => slide.dataset.topic === topic);
    if (topic && index >= 0) choose(index);
  }

  store.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button) return;
    const { shift, slide, filter: topic } = button.dataset;
    if (shift) choose(current + Number(shift));
    if (slide !== undefined) choose(Number(slide));
    if (topic !== undefined) filter(topic);
  });
  choose(
    Math.max(
      0,
      slides.findIndex((slide) => slide.href === selectedStory),
    ),
  );
}

let stopGuide;
function mountPage() {
  stopGuide?.();
  mountShelf();
  mountBlog();
  canvas = document.querySelector(".sky canvas");
  refreshTheme();
  const article = document.querySelector("article");
  stopGuide = article ? readingGuide(article) : null;
}
mountPage();
