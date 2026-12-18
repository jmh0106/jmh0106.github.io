(() => {
  const layer = document.querySelector("#transition");
  const tiles = layer.querySelector("canvas");
  const context = tiles.getContext("2d");
  if (!context) return;
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const key = "jmh-transition";
  const duration = 260;
  let frame,
    timeout,
    leaving = false;

  function clear() {
    cancelAnimationFrame(frame);
    clearTimeout(timeout);
    leaving = false;
    layer.hidden = true;
    layer.style.backgroundColor = "";
    try {
      sessionStorage.removeItem(key);
    } catch {}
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
    const size = Math.max(24, Math.round(innerWidth / 30));
    const cols = (tiles.width = Math.ceil(innerWidth / size));
    const rows = (tiles.height = Math.max(1, Math.ceil((innerHeight - top) / size)));
    const palette =
      document.documentElement.dataset.theme === "dark"
        ? ["#14204c", "#243678", "#4258a5", "#899bff"]
        : ["#4575eb", "#548dff", "#86b9ff", "#bce5ff"];
    const start = performance.now();
    function paint(now) {
      const t = Math.min(1, Math.max(0, (now - start) / duration));
      const edge = (cols + rows + 6) * t - 3;
      context.clearRect(0, 0, cols, rows);
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          const jitter = ((x * 17 + y * 31 + x * y * 13) % 5) - 2;
          const depth =
            Math.floor(edge - (x + rows - 1 - y + jitter)) * (opening ? -1 : 1);
          if (depth <= 0) continue;
          context.fillStyle = palette[Math.max(0, 4 - depth)];
          context.fillRect(x, y, 1, 1);
        }
      }
      const progress = opening ? t : t - 1;
      layer.style.setProperty(
        "--run-x",
        progress * Math.min(180, innerWidth * 0.36) + "px",
      );
      layer.style.setProperty(
        "--run-opacity",
        Math.min(1, (1 - Math.abs(progress)) * 3),
      );
      if (t < 1) frame = requestAnimationFrame(paint);
      else done();
    }
    paint(start);
  }

  // A real document navigation keeps native history, deep links and scroll restoration.
  try {
    const arriving = sessionStorage.getItem(key) === location.href;
    sessionStorage.removeItem(key);
    if (arriving && !motion.matches) {
      layer.hidden = false;
      layer.style.backgroundColor =
        document.documentElement.dataset.theme === "dark"
          ? "#14204c"
          : "#4575eb";
      document.addEventListener(
        "DOMContentLoaded",
        () => {
          if (leaving) return;
          layer.style.backgroundColor = "";
          wipe(true, clear);
        },
        { once: true },
      );
    }
  } catch {}

  document.addEventListener("click", (event) => {
    const link = event.target.closest(
      "header a, .play, .section a, a.row, a.back",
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
    if (leaving) {
      event.preventDefault();
      return;
    }
    try {
      sessionStorage.setItem(key, link.href);
    } catch {
      return;
    }
    event.preventDefault();
    leaving = true;
    layer.style.backgroundColor = "";
    const hint = document.createElement("link");
    hint.rel = "prefetch";
    hint.href = link.href;
    document.head.append(hint);
    wipe(false, () => {
      location.assign(link.href);
      // Recover if the visitor cancels a slow navigation.
      timeout = setTimeout(clear, 8000);
    });
  });
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) clear();
  });
})();
