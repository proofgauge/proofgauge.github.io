// Builds charts off the main thread so the page stays smooth. (c) proofgauge.
import { makeChart, preparePalette, verify } from "./engine.js";
import { PALETTES } from "./palettes.js";
const cache = {};
self.onmessage = e => {
  const { id, px, w, h, opt } = e.data;
  try {
    const thread = opt.palette && opt.palette !== "free" ? (cache[opt.palette] ||= preparePalette(PALETTES[opt.palette])) : null;
    const t = performance.now();
    const c = makeChart(new Uint8ClampedArray(px), w, h, { width: opt.width, cellAspect: opt.cellAspect, maxColors: opt.maxColors, thread, cleanup: opt.cleanup });
    const v = verify(c);
    const before = opt.cleanup ? null : c.metrics;
    self.postMessage({ id, chart: { width: c.width, height: c.height, grid: c.grid, palette: c.palette.map(p => ({ code: p.code, name: p.name, rgb: p.rgb, lab: p.lab })), counts: c.counts, metrics: c.metrics }, verify: v, ms: Math.round(performance.now() - t), before }, [c.grid.buffer]);
  } catch (err) { self.postMessage({ id, error: String(err && err.message || err) }); }
};
