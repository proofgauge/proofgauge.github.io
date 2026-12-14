// Drawing charts on a canvas. (c) proofgauge.
export function textColor(rgb) { const [r, g, b] = rgb; return (0.299 * r + 0.587 * g + 0.114 * b) > 150 ? "#1b1a19" : "#ffffff"; }
const css = c => "rgb(" + c[0] + "," + c[1] + "," + c[2] + ")";

// One pixel per stitch: used for the zoomed-out view and thumbnails.
export function colorMap(chart) {
  const c = document.createElement("canvas"); c.width = chart.width; c.height = chart.height;
  const x = c.getContext("2d"), im = x.createImageData(chart.width, chart.height);
  for (let i = 0; i < chart.grid.length; i++) { const p = chart.palette[chart.grid[i]].rgb; im.data[i * 4] = p[0]; im.data[i * 4 + 1] = p[1]; im.data[i * 4 + 2] = p[2]; im.data[i * 4 + 3] = 255; }
  x.putImageData(im, 0, 0); return c;
}

// Draw the visible part of the chart. v = {cw, ch (cell width/height in px), ox, oy (scroll in px), mode, board}
export function drawChart(ctx, chart, v, symbols, map) {
  const W = ctx.canvas.width, H = ctx.canvas.height; ctx.fillStyle = "#f3efe8"; ctx.fillRect(0, 0, W, H);
  const { cw, ch } = v; const x0 = Math.max(0, Math.floor(v.ox / cw)), y0 = Math.max(0, Math.floor(v.oy / ch));
  const x1 = Math.min(chart.width, Math.ceil((v.ox + W) / cw)), y1 = Math.min(chart.height, Math.ceil((v.oy + H) / ch));
  const detailed = cw >= 9 && ch >= 9;
  if (!detailed || v.mode === "color") {
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(map, x0, y0, x1 - x0, y1 - y0, x0 * cw - v.ox, y0 * ch - v.oy, (x1 - x0) * cw, (y1 - y0) * ch);
  }
  if (detailed) {
    const fs = Math.floor(Math.min(cw, ch) * 0.68); ctx.font = "600 " + fs + "px ui-monospace, Menlo, Consolas, monospace"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      const k = chart.grid[y * chart.width + x], p = chart.palette[k], px = x * cw - v.ox, py = y * ch - v.oy;
      if (v.mode === "symbols") { ctx.fillStyle = "#fff"; ctx.fillRect(px, py, cw, ch); }
      else if (v.mode === "both") { ctx.fillStyle = css(p.rgb); ctx.fillRect(px, py, cw, ch); }
      if (v.mode !== "color") { ctx.fillStyle = v.mode === "symbols" ? "#1b1a19" : textColor(p.rgb); ctx.fillText(symbols[k], px + cw / 2, py + ch / 2 + 0.5); }
    }
    ctx.lineWidth = 1;
    for (let x = x0; x <= x1; x++) { const px = Math.round(x * cw - v.ox) + 0.5; ctx.strokeStyle = x % 10 === 0 ? "rgba(20,20,20,.75)" : "rgba(20,20,20,.22)"; ctx.beginPath(); ctx.moveTo(px, y0 * ch - v.oy); ctx.lineTo(px, y1 * ch - v.oy); ctx.stroke(); }
    for (let y = y0; y <= y1; y++) { const py = Math.round(y * ch - v.oy) + 0.5; ctx.strokeStyle = y % 10 === 0 ? "rgba(20,20,20,.75)" : "rgba(20,20,20,.22)"; ctx.beginPath(); ctx.moveTo(x0 * cw - v.ox, py); ctx.lineTo(x1 * cw - v.ox, py); ctx.stroke(); }
  }
  if (v.board) { ctx.strokeStyle = "rgba(200,40,40,.9)"; ctx.lineWidth = 2;
    for (let x = 0; x <= chart.width; x += v.board) { const px = x * cw - v.ox; if (px < -2 || px > W + 2) continue; ctx.beginPath(); ctx.moveTo(px, 0); ctx.lineTo(px, H); ctx.stroke(); }
    for (let y = 0; y <= chart.height; y += v.board) { const py = y * ch - v.oy; if (py < -2 || py > H + 2) continue; ctx.beginPath(); ctx.moveTo(0, py); ctx.lineTo(W, py); ctx.stroke(); } }
}

// Full chart image for PNG download: colour + symbols + grid, with row/column numbers.
export function chartImage(chart, symbols, opts = {}) {
  const aspect = opts.aspect || 1; let ch = Math.max(6, Math.min(24, Math.floor(7000 / Math.max(chart.width * aspect, chart.height))));
  let cw = Math.round(ch * aspect); const pad = Math.max(28, ch * 2), head = 46;
  const c = document.createElement("canvas"); c.width = chart.width * cw + pad * 2; c.height = chart.height * ch + pad * 2 + head;
  const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height);
  x.fillStyle = "#1b1a19"; x.font = "700 18px system-ui, sans-serif"; x.textAlign = "left"; x.textBaseline = "alphabetic";
  x.fillText((opts.title || "Chart") + " \u2014 " + chart.width + " \u00d7 " + chart.height + " " + (opts.units || "stitches") + ", " + chart.palette.length + " colours", pad, 30);
  const sub = document.createElement("canvas"); sub.width = chart.width * cw; sub.height = chart.height * ch;
  drawChart(sub.getContext("2d"), chart, { cw, ch, ox: 0, oy: 0, mode: cw >= 9 ? (opts.mode || "both") : "color", board: opts.board || 0 }, symbols, colorMap(chart));
  x.drawImage(sub, pad, pad + head);
  x.font = "500 " + Math.max(9, Math.min(13, ch * 0.6)) + "px system-ui, sans-serif"; x.fillStyle = "#555"; x.textAlign = "center"; x.textBaseline = "middle";
  for (let i = 10; i <= chart.width; i += 10) x.fillText(String(i), pad + i * cw, pad + head - 10);
  for (let j = 10; j <= chart.height; j += 10) x.fillText(String(j), pad - 14, pad + head + j * ch);
  x.textAlign = "left"; x.fillStyle = "#777"; x.font = "500 12px system-ui, sans-serif"; x.fillText("Made with Picotine by proofgauge", pad, c.height - 10);
  return c;
}
