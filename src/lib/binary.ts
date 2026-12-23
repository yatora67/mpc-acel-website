let running: (() => void) | undefined;

/** The way to a part far away: ones and zeros pop up from the top of the screen to the bottom, and are gone when the camera lands. */
export function binary() {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.dataset.machine !== "ready") return;
  running?.();
  const canvas = document.createElement("canvas"), W = canvas.width = innerWidth, H = canvas.height = innerHeight, c = canvas.getContext("2d")!;
  canvas.className = "binary"; canvas.ariaHidden = "true"; document.body.append(canvas);
  const size = Math.round(Math.min(40, Math.max(24, W / 26))), across = Math.ceil(W / size), down = Math.ceil(H / size);
  const digits = ["0", "1"].map((digit) => {
    const one = document.createElement("canvas"); one.width = one.height = size * 2;
    const d = one.getContext("2d")!; d.font = `700 ${size * 1.5}px "Sofia Sans Variable", system-ui, sans-serif`; d.textAlign = "center"; d.textBaseline = "middle"; d.fillStyle = "#c9d3fb"; d.fillText(digit, size, size * 1.08);
    return one;
  });
  // Each square starts a little by chance, so the edge is ragged. In milliseconds.
  const cells = Array.from({ length: across * down }, (_, i) => ({ x: (i % across) * size, y: Math.floor(i / across) * size, digit: digits[Math.random() < 0.5 ? 0 : 1], from: (Math.floor(i / across) / down) * 520 + Math.random() * 150, bright: 0.35 + Math.random() * 0.65 }));
  const LIFE = 400, start = performance.now(); let frame = 0;
  const stop = running = () => { cancelAnimationFrame(frame); canvas.remove(); if (running === stop) running = undefined; };
  const draw = (now: number) => {
    const t = now - start; if (t > 520 + 150 + LIFE) return stop();
    c.clearRect(0, 0, W, H);
    for (const { x, y, digit, from, bright } of cells) {
      const f = (t - from) / LIFE; if (f <= 0 || f >= 1) continue;
      const pop = f < 0.3 ? 1.3 * Math.sin((f / 0.3) * (Math.PI / 2)) : 1 + 0.3 * Math.max(0, 1 - (f - 0.3) / 0.15), seen = f < 0.55 ? 1 : 1 - (f - 0.55) / 0.45, s = size * pop;
      c.globalAlpha = Math.min(1, f / 0.12) * seen * 0.82; c.fillStyle = "#0d1640"; c.fillRect(x, y, size, size);
      c.globalAlpha = seen * bright; c.drawImage(digit, x + (size - s) / 2, y + (size - s) / 2, s, s);
    }
    frame = requestAnimationFrame(draw);
  };
  frame = requestAnimationFrame(draw);
}
