// Written instructions with a built-in count check. (c) proofgauge.
// Row-by-row: row 1 is the bottom row. Odd rows are read right to left, even rows left to right (flat work, turning each row).
export function rowInstructions(chart, label) {
  const { width: w, height: h, grid } = chart, out = []; let ok = true;
  for (let r = 1; r <= h; r++) {
    const y = h - r, rtl = r % 2 === 1; const runs = []; let prev = -1, n = 0;
    for (let k = 0; k < w; k++) { const x = rtl ? w - 1 - k : k; const v = grid[y * w + x]; if (v === prev) n++; else { if (n) runs.push([prev, n]); prev = v; n = 1; } }
    runs.push([prev, n]); const total = runs.reduce((s, q) => s + q[1], 0); if (total !== w) ok = false;
    out.push({ row: r, dir: rtl ? "right to left" : "left to right", runs, total });
  }
  return { rows: out, ok, text: out.map(o => "Row " + o.row + " (" + o.dir + "): " + o.runs.map(q => q[1] + " " + label(q[0])).join(", ") + "  [" + o.total + "]").join("\n") };
}
// Corner-to-corner: start at the bottom-right corner; diagonal d has the squares with (distance from right) + (distance from bottom) = d - 1.
// Odd diagonals are read from the bottom-left end upward, even diagonals from the top-right end downward.
export function c2cInstructions(chart, label) {
  const { width: w, height: h, grid } = chart, out = []; let ok = true, all = 0;
  for (let d = 1; d <= w + h - 1; d++) {
    const cells = [];
    for (let i = 0; i < d; i++) { const dx = i, dy = d - 1 - i; if (dx < w && dy < h) cells.push(grid[(h - 1 - dy) * w + (w - 1 - dx)]); }
    const seq = d % 2 ? cells.slice().reverse() : cells; // cells[] runs from the top-right end
    const runs = []; let prev = -1, n = 0; for (const v of seq) { if (v === prev) n++; else { if (n) runs.push([prev, n]); prev = v; n = 1; } } runs.push([prev, n]);
    const total = runs.reduce((s, q) => s + q[1], 0); if (total !== cells.length) ok = false; all += total;
    out.push({ diag: d, runs, total, grow: d <= Math.min(w, h) });
  }
  if (all !== w * h) ok = false;
  return { rows: out, ok, text: out.map(o => "Diagonal " + o.diag + ": " + o.runs.map(q => q[1] + " " + label(q[0])).join(", ") + "  [" + o.total + " blocks]").join("\n") };
}
