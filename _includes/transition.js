(() => {
  const layer = document.querySelector("#transition");
  const tiles = layer.querySelector("canvas");
  const context = tiles.getContext("2d");
  if (!context) return;
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const duration = 260;
  document.body.style.setProperty("--wipe-time", duration + "ms");
  const main = document.querySelector("main");
  const menu = document.querySelector("header nav");
  const pages = new Map();
  const path = () => location.pathname + location.search;
  let current = path();
  let frame, pending;

  function snapshot(doc) {
    return {
      title: doc.title,
      home: doc.body.classList.contains("home"),
      active: doc
        .querySelector("header nav [aria-current]")
        ?.getAttribute("href"),
      content: doc.querySelector("main").innerHTML,
    };
  }
  // Cache the original markup before the reading guide adds links.
  pages.set(current, snapshot(document));

  function show(page) {
    current = path();
    document.title = page.title;
    document.body.classList.toggle("home", page.home);
    for (const link of menu.querySelectorAll("a")) {
      if (link.getAttribute("href") === page.active)
        link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    }
    main.innerHTML = page.content;
    mountPage();
  }

  function clear() {
    cancelAnimationFrame(frame);
    pending?.abort();
    pending = null;
    layer.hidden = true;
    main.style.removeProperty("clip-path");
  }

  // One canvas pixel per tile, with a stepped wave from southwest to northeast.
  function wipe(opening, done) {
    cancelAnimationFrame(frame);
    const top = Math.max(
      0,
      document.querySelector("header").getBoundingClientRect().bottom,
    );
    layer.style.top = top + "px";
    layer.hidden = false;
    const offset = top - main.getBoundingClientRect().top;
    const size = Math.max(24, Math.round(innerWidth / 30));
    const cols = (tiles.width = Math.ceil(innerWidth / size));
    const rows = (tiles.height = Math.max(
      1,
      Math.ceil((innerHeight - top) / size),
    ));
    const height = layer.clientHeight;
    const rowHeight = height / rows;
    const palette =
      document.documentElement.dataset.theme === "dark"
        ? ["#899bff", "#4258a5", "#24367899"]
        : ["#bce5ff", "#86b9ff", "#548dff77"];
    let previous,
      elapsed = 0;
    function paint(now) {
      // A long layout or backgrounded tab must not skip the reveal.
      if (previous !== undefined)
        elapsed += Math.max(0, Math.min(34, now - previous));
      previous = now;
      const t = Math.min(1, elapsed / duration);
      const edge = (cols + rows + 12) * t - 6;
      context.clearRect(0, 0, cols, rows);
      // Clip the page behind the moving tiles so the runner and header
      // share the actual page background, including gradients.
      const side = opening ? "0%" : "100%";
      const points = [side + " " + offset + "px"];
      for (let y = 0; y < rows; y++) {
        let boundary = opening ? cols : 0;
        for (let x = 0; x < cols; x++) {
          const jitter = ((x * 17 + y * 31 + x * y * 13) % 5) - 2;
          const depth =
            Math.floor(edge - (x + rows - 1 - y + jitter)) * (opening ? -1 : 1);
          if (depth <= 0) continue;
          boundary = opening ? Math.min(boundary, x) : x + 1;
          if (depth > palette.length) continue;
          context.fillStyle = palette[depth - 1];
          context.fillRect(x, y, 1, 1);
        }
        const left = (boundary / cols) * 100 + "% ";
        points.push(left + (offset + y * rowHeight) + "px");
        points.push(left + (offset + (y + 1) * rowHeight) + "px");
      }
      points.push(side + " " + (offset + height) + "px");
      main.style.clipPath = "polygon(" + points.join(",") + ")";
      const progress = opening ? t : t - 1;
      layer.style.setProperty(
        "--run-x",
        progress * Math.min(180, innerWidth * 0.36) + "px",
      );
      layer.style.setProperty(
        "--run-opacity",
        Math.min(1, (1 - Math.abs(progress)) * 2),
      );
      if (t < 1) frame = requestAnimationFrame(paint);
      else done();
    }
    paint(performance.now());
  }

  async function navigate(url) {
    const request = new AbortController();
    pending = request;
    const covered = new Promise((resolve) => wipe(false, resolve));
    const timeout = setTimeout(() => request.abort(), 10000);
    try {
      const response = await fetch(url, { signal: request.signal });
      if (!response.ok || response.redirected)
        throw new Error("Navigation failed");
      const doc = new DOMParser().parseFromString(
        await response.text(),
        "text/html",
      );
      const page = snapshot(doc);
      // Keep the same running sprite visible until BOTH the cover and fetch finish.
      await covered;
      if (pending !== request) return;
      history.pushState(null, "", url);
      pages.set(path(), page);
      scrollTo(0, 0);
      show(page);
      main.focus({ preventScroll: true });
      wipe(true, clear);
    } catch {
      if (pending !== request) return;
      clear();
      location.assign(url);
    } finally {
      clearTimeout(timeout);
    }
  }

  document.addEventListener("click", (event) => {
    const link = event.target.closest(
      "header a, .play, .section a, a.row, a.back, a.quest, a.shelf-play, a.shelf-home, .blog-store a",
    );
    if (
      !link ||
      motion.matches ||
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      link.target ||
      link.hasAttribute("download") ||
      link.origin !== location.origin ||
      link.hash ||
      link.pathname === location.pathname
    )
      return;
    if (typeof mountPage !== "function") return;
    event.preventDefault();
    if (!pending) navigate(link.href);
  });

  window.addEventListener("popstate", () => {
    clear();
    if (current === path()) return;
    const page = pages.get(path());
    if (page) show(page);
    else location.reload();
  });
  window.addEventListener("pagehide", clear);
})();
