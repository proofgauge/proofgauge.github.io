// Picotine chart engine. Original code (c) proofgauge. Runs in the browser and in Node; no DOM needed.
// Input: RGBA pixels. Output: a grid of palette indices, the palette, and quality numbers.

const SRGB2LIN = new Float32Array(256);
for (let i = 0; i < 256; i++) { const c = i / 255; SRGB2LIN[i] = c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
function linToSrgb(v) { v = v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055; return Math.max(0, Math.min(255, Math.round(v * 255))); }
function fLab(t) { return t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116; }
export function linToLab(r, g, b) {
  const x = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047, y = 0.2126 * r + 0.7152 * g + 0.0722 * b, z = (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883;
  const fx = fLab(x), fy = fLab(y), fz = fLab(z);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}
export function rgbToLab(r, g, b) { return linToLab(SRGB2LIN[r], SRGB2LIN[g], SRGB2LIN[b]); }
export function labToRgb(L, a, bb) {
  const fy = (L + 16) / 116, fx = fy + a / 500, fz = fy - bb / 200;
  const inv = t => (t * t * t > 0.008856 ? t * t * t : (t - 16 / 116) / 7.787);
  const x = inv(fx) * 0.95047, y = inv(fy), z = inv(fz) * 1.08883;
  const r = 3.2406 * x - 1.5372 * y - 0.4986 * z, g = -0.9689 * x + 1.8758 * y + 0.0415 * z, b = 0.0557 * x - 0.204 * y + 1.057 * z;
  return [linToSrgb(r), linToSrgb(g), linToSrgb(b)];
}
// CIE94-style distance (graphic arts): closer to how people see than plain Lab distance, much cheaper than CIEDE2000.
export function dE(L1, a1, b1, L2, a2, b2) {
  const dL = L1 - L2, C1 = Math.hypot(a1, b1), C2 = Math.hypot(a2, b2), dC = C1 - C2;
  const da = a1 - a2, db = b1 - b2; let dH2 = da * da + db * db - dC * dC; if (dH2 < 0) dH2 = 0;
  const sC = 1 + 0.045 * C1, sH = 1 + 0.015 * C1;
  return Math.sqrt(dL * dL + (dC / sC) * (dC / sC) + dH2 / (sH * sH));
}

// Average the photo into gridW x gridH cells (area average in linear light). Returns Float32Array Lab (3 per cell).
export function sampleGrid(px, w, h, gw, gh) {
  const out = new Float32Array(gw * gh * 3);
  for (let gy = 0; gy < gh; gy++) {
    const y0 = Math.floor(gy * h / gh), y1 = Math.max(y0 + 1, Math.floor((gy + 1) * h / gh));
    for (let gx = 0; gx < gw; gx++) {
      const x0 = Math.floor(gx * w / gw), x1 = Math.max(x0 + 1, Math.floor((gx + 1) * w / gw));
      let r = 0, g = 0, b = 0, n = 0;
      const sy = Math.max(1, ((y1 - y0) / 6) | 0), sx = Math.max(1, ((x1 - x0) / 6) | 0);
      for (let y = y0; y < y1; y += sy) for (let x = x0; x < x1; x += sx) {
        const i = (y * w + x) * 4, al = px[i + 3] / 255;
        r += SRGB2LIN[px[i]] * al + (1 - al); g += SRGB2LIN[px[i + 1]] * al + (1 - al); b += SRGB2LIN[px[i + 2]] * al + (1 - al); n++;
      }
      const lab = linToLab(r / n, g / n, b / n), o = (gy * gw + gx) * 3;
      out[o] = lab[0]; out[o + 1] = lab[1]; out[o + 2] = lab[2];
    }
  }
  return out;
}

// Edge-preserving smoothing: evens out fur, grass and photo noise (the main cause of confetti) but keeps outlines.
export function smooth(lab, gw, gh, passes, sigmaR) {
  let src = lab, dst = new Float32Array(lab.length);
  const R = 2, sR2 = 2 * sigmaR * sigmaR, sS2 = 2 * 1.4 * 1.4;
  for (let p = 0; p < passes; p++) {
    for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
      const o = (y * gw + x) * 3, L = src[o], A = src[o + 1], B = src[o + 2];
      let sw = 0, sl = 0, sa = 0, sb = 0;
      for (let dy = -R; dy <= R; dy++) { const yy = y + dy; if (yy < 0 || yy >= gh) continue;
        for (let dx = -R; dx <= R; dx++) { const xx = x + dx; if (xx < 0 || xx >= gw) continue;
          const q = (yy * gw + xx) * 3, d = dE(L, A, B, src[q], src[q + 1], src[q + 2]);
          const wgt = Math.exp(-(dx * dx + dy * dy) / sS2 - d * d / sR2);
          sw += wgt; sl += wgt * src[q]; sa += wgt * src[q + 1]; sb += wgt * src[q + 2]; } }
      dst[o] = sl / sw; dst[o + 1] = sa / sw; dst[o + 2] = sb / sw;
    }
    const t = src === lab ? new Float32Array(lab.length) : src; src = dst; dst = t;
  }
  return src;
}

function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; }; }

// Pick k colours with k-means in Lab (k-means++ start, fixed seed so the same photo gives the same chart).
export function kmeans(lab, n, k, iters = 14, seed = 7) {
  const rand = rng(seed), cents = [];
  const step = Math.max(1, Math.floor(n / 6000)), idx = []; for (let i = 0; i < n; i += step) idx.push(i);
  const m = idx.length; const dist = new Float32Array(m).fill(1e9);
  let first = idx[Math.floor(rand() * m)]; cents.push([lab[first * 3], lab[first * 3 + 1], lab[first * 3 + 2]]);
  while (cents.length < k) {
    const c = cents[cents.length - 1]; let tot = 0;
    for (let j = 0; j < m; j++) { const i = idx[j] * 3; const d = dE(lab[i], lab[i + 1], lab[i + 2], c[0], c[1], c[2]); if (d * d < dist[j]) dist[j] = d * d; tot += dist[j]; }
    if (tot <= 0) break; let r = rand() * tot, j = 0; for (; j < m - 1; j++) { r -= dist[j]; if (r <= 0) break; }
    const i = idx[j] * 3; cents.push([lab[i], lab[i + 1], lab[i + 2]]);
  }
  for (let it = 0; it < iters; it++) {
    const acc = cents.map(() => [0, 0, 0, 0]);
    for (let j = 0; j < m; j++) { const i = idx[j] * 3; let best = 0, bd = 1e9;
      for (let c = 0; c < cents.length; c++) { const d = dE(lab[i], lab[i + 1], lab[i + 2], cents[c][0], cents[c][1], cents[c][2]); if (d < bd) { bd = d; best = c; } }
      const a = acc[best]; a[0] += lab[i]; a[1] += lab[i + 1]; a[2] += lab[i + 2]; a[3]++; }
    for (let c = 0; c < cents.length; c++) if (acc[c][3]) cents[c] = [acc[c][0] / acc[c][3], acc[c][1] / acc[c][3], acc[c][2] / acc[c][3]];
  }
  return cents;
}

function nearest(L, A, B, pal, allowed) {
  let best = -1, bd = 1e9;
  for (let c = 0; c < pal.length; c++) { if (allowed && !allowed[c]) continue; const p = pal[c].lab; const d = dE(L, A, B, p[0], p[1], p[2]); if (d < bd) { bd = d; best = c; } }
  return best;
}

// Prepare a palette list [{code,name,rgb:[r,g,b]}] -> adds lab.
export function preparePalette(list) { return list.map(c => ({ ...c, lab: rgbToLab(c.rgb[0], c.rgb[1], c.rgb[2]) })); }

// Choose up to k colours. With a thread/bead palette, k-means centres are snapped to real colours.
export function choosePalette(lab, n, k, thread) {
  const cents = kmeans(lab, n, Math.min(k, n));
  if (!thread) return cents.map((c, i) => { const rgb = labToRgb(c[0], c[1], c[2]); return { code: "", name: "", rgb, lab: rgbToLab(rgb[0], rgb[1], rgb[2]) }; });
  const used = new Map();
  for (const c of cents) { const t = nearest(c[0], c[1], c[2], thread); if (t >= 0) used.set(t, (used.get(t) || 0) + 1); }
  // refine: assign cells to chosen threads, recompute means, re-snap (2 rounds)
  let chosen = [...used.keys()];
  for (let round = 0; round < 2; round++) {
    const acc = chosen.map(() => [0, 0, 0, 0]); const pal = chosen.map(t => thread[t]);
    const step = Math.max(1, Math.floor(n / 6000));
    for (let i = 0; i < n; i += step) { const c = nearest(lab[i * 3], lab[i * 3 + 1], lab[i * 3 + 2], pal); const a = acc[c]; a[0] += lab[i * 3]; a[1] += lab[i * 3 + 1]; a[2] += lab[i * 3 + 2]; a[3]++; }
    const next = new Set();
    for (let c = 0; c < chosen.length; c++) { if (!acc[c][3]) continue; next.add(nearest(acc[c][0] / acc[c][3], acc[c][1] / acc[c][3], acc[c][2] / acc[c][3], thread)); }
    chosen = [...next];
  }
  return chosen.map(t => thread[t]);
}

export function assign(lab, n, pal) { const g = new Uint16Array(n); for (let i = 0; i < n; i++) g[i] = nearest(lab[i * 3], lab[i * 3 + 1], lab[i * 3 + 2], pal); return g; }

const N8 = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];
// Confetti cleanup. strength 0 = off, 1 = light, 2 = normal, 3 = strong.
export function cleanup(grid, lab, gw, gh, pal, strength) {
  if (!strength) return grid;
  const minSize = [0, 2, 3, 5][strength], protect = [0, 34, 42, 60][strength];
  const n = gw * gh;
  for (let round = 0; round < 3; round++) {
    // A) single stitches with no same-coloured neighbour (8 directions)
    let changed = 0;
    for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
      const i = y * gw + x, c = grid[i]; const cnt = new Map(); let same = 0;
      for (const [dx, dy] of N8) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= gw || yy >= gh) continue; const v = grid[yy * gw + xx]; if (v === c) same++; else cnt.set(v, (cnt.get(v) || 0) + 1); }
      if (same > 0 || !cnt.size) continue;
      let best = -1, bs = 1e9, minD = 1e9;
      for (const [v, k] of cnt) { const p = pal[v].lab; const d = dE(lab[i * 3], lab[i * 3 + 1], lab[i * 3 + 2], p[0], p[1], p[2]); if (d < minD) minD = d; const s = d / (1 + 0.6 * k); if (s < bs) { bs = s; best = v; } }
      if (minD > protect) continue; // a strong, deliberate highlight (e.g. a catchlight in an eye) is kept
      grid[i] = best; changed++;
    }
    // B) tiny islands (4-connected) smaller than minSize
    const comp = new Int32Array(n).fill(-1), stack = new Int32Array(n);
    for (let s = 0; s < n; s++) {
      if (comp[s] >= 0) continue; const c = grid[s]; let sp = 0, size = 0; stack[sp++] = s; comp[s] = s; const members = [];
      while (sp) { const i = stack[--sp]; members.push(i); size++; const x = i % gw, y = (i / gw) | 0;
        if (x > 0 && comp[i - 1] < 0 && grid[i - 1] === c) { comp[i - 1] = s; stack[sp++] = i - 1; }
        if (x < gw - 1 && comp[i + 1] < 0 && grid[i + 1] === c) { comp[i + 1] = s; stack[sp++] = i + 1; }
        if (y > 0 && comp[i - gw] < 0 && grid[i - gw] === c) { comp[i - gw] = s; stack[sp++] = i - gw; }
        if (y < gh - 1 && comp[i + gw] < 0 && grid[i + gw] === c) { comp[i + gw] = s; stack[sp++] = i + gw; } }
      if (size >= minSize) continue;
      let mL = 0, mA = 0, mB = 0; for (const i of members) { mL += lab[i * 3]; mA += lab[i * 3 + 1]; mB += lab[i * 3 + 2]; } mL /= size; mA /= size; mB /= size;
      const border = new Map();
      for (const i of members) { const x = i % gw, y = (i / gw) | 0;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= gw || yy >= gh) continue; const v = grid[yy * gw + xx]; if (v !== c) border.set(v, (border.get(v) || 0) + 1); } }
      if (!border.size) continue;
      let best = -1, bs = 1e9, minD = 1e9;
      for (const [v, k] of border) { const p = pal[v].lab; const d = dE(mL, mA, mB, p[0], p[1], p[2]); if (d < minD) minD = d; const sc = d / (1 + 0.35 * k); if (sc < bs) { bs = sc; best = v; } }
      if (minD > protect) continue;
      for (const i of members) grid[i] = best; changed++;
    }
    if (!changed) break;
  }
  return grid;
}

// Drop unused colours, sort by stitch count (most used first). Returns {grid, palette, counts}.
export function compact(grid, pal) {
  const cnt = new Array(pal.length).fill(0); for (const v of grid) cnt[v]++;
  const order = pal.map((p, i) => i).filter(i => cnt[i] > 0).sort((a, b) => cnt[b] - cnt[a]);
  const map = new Map(order.map((o, j) => [o, j])); const g = new Uint16Array(grid.length);
  for (let i = 0; i < grid.length; i++) g[i] = map.get(grid[i]);
  return { grid: g, palette: order.map(o => pal[o]), counts: order.map(o => cnt[o]) };
}

// Quality numbers shown to the user and used in our public comparison.
export function metrics(grid, gw, gh, palLab, truthLab) {
  let iso4 = 0, iso8 = 0, de = 0;
  for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
    const i = y * gw + x, c = grid[i]; let s4 = 0, s8 = 0;
    for (const [dx, dy] of N8) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= gw || yy >= gh) continue; if (grid[yy * gw + xx] === c) { s8++; if (!dx || !dy) s4++; } }
    if (!s4) iso4++; if (!s8) iso8++;
    if (truthLab) { const p = palLab[c]; de += dE(truthLab[i * 3], truthLab[i * 3 + 1], truthLab[i * 3 + 2], p[0], p[1], p[2]); }
  }
  const n = gw * gh;
  return { stitches: n, confettiPer1000: +(iso8 * 1000 / n).toFixed(2), loosePer1000: +(iso4 * 1000 / n).toFixed(2), meanDeltaE: truthLab ? +(de / n).toFixed(2) : null, colors: new Set(grid).size };
}

// Grid height from photo shape. cellAspect = stitch width / stitch height (1 for cross-stitch; knitting is usually wider than tall).
export function gridHeight(w, h, gw, cellAspect = 1) { return Math.max(1, Math.round(gw * (h / w) * cellAspect)); }

// The whole pipeline.
export function makeChart(px, w, h, opt) {
  const gw = opt.width, gh = opt.height || gridHeight(w, h, gw, opt.cellAspect || 1), n = gw * gh;
  const raw = sampleGrid(px, w, h, gw, gh);
  const st = opt.cleanup ?? 2;
  const sm = st ? smooth(raw, gw, gh, st >= 3 ? 2 : 1, [0, 5, 7, 9][st]) : raw;
  const pal0 = choosePalette(sm, n, opt.maxColors, opt.thread || null);
  let grid = assign(sm, n, pal0);
  grid = cleanup(grid, sm, gw, gh, pal0, st);
  const c = compact(grid, pal0);
  const m = metrics(c.grid, gw, gh, c.palette.map(p => p.lab), raw);
  return { width: gw, height: gh, grid: c.grid, palette: c.palette, counts: c.counts, metrics: m, truth: raw };
}

// Proof: the per-colour counts add up to the whole chart, every square has a colour from the key, and nothing is unaccounted for.
export function verify(chart) {
  const n = chart.width * chart.height, sum = chart.counts.reduce((a, b) => a + b, 0);
  let ok = sum === n && chart.grid.length === n;
  const recount = new Array(chart.palette.length).fill(0);
  for (const v of chart.grid) { if (v >= chart.palette.length) { ok = false; continue; } recount[v]++; }
  for (let i = 0; i < recount.length; i++) if (recount[i] !== chart.counts[i]) ok = false;
  return { ok, total: sum, expected: n };
}
