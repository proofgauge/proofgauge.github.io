// Picotine studio. Everything runs in your browser; photos are never uploaded. (c) proofgauge. All rights reserved.
import { CRAFTS, PALETTE_LABELS, TIERS, SYMBOLS, colorName, skeins } from "./craft.js";
import { drawChart, colorMap, chartImage } from "./render.js";
import { rowInstructions, c2cInstructions } from "./instructions.js";
import * as lic from "./license.js";

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const S = {
  tier: "free", craft: "cross", palette: "dmc", width: 80, colors: 20, cleanup: 2, count: 14, gauge: [16, 16], board: 29, style: 0,
  view: "both", zoom: 0, ox: 0, oy: 0, img: null, title: "My pattern", chart: null, verify: null, map: null, tool: "move", sel: 0, undo: [], edited: false,
};
const worker = new Worker("worker.js", { type: "module" });
let jobId = 0, pending = null;

// ---------- helpers ----------
const fmt = n => n.toLocaleString("en-US");
const tierOf = () => TIERS[S.tier];
const craft = () => CRAFTS[S.craft];
function cellAspect() { const c = craft(); return c.gauge ? S.gauge[1] / S.gauge[0] : 1; }
function finishedSize(w, h) {
  const c = craft();
  if (c.board) { const mm = 5; return (w * mm / 10).toFixed(1) + " \u00d7 " + (h * mm / 10).toFixed(1) + " cm (" + (w * mm / 25.4).toFixed(1) + " \u00d7 " + (h * mm / 25.4).toFixed(1) + " in) with 5 mm beads, " + Math.ceil(w / S.board) * Math.ceil(h / S.board) + " pegboards of " + S.board + " \u00d7 " + S.board; }
  if (c.gauge) { const iw = w / (S.gauge[0] / 4), ih = h / (S.gauge[1] / 4); return iw.toFixed(1) + " \u00d7 " + ih.toFixed(1) + " in (" + (iw * 2.54).toFixed(0) + " \u00d7 " + (ih * 2.54).toFixed(0) + " cm) at your gauge"; }
  const iw = w / S.count, ih = h / S.count; return iw.toFixed(1) + " \u00d7 " + ih.toFixed(1) + " in (" + (iw * 2.54).toFixed(1) + " \u00d7 " + (ih * 2.54).toFixed(1) + " cm) on " + S.count + "-" + c.countUnit;
}
function legendRows(chart) {
  const total = chart.width * chart.height, c = craft();
  return chart.palette.map((p, i) => ({ symbol: SYMBOLS[i] || "?", rgb: p.rgb, code: p.code || ("#" + p.rgb.map(v => v.toString(16).padStart(2, "0")).join("")), name: p.name || colorName(p.lab),
    count: chart.counts[i], amount: S.craft === "cross" ? skeins(chart.counts[i], S.count) : (c.board ? null : (chart.counts[i] * 100 / total).toFixed(1) + "%") }));
}
const amountLabel = () => S.craft === "cross" ? "Skeins (est.)" : craft().board ? "" : "Share";
function toast(msg, bad) { const t = $("#toast"); t.textContent = msg; t.className = "toast show" + (bad ? " bad" : ""); clearTimeout(toast.t); toast.t = setTimeout(() => t.className = "toast", 4200); }
function download(name, blob) { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500); }
const slug = () => (S.title || "pattern").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "pattern";

// ---------- photo ----------
async function loadPhoto(src, title) {
  const im = new Image(); im.decoding = "async";
  await new Promise((ok, bad) => { im.onload = ok; im.onerror = () => bad(new Error("decode")); im.src = src; });
  const max = 1600, s = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight));
  const cv = document.createElement("canvas"); cv.width = Math.round(im.naturalWidth * s); cv.height = Math.round(im.naturalHeight * s);
  const x = cv.getContext("2d"); x.drawImage(im, 0, 0, cv.width, cv.height);
  S.img = { w: cv.width, h: cv.height, data: x.getImageData(0, 0, cv.width, cv.height).data, url: cv.toDataURL("image/jpeg", 0.85) };
  S.title = title || "My pattern"; S.justLoaded = true; $("#title").value = S.title; $("#thumb").src = S.img.url; $("#photoName").textContent = S.title;
  document.body.classList.add("has-photo"); S.edited = false; S.undo = []; S.zoom = 0;
  const lim = Math.min(80, tierOf().maxExport), ratio = (S.img.h / S.img.w) * cellAspect(); S.width = Math.max(20, Math.floor(ratio > 1 ? lim / ratio : lim)); syncControls(); build();
}
function pickFile(f) {
  if (!f) return; if (!/^image\//.test(f.type)) { toast("That file isn't a photo. Choose a JPG, PNG, WebP or HEIC-converted image.", true); return; }
  const url = URL.createObjectURL(f); loadPhoto(url, f.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").slice(0, 60)).catch(() => toast("We couldn't open that photo. Try a JPG or PNG.", true)).finally(() => URL.revokeObjectURL(url));
}

// ---------- build ----------
function build() {
  if (!S.img) return;
  if (S.edited && !confirm("Changing settings rebuilds the chart and your hand edits will be lost. Continue?")) { syncControls(); return; }
  S.edited = false;
  S.busy = true; clearTimeout(build.t); build.t = setTimeout(() => {
    const id = ++jobId; $("#busy").hidden = false;
    pending = id;
    worker.postMessage({ id, px: S.img.data.buffer.slice(0), w: S.img.w, h: S.img.h, opt: { width: S.width, cellAspect: cellAspect(), maxColors: S.colors, palette: S.palette, cleanup: S.cleanup } });
  }, 120);
}
worker.onmessage = e => {
  const r = e.data; if (r.id !== pending) return; $("#busy").hidden = true; S.busy = false;
  if (r.error) { S.busy = false; toast("Something went wrong building the chart: " + r.error, true); return; }
  const ch = r.chart; ch.grid = new Uint16Array(ch.grid.buffer || ch.grid);
  S.chart = ch; S.verify = r.verify; S.edited = false; S.undo = []; S.sel = 0; refresh(true);
  if (S.justLoaded) { S.justLoaded = false; if (innerWidth < 860) $(".stage").scrollIntoView({ behavior: "smooth", block: "start" }); }
};
function recount() { const c = S.chart, cnt = new Array(c.palette.length).fill(0); for (const v of c.grid) cnt[v]++; 
  // drop unused colours and re-sort so symbols stay in order of use
  const order = cnt.map((n, i) => i).filter(i => cnt[i] > 0).sort((a, b) => cnt[b] - cnt[a]); const map = new Map(order.map((o, j) => [o, j]));
  for (let i = 0; i < c.grid.length; i++) c.grid[i] = map.get(c.grid[i]);
  S.sel = map.has(S.sel) ? map.get(S.sel) : 0; c.palette = order.map(o => c.palette[o]); c.counts = order.map(o => cnt[o]);
  const sum = c.counts.reduce((a, b) => a + b, 0); S.verify = { ok: sum === c.width * c.height && c.grid.length === c.width * c.height, total: sum, expected: c.width * c.height };
  c.metrics = quickMetrics(c);
}
function quickMetrics(c) { let iso4 = 0, iso8 = 0; const { width: w, height: h, grid: g } = c;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = g[y * w + x]; let s4 = 0, s8 = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dy) continue; const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue; if (g[yy * w + xx] === v) { s8++; if (!dx || !dy) s4++; } }
    if (!s4) iso4++; if (!s8) iso8++; }
  const n = w * h; return { stitches: n, confettiPer1000: +(iso8 * 1000 / n).toFixed(2), loosePer1000: +(iso4 * 1000 / n).toFixed(2), meanDeltaE: S.chart.metrics?.meanDeltaE ?? null, colors: c.palette.length, confetti: iso8 };
}

// ---------- view ----------
const cv = $("#chart"), ctx = cv.getContext("2d");
function cellSize() { const a = cellAspect(); const fit = Math.min(cv.width / (S.chart.width * a), cv.height / S.chart.height); const ch = S.zoom ? S.zoom : fit; return { cw: ch * a, ch }; }
function resize() { const r = cv.getBoundingClientRect(), d = Math.min(2, window.devicePixelRatio || 1); cv.width = Math.max(200, Math.round(r.width * d)); cv.height = Math.max(200, Math.round(r.height * d)); draw(); }
function clampView() { const { cw, ch } = cellSize(); const W = S.chart.width * cw, H = S.chart.height * ch;
  S.ox = W <= cv.width ? -(cv.width - W) / 2 : Math.max(0, Math.min(W - cv.width, S.ox)); S.oy = H <= cv.height ? -(cv.height - H) / 2 : Math.max(0, Math.min(H - cv.height, S.oy)); }
function draw() { if (!S.chart) return; clampView(); const { cw, ch } = cellSize(); drawChart(ctx, S.chart, { cw, ch, ox: S.ox, oy: S.oy, mode: S.view, board: craft().board ? S.board : 0 }, SYMBOLS, S.map);
  $("#zoomLabel").textContent = S.zoom ? Math.round(ch / (window.devicePixelRatio || 1)) + " px" : "Fit"; }
function zoomBy(f, px, py) { const a = cellAspect(), { ch } = cellSize(); const nz = Math.max(1, Math.min(48, ch * f)); px ??= cv.width / 2; py ??= cv.height / 2;
  const gx = (S.ox + px) / (ch * a), gy = (S.oy + py) / ch; S.zoom = nz; S.ox = gx * nz * a - px; S.oy = gy * nz - py; draw(); }

function refresh(fresh) {
  const c = S.chart; S.map = colorMap(c); if (fresh) S.zoom = 0; draw();
  const t = tierOf(), m = c.metrics, big = Math.max(c.width, c.height);
  $("#statSize").textContent = c.width + " \u00d7 " + c.height; $("#statSize2").textContent = finishedSize(c.width, c.height);
  $("#statColors").textContent = c.palette.length; $("#statStitches").textContent = fmt(c.width * c.height) + " " + craft().units;
  $("#statConfetti").textContent = fmt(m.confetti ?? Math.round(m.confettiPer1000 * c.width * c.height / 1000));
  $("#statConfettiNote").textContent = m.confettiPer1000 === 0 ? "none left" : m.confettiPer1000 + " per 1,000";
  const okBadge = $("#proofBadge"); okBadge.className = "proof " + (S.verify.ok ? "ok" : "bad");
  okBadge.innerHTML = S.verify.ok ? "<b>\u2713 Counts add up</b>" + fmt(S.verify.total) + " stitches = " + c.width + " \u00d7 " + c.height : "<b>Count check failed</b> \u2014 please rebuild the chart";
  // legend
  const rows = legendRows(c), lg = $("#legend"); lg.innerHTML = "";
  $("#legendHead").textContent = rows.length + " colours" + (S.palette !== "free" ? " \u00b7 " + PALETTE_LABELS[S.palette] : "");
  rows.forEach((r, i) => { const li = document.createElement("li"); li.className = i === S.sel ? "sel" : ""; li.dataset.i = i;
    li.innerHTML = '<span class="sym">' + r.symbol.replace(/[<&>]/g, ch => ({ "<": "&lt;", "&": "&amp;", ">": "&gt;" })[ch]) + '</span><span class="sw" style="background:rgb(' + r.rgb.join(",") + ')"></span><span class="code">' + r.code + '</span><span class="nm">' + r.name + '</span><span class="ct">' + fmt(r.count) + (r.amount != null ? '<small>' + (S.craft === "cross" ? r.amount + " sk" : r.amount) + '</small>' : "") + '</span>';
    li.onclick = () => { S.sel = i; $$("#legend li").forEach(n => n.classList.toggle("sel", n === li)); updateMerge(); }; lg.appendChild(li); });
  updateMerge();
  // export gate
  const okSize = big <= t.maxExport, okCol = c.palette.length <= t.maxColors, okCraft = t.crafts.includes(S.craft);
  const gate = $("#gate"); const can = okSize && okCol && okCraft;
  $("#dlPdf").disabled = $("#dlPng").disabled = !can;
  if (can) { gate.hidden = true; } else {
    gate.hidden = false; const why = [];
    if (!okCraft) why.push("Knitting charts are part of Pro.");
    if (!okSize) why.push("This chart is " + c.width + " \u00d7 " + c.height + ". " + (S.tier === "free" ? "Free" : "Starter") + " downloads go up to " + t.maxExport + " \u00d7 " + t.maxExport + ".");
    if (!okCol) why.push("It uses " + c.palette.length + " colours; your plan allows " + t.maxColors + ".");
    $("#gateText").textContent = why.join(" ") + " Make it smaller, use fewer colours, or upgrade below.";
  }
  $("#insRow").hidden = !t.instructions; $("#projRow").hidden = !t.project;
}

// ---------- editor (Pro) ----------
function updateMerge() { const sel = $("#mergeTo"); if (!S.chart) return; sel.innerHTML = '<option value="">Merge selected colour into\u2026</option>' + legendRows(S.chart).map((r, i) => i === S.sel ? "" : '<option value="' + i + '">' + r.symbol + "  " + r.code + " " + r.name + "</option>").join(""); }
function pushUndo() { S.undo.push({ grid: S.chart.grid.slice(), palette: S.chart.palette.slice(), w: S.chart.width, h: S.chart.height }); if (S.undo.length > 60) S.undo.shift(); S.edited = true; }
function needPro() { if (tierOf().editor) return false; toast("Editing is part of Pro. You can preview everything for free.", false); $("#pricing").scrollIntoView({ behavior: "smooth" }); return true; }
function cellAt(ev) { const r = cv.getBoundingClientRect(), d = cv.width / r.width; const { cw, ch } = cellSize(); const x = Math.floor((S.ox + (ev.clientX - r.left) * d) / cw), y = Math.floor((S.oy + (ev.clientY - r.top) * d) / ch);
  return x >= 0 && y >= 0 && x < S.chart.width && y < S.chart.height ? [x, y] : null; }
function fill(x, y, to) { const { width: w, height: h, grid: g } = S.chart, from = g[y * w + x]; if (from === to) return; const st = [[x, y]];
  while (st.length) { const [a, b] = st.pop(); if (a < 0 || b < 0 || a >= w || b >= h || g[b * w + a] !== from) continue; g[b * w + a] = to; st.push([a + 1, b], [a - 1, b], [a, b + 1], [a, b - 1]); } }
let drag = null;
cv.addEventListener("pointerdown", ev => { if (!S.chart) return; cv.setPointerCapture(ev.pointerId);
  const tool = S.tool; if (tool === "move" || ev.button === 1) { drag = { mode: "pan", x: ev.clientX, y: ev.clientY, ox: S.ox, oy: S.oy }; return; }
  if (needPro()) return; const p = cellAt(ev); if (!p) return; const i = p[1] * S.chart.width + p[0];
  if (tool === "pick") { S.sel = S.chart.grid[i]; refresh(); return; }
  pushUndo(); if (tool === "fill") { fill(p[0], p[1], S.sel); recount(); refresh(); return; }
  S.chart.grid[i] = S.sel; S.map = colorMap(S.chart); draw(); drag = { mode: "pen" }; });
cv.addEventListener("pointermove", ev => { if (!drag) return; const d = cv.width / cv.getBoundingClientRect().width;
  if (drag.mode === "pan") { S.ox = drag.ox - (ev.clientX - drag.x) * d; S.oy = drag.oy - (ev.clientY - drag.y) * d; if (!S.zoom) S.zoom = cellSize().ch; draw(); }
  else { const p = cellAt(ev); if (p) { S.chart.grid[p[1] * S.chart.width + p[0]] = S.sel; S.map = colorMap(S.chart); draw(); } } });
cv.addEventListener("pointerup", () => { if (drag?.mode === "pen") { recount(); refresh(); } drag = null; });
cv.addEventListener("wheel", ev => { if (!S.chart) return; ev.preventDefault(); const r = cv.getBoundingClientRect(), d = cv.width / r.width; zoomBy(ev.deltaY < 0 ? 1.2 : 1 / 1.2, (ev.clientX - r.left) * d, (ev.clientY - r.top) * d); }, { passive: false });
function transform(kind) { if (!S.chart || needPro()) return; pushUndo(); const { width: w, height: h, grid: g } = S.chart; const out = new Uint16Array(g.length);
  if (kind === "fh") for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) out[y * w + x] = g[y * w + (w - 1 - x)];
  if (kind === "fv") for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) out[y * w + x] = g[(h - 1 - y) * w + x];
  if (kind === "rot") { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) out[x * h + (h - 1 - y)] = g[y * w + x]; S.chart.width = h; S.chart.height = w; }
  S.chart.grid = out; recount(); refresh(); }

// ---------- export ----------
async function previewPng() { const c = S.chart, s = Math.max(1, Math.floor(900 / Math.max(c.width * cellAspect(), c.height))); const cvp = document.createElement("canvas"); cvp.width = Math.round(c.width * s * cellAspect()); cvp.height = c.height * s;
  const x = cvp.getContext("2d"); x.imageSmoothingEnabled = false; x.drawImage(S.map, 0, 0, cvp.width, cvp.height); const b = await new Promise(r => cvp.toBlob(r, "image/png")); return new Uint8Array(await b.arrayBuffer()); }
function instructions() { const c = S.chart, lab = k => SYMBOLS[k]; if (S.craft === "crochet" && S.style === 1) { const r = c2cInstructions(c, lab); return { ok: r.ok, title: "Corner-to-corner (C2C) instructions", text: "Start at the bottom-right corner. Diagonal 1 is the single corner block. Odd diagonals are read from the lower-left end, even diagonals from the upper-right end. The number in [ ] is the total for that diagonal and is checked against the chart.\n\n" + r.text }; }
  const r = rowInstructions(c, lab); return { ok: r.ok, title: "Row-by-row colour counts", text: "Row 1 is the bottom row of the chart. Odd rows are read right to left, even rows left to right (flat work, turning at the end of each row). The number in [ ] is the row total and is checked against the chart width (" + c.width + ").\n\n" + r.text }; }
async function exportPdf() {
  const c = S.chart, t = tierOf(); if (!S.verify.ok) { toast("The count check failed, so we won't export. Rebuild the chart.", true); return; }
  $("#dlPdf").disabled = true; $("#dlPdf").textContent = "Making PDF\u2026";
  try {
    const { makePdf } = await import("./pdf.js"); const ins = t.instructions && $("#insToggle").checked ? instructions() : null;
    if (ins && !ins.ok) throw new Error("instruction totals did not match");
    const m = c.metrics; const cr = craft();
    const facts = [["Size", c.width + " \u00d7 " + c.height + " " + cr.units], ["Finished size", finishedSize(c.width, c.height)], ["Colours", String(c.palette.length) + (S.palette !== "free" ? " (" + PALETTE_LABELS[S.palette] + ")" : "")], ["Clean-up", ["Off", "Light", "Normal", "Strong"][S.cleanup]]];
    if (cr.styles) facts.push(["Style", cr.styles[S.style]]);
    const proof = ["Colour counts add up: " + fmt(S.verify.total) + " = " + c.width + " \u00d7 " + c.height, "Confetti stitches (a stitch with no same-colour neighbour, diagonals included): " + fmt(m.confetti ?? Math.round(m.confettiPer1000 * c.width * c.height / 1000))];
    if (ins) proof.push("Every " + (S.style === 1 && S.craft === "crochet" ? "diagonal" : "row") + " total in the written instructions matches the chart");
    const bytes = await makePdf({ chart: c, title: S.title, craftLabel: cr.label, units: cr.units, symbols: SYMBOLS, rows: legendRows(c), amountLabel: amountLabel(), facts, proof, mode: S.view === "symbols" ? "symbols" : "both", page: $("#paper").value, aspect: cellAspect(), board: cr.board ? S.board : 0, rowsFromBottom: S.craft === "knit" || S.craft === "crochet", instructions: ins, preview: await previewPng() });
    download("picotine-" + slug() + ".pdf", new Blob([bytes], { type: "application/pdf" })); toast("PDF downloaded.");
  } catch (e) { toast("We couldn't make the PDF: " + e.message, true); }
  finally { $("#dlPdf").textContent = "Download PDF"; refresh(); }
}
async function exportPng() { const cr = craft(); const img = chartImage(S.chart, SYMBOLS, { aspect: cellAspect(), title: S.title, units: cr.units, mode: S.view === "color" ? "both" : S.view, board: cr.board ? S.board : 0 });
  img.toBlob(b => { download("picotine-" + slug() + ".png", b); toast("PNG downloaded."); }, "image/png"); }
function exportText() { const ins = instructions(); download("picotine-" + slug() + "-instructions.txt", new Blob([ins.title + "\n" + S.title + "\n\n" + ins.text + "\n\nKey:\n" + legendRows(S.chart).map(r => r.symbol + "  " + r.code + "  " + r.name + "  " + r.count).join("\n") + "\n"], { type: "text/plain" })); }
function saveProject() { const c = S.chart; let bin = ""; const u8 = new Uint8Array(c.grid.buffer, c.grid.byteOffset, c.grid.byteLength); for (let i = 0; i < u8.length; i += 8192) bin += String.fromCharCode.apply(null, u8.subarray(i, i + 8192));
  const p = { app: "picotine", v: 1, title: S.title, craft: S.craft, palette: S.palette, settings: { width: S.width, colors: S.colors, cleanup: S.cleanup, count: S.count, gauge: S.gauge, board: S.board, style: S.style },
    chart: { width: c.width, height: c.height, palette: c.palette, grid: btoa(bin), meanDeltaE: c.metrics.meanDeltaE } };
  download("picotine-" + slug() + ".picotine.json", new Blob([JSON.stringify(p)], { type: "application/json" })); toast("Project saved to your downloads."); }
async function loadProject(f) { try { const p = JSON.parse(await f.text()); if (p.app !== "picotine") throw 0; const b = atob(p.chart.grid), u8 = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u8[i] = b.charCodeAt(i);
  Object.assign(S, p.settings, { craft: p.craft, palette: p.palette, title: p.title }); S.chart = { width: p.chart.width, height: p.chart.height, palette: p.chart.palette, grid: new Uint16Array(u8.buffer), counts: [], metrics: { meanDeltaE: p.chart.meanDeltaE } };
  recount(); S.edited = true; document.body.classList.add("has-photo"); $("#photoName").textContent = S.title + " (project)"; $("#title").value = S.title; syncControls(); refresh(true); toast("Project opened."); }
  catch { toast("That isn't a Picotine project file.", true); } }

// ---------- controls ----------
function syncControls() {
  const c = craft();
  $$("[data-craft]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.craft === S.craft)));
  const ps = $("#palette"); ps.innerHTML = c.palettes.map(p => '<option value="' + p + '">' + PALETTE_LABELS[p] + "</option>").join(""); if (!c.palettes.includes(S.palette)) S.palette = c.defaultPalette; ps.value = S.palette;
  $("#width").value = S.width; $("#widthN").value = S.width; $("#colors").value = S.colors; $("#colorsN").value = S.colors;
  $$("[data-clean]").forEach(b => b.setAttribute("aria-pressed", String(+b.dataset.clean === S.cleanup)));
  $("#cleanHelp").textContent = ["Off: every stitch is the closest colour to the photo, even single stray stitches. Good for comparing.", "Light: removes most lone stitches, keeps fine detail.", "Normal (recommended): removes lone stitches and tiny specks so colours sit in stitchable patches.", "Strong: bigger, calmer colour areas. Best for small charts and beginners."][S.cleanup];
  $("#countRow").hidden = !c.counts; if (c.counts) { $("#countLabel").textContent = c.sizeLabel; $("#count").innerHTML = c.counts.map(n => '<option value="' + n + '">' + n + "-" + c.countUnit + "</option>").join(""); if (!c.counts.includes(S.count)) S.count = c.defaultCount; $("#count").value = S.count; }
  $("#gaugeRow").hidden = !c.gauge; $("#gSts").value = S.gauge[0]; $("#gRows").value = S.gauge[1];
  $("#boardRow").hidden = !c.board; $("#board").value = S.board;
  $("#styleRow").hidden = !c.styles; if (c.styles) { $("#style").innerHTML = c.styles.map((s, i) => '<option value="' + i + '">' + s + "</option>").join(""); $("#style").value = S.style; }
  $$("[data-view]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.view === S.view)));
  $$("[data-tool]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.tool === S.tool)));
  $("#craftNote").textContent = c.blurb + (c.tier === "pro" && S.tier !== "pro" ? " Preview free; downloading knitting charts needs Pro." : "");
}
function bindRange(a, b, key, min, max) { const set = v => { v = Math.max(min, Math.min(max, Math.round(+v || min))); $(a).value = v; $(b).value = v; if (v === S[key]) return; S[key] = v; build(); };
  $(a).addEventListener("input", e => set(e.target.value)); $(b).addEventListener("change", e => set(e.target.value)); }
function setTier(st) { S.tier = st.tier; const n = { free: "Free", starter: "Starter", pro: "Pro" }[S.tier];
  $("#tierBadge").textContent = n; $("#tierBadge").className = "tier " + S.tier; document.body.dataset.tier = S.tier;
  $("#licStatus").textContent = S.tier === "free" ? "You're on the free plan." : n + " is unlocked on this browser (key " + (st.display || "") + ")." + (st.note === "offline" ? " (Checked offline.)" : "");
  $("#licForget").hidden = S.tier === "free"; if (S.chart) refresh(); syncControls(); }

function init() {
  $$("[data-craft]").forEach(b => b.onclick = () => { S.craft = b.dataset.craft; const c = craft(); if (c.gauge) S.gauge = (c.defaultGauge || [16, 16]).slice(); syncControls(); build(); });
  $("#palette").onchange = e => { S.palette = e.target.value; build(); };
  bindRange("#width", "#widthN", "width", 20, 600); bindRange("#colors", "#colorsN", "colors", 2, 100);
  $$("[data-clean]").forEach(b => b.onclick = () => { S.cleanup = +b.dataset.clean; syncControls(); build(); });
  $("#count").onchange = e => { S.count = +e.target.value; if (S.chart) refresh(); };
  const g = () => { S.gauge = [Math.max(4, Math.min(60, +$("#gSts").value || 20)), Math.max(4, Math.min(80, +$("#gRows").value || 20))]; build(); };
  $("#gSts").onchange = g; $("#gRows").onchange = g;
  $("#board").onchange = e => { S.board = Math.max(5, Math.min(60, +e.target.value || 29)); if (S.chart) refresh(); };
  $("#style").onchange = e => { S.style = +e.target.value; };
  $$("[data-view]").forEach(b => b.onclick = () => { S.view = b.dataset.view; syncControls(); if (S.view !== "color" && !S.zoom && S.chart && cellSize().ch < 9) S.zoom = 14 * Math.min(2, devicePixelRatio || 1); draw(); });
  $$("[data-tool]").forEach(b => b.onclick = () => { if (b.dataset.tool !== "move" && needPro()) return; S.tool = b.dataset.tool; syncControls(); });
  $("#zin").onclick = () => S.chart && zoomBy(1.4); $("#zout").onclick = () => S.chart && zoomBy(1 / 1.4); $("#zfit").onclick = () => { S.zoom = 0; draw(); };
  $("#undo").onclick = () => { const u = S.undo.pop(); if (!u) return; Object.assign(S.chart, { grid: u.grid, palette: u.palette, width: u.w, height: u.h }); S.chart.counts = []; recount(); refresh(); };
  $("#fh").onclick = () => transform("fh"); $("#fv").onclick = () => transform("fv"); $("#rot").onclick = () => transform("rot");
  $("#mergeTo").onchange = e => { if (e.target.value === "" || needPro()) { e.target.value = ""; return; } pushUndo(); const to = +e.target.value, from = S.sel; const g = S.chart.grid; for (let i = 0; i < g.length; i++) if (g[i] === from) g[i] = to; S.sel = to; recount(); refresh(); toast("Colours merged. Undo is available."); };
  $("#file").onchange = e => pickFile(e.target.files[0]);
  const dz = $("#drop"); ["dragenter", "dragover"].forEach(t => dz.addEventListener(t, e => { e.preventDefault(); dz.classList.add("over"); })); ["dragleave", "drop"].forEach(t => dz.addEventListener(t, e => { e.preventDefault(); dz.classList.remove("over"); }));
  dz.addEventListener("drop", e => pickFile(e.dataTransfer.files[0]));
  window.addEventListener("paste", e => { const f = [...(e.clipboardData?.files || [])][0]; if (f) pickFile(f); });
  $$("[data-sample]").forEach(b => b.onclick = () => loadPhoto(b.dataset.sample, b.dataset.title).catch(() => toast("Couldn't load the sample.", true)));
  $("#title").oninput = e => { S.title = e.target.value.slice(0, 60) || "My pattern"; };
  $("#dlPdf").onclick = exportPdf; $("#dlPng").onclick = exportPng; $("#dlTxt").onclick = () => S.chart && exportText();
  $("#saveProj").onclick = () => S.chart && saveProject(); $("#openProj").onchange = e => e.target.files[0] && loadProject(e.target.files[0]);
  $("#licForm").onsubmit = async e => { e.preventDefault(); const k = $("#licKey").value; $("#licBtn").disabled = true; $("#licBtn").textContent = "Checking\u2026";
    const v = await lic.activate(k); $("#licBtn").disabled = false; $("#licBtn").textContent = "Unlock";
    if (v.ok) { $("#licKey").value = ""; setTier({ tier: v.tier, display: v.display }); toast((v.tier === "pro" ? "Pro" : "Starter") + " unlocked. Thank you!"); } else toast(lic.REASONS[v.reason] || lic.REASONS.server, true); };
  $("#licForget").onclick = () => { lic.forget(); setTier({ tier: "free" }); toast("Key removed from this browser."); };
  new ResizeObserver(resize).observe(cv);
  syncControls(); lic.status().then(st => { setTier(st); if (st.note && lic.REASONS[st.note]) toast(lic.REASONS[st.note], true); });
  if (new URLSearchParams(location.search).has("purchased")) { $("#license").scrollIntoView(); $("#licKey").focus(); toast("Thanks for your purchase! Paste the license key from your receipt email below."); }
  { const q = new URLSearchParams(location.search), cr = (q.get("craft") || "").replace(/[^a-z]/g, ""), cb = cr && document.querySelector('[data-craft="' + cr + '"]'); if (cb) { cb.click(); if (cr === "crochet" && q.get("style") === "c2c") { S.style = 1; syncControls(); build(); } } } // deep link from guides: ?craft=knit|crochet|beads|embroidery|cross (&style=c2c)
  window.picotine = { state: S }; // for automated tests
}
init();
