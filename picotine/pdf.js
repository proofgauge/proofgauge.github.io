// Printable PDF pattern. Symbols are real text in a standard PDF font. (c) proofgauge.
import { PDFDocument, StandardFonts, rgb } from "./vendor/pdf-lib.esm.min.js";
const SIZES = { letter: [612, 792], a4: [595.28, 841.89] };
const C = a => rgb(a[0] / 255, a[1] / 255, a[2] / 255);
const lum = a => 0.299 * a[0] + 0.587 * a[1] + 0.114 * a[2];
function wrap(text, font, size, maxW) { const out = []; for (const para of text.split("\n")) { let line = ""; for (const w of para.split(" ")) { const t = line ? line + " " + w : w; if (font.widthOfTextAtSize(t, size) > maxW && line) { out.push(line); line = w; } else line = t; } out.push(line); } return out; }

// o = {chart, title, craftLabel, units, symbols, rows:[{symbol,rgb,code,name,count,amount}], amountLabel, facts:[[k,v]], proof:[..lines], mode, page, aspect, board, instructions:{title,text}|null, preview: Uint8Array(png)|null}
export async function makePdf(o) {
  const doc = await PDFDocument.create(); doc.setTitle(o.title + " - Picotine chart"); doc.setCreator("Picotine by proofgauge"); doc.setProducer("Picotine");
  const F = await doc.embedFont(StandardFonts.Helvetica), B = await doc.embedFont(StandardFonts.HelveticaBold);
  const [PW, PH] = SIZES[o.page] || SIZES.letter, M = 36, ink = rgb(0.11, 0.1, 0.1), grey = rgb(0.42, 0.4, 0.38);
  const footer = (pg, n) => pg.drawText("Picotine by proofgauge  \u00b7  " + o.title + "  \u00b7  page " + n, { x: M, y: 18, size: 7.5, font: F, color: grey });
  let pageNo = 0;
  // 1) cover
  let pg = doc.addPage([PW, PH]); pageNo++;
  pg.drawText(o.title, { x: M, y: PH - M - 20, size: 22, font: B, color: ink });
  pg.drawText(o.craftLabel + " chart  \u00b7  " + o.chart.width + " \u00d7 " + o.chart.height + " " + o.units + "  \u00b7  " + o.rows.length + " colours", { x: M, y: PH - M - 40, size: 11, font: F, color: grey });
  let y = PH - M - 60;
  if (o.preview) { const img = await doc.embedPng(o.preview); const maxW = PW - 2 * M, maxH = PH * 0.45; const s = Math.min(maxW / img.width, maxH / img.height); const w = img.width * s, h = img.height * s;
    pg.drawImage(img, { x: M, y: y - h, width: w, height: h }); y -= h + 22; }
  for (const [k, v] of o.facts) { pg.drawText(k, { x: M, y, size: 10, font: B, color: ink }); pg.drawText(String(v), { x: M + 150, y, size: 10, font: F, color: ink }); y -= 15; }
  y -= 8; pg.drawText("Checked before export", { x: M, y, size: 11, font: B, color: rgb(0.13, 0.42, 0.27) }); y -= 15;
  for (const l of o.proof) { pg.drawText("\u2022 " + l, { x: M + 6, y, size: 9.5, font: F, color: ink }); y -= 13; }
  y -= 6; for (const l of wrap("How to read this chart: each square is one " + (o.units === "stitches" ? "stitch" : o.units.replace(/s$/, "")) + ". Find a symbol in the colour key to see which colour to use. Bold lines mark every 10 squares; row and column numbers are printed on every chart page." + (o.rowsFromBottom ? " Rows are numbered from the bottom, as you work them." : "") + (o.board ? " Red lines mark pegboard edges (" + o.board + " \u00d7 " + o.board + ")." : ""), F, 9, PW - 2 * M)) { pg.drawText(l, { x: M, y, size: 9, font: F, color: grey }); y -= 12; }
  footer(pg, pageNo);
  // 2) colour key
  const rowH = 15; const drawKeyHead = (p, yy) => { [["Symbol", 0], ["Colour", 46], ["Code", 92], ["Name", 150], [o.units[0].toUpperCase() + o.units.slice(1), 360], [o.amountLabel || "", 440]].forEach(([t, dx]) => p.drawText(t, { x: M + dx, y: yy, size: 9, font: B, color: ink })); };
  pg = doc.addPage([PW, PH]); pageNo++; pg.drawText("Colour key", { x: M, y: PH - M - 14, size: 15, font: B, color: ink }); y = PH - M - 40; drawKeyHead(pg, y); y -= rowH;
  for (const r of o.rows) {
    if (y < M + 20) { footer(pg, pageNo); pg = doc.addPage([PW, PH]); pageNo++; y = PH - M - 14; drawKeyHead(pg, y); y -= rowH; }
    pg.drawRectangle({ x: M, y: y - 3, width: 14, height: 12, color: rgb(1, 1, 1), borderColor: rgb(0.5, 0.5, 0.5), borderWidth: 0.5 });
    pg.drawText(r.symbol, { x: M + 3.5, y, size: 9, font: B, color: ink });
    pg.drawRectangle({ x: M + 46, y: y - 3, width: 30, height: 12, color: C(r.rgb), borderColor: rgb(0.5, 0.5, 0.5), borderWidth: 0.5 });
    pg.drawText(r.code || "-", { x: M + 92, y, size: 9, font: F, color: ink }); pg.drawText((r.name || "").slice(0, 38), { x: M + 150, y, size: 9, font: F, color: ink });
    pg.drawText(String(r.count), { x: M + 360, y, size: 9, font: F, color: ink }); if (r.amount != null) pg.drawText(String(r.amount), { x: M + 440, y, size: 9, font: F, color: ink }); y -= rowH;
  }
  footer(pg, pageNo);
  // 3) chart pages
  const aspect = o.aspect || 1, chH = 8.4, chW = chH * aspect, numW = 18, top = 30;
  let cols = Math.floor((PW - 2 * M - numW) / chW), rows = Math.floor((PH - 2 * M - numW - top) / chH);
  if (cols > 10) cols -= cols % 10; if (rows > 10) rows -= rows % 10;
  const tx = Math.ceil(o.chart.width / cols), ty = Math.ceil(o.chart.height / rows), total = tx * ty; let t = 0;
  for (let j = 0; j < ty; j++) for (let i = 0; i < tx; i++) {
    t++; pg = doc.addPage([PW, PH]); pageNo++;
    const cx0 = i * cols, cy0 = j * rows, cx1 = Math.min(o.chart.width, cx0 + cols), cy1 = Math.min(o.chart.height, cy0 + rows);
    const H = o.chart.height, rb = !!o.rowsFromBottom;
    pg.drawText("Chart part " + t + " of " + total + "  \u2014  columns " + (cx0 + 1) + "\u2013" + cx1 + ", rows " + (rb ? (H - cy1 + 1) + "\u2013" + (H - cy0) + " (row 1 is the bottom row)" : (cy0 + 1) + "\u2013" + cy1 + " (counted from the top-left)"), { x: M, y: PH - M - 12, size: 10, font: B, color: ink });
    const X0 = M + numW, Ytop = PH - M - top;
    for (let yy = cy0; yy < cy1; yy++) for (let xx = cx0; xx < cx1; xx++) {
      const k = o.chart.grid[yy * o.chart.width + xx], col = o.rows[k].rgb; const px = X0 + (xx - cx0) * chW, py = Ytop - (yy - cy0 + 1) * chH;
      if (o.mode !== "symbols") pg.drawRectangle({ x: px, y: py, width: chW, height: chH, color: C(col) });
      const sym = o.rows[k].symbol, sz = 6, w = B.widthOfTextAtSize(sym, sz);
      pg.drawText(sym, { x: px + (chW - w) / 2, y: py + chH / 2 - 2.1, size: sz, font: B, color: o.mode === "symbols" ? ink : (lum(col) > 150 ? ink : rgb(1, 1, 1)) });
    }
    for (let xx = cx0; xx <= cx1; xx++) { const px = X0 + (xx - cx0) * chW, bold = xx % 10 === 0; pg.drawLine({ start: { x: px, y: Ytop }, end: { x: px, y: Ytop - (cy1 - cy0) * chH }, thickness: bold ? 0.9 : 0.25, color: rgb(0.15, 0.15, 0.15) }); if (bold && xx > 0) pg.drawText(String(xx), { x: px - F.widthOfTextAtSize(String(xx), 6.5) / 2, y: Ytop + 3, size: 6.5, font: F, color: grey }); }
    for (let yy = cy0; yy <= cy1; yy++) { const py = Ytop - (yy - cy0) * chH, lab = rb ? H - yy : yy, bold = lab % 10 === 0; pg.drawLine({ start: { x: X0, y: py }, end: { x: X0 + (cx1 - cx0) * chW, y: py }, thickness: bold ? 0.9 : 0.25, color: rgb(0.15, 0.15, 0.15) }); if (bold && lab > 0) pg.drawText(String(lab), { x: X0 - 3 - F.widthOfTextAtSize(String(lab), 6.5), y: rb ? py + chH / 2 - 2 : py - 2, size: 6.5, font: F, color: grey }); }
    if (o.board) { for (let xx = Math.ceil(cx0 / o.board) * o.board; xx <= cx1; xx += o.board) { const px = X0 + (xx - cx0) * chW; pg.drawLine({ start: { x: px, y: Ytop }, end: { x: px, y: Ytop - (cy1 - cy0) * chH }, thickness: 1.4, color: rgb(0.8, 0.15, 0.15) }); }
      for (let yy = Math.ceil(cy0 / o.board) * o.board; yy <= cy1; yy += o.board) { const py = Ytop - (yy - cy0) * chH; pg.drawLine({ start: { x: X0, y: py }, end: { x: X0 + (cx1 - cx0) * chW, y: py }, thickness: 1.4, color: rgb(0.8, 0.15, 0.15) }); } }
    footer(pg, pageNo);
  }
  // 4) written instructions (Pro)
  if (o.instructions) {
    const lines = wrap(o.instructions.text, F, 8.5, PW - 2 * M); let k = 0;
    while (k < lines.length) { pg = doc.addPage([PW, PH]); pageNo++; pg.drawText(o.instructions.title, { x: M, y: PH - M - 12, size: 12, font: B, color: ink }); y = PH - M - 32;
      while (k < lines.length && y > M + 14) { pg.drawText(lines[k], { x: M, y, size: 8.5, font: F, color: ink }); y -= 11; k++; } footer(pg, pageNo); }
  }
  return await doc.save();
}
