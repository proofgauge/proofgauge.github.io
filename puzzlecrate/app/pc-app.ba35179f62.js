(function(){"use strict";
var __defs = {}, __cache = {};
function __resolve(from, req){ var parts = from.split("/"); parts.pop(); req.split("/").forEach(function(p){ if (p === "..") parts.pop(); else if (p !== ".") parts.push(p); }); return parts.join("/"); }
function __req(key){ if (__cache[key]) return __cache[key].exports; var m = { exports: {} }; __cache[key] = m; if (!__defs[key]) throw new Error("module not found: " + key); __defs[key](m, m.exports, function(r){ return __req(__resolve(key, r)); }); return m.exports; }
__defs["core/rng.js"] = function(module, exports, require){
'use strict';
// Deterministic seeded PRNG (cyrb128 hash -> sfc32). Never uses Math.random.
function hashString(str) {
  let h1 = 1779033703, h2 = 3144134277, h3 = 1013904242, h4 = 2773480762;
  for (let i = 0; i < str.length; i++) {
    const k = str.charCodeAt(i);
    h1 = h2 ^ Math.imul(h1 ^ k, 597399067);
    h2 = h3 ^ Math.imul(h2 ^ k, 2869860233);
    h3 = h4 ^ Math.imul(h3 ^ k, 951274213);
    h4 = h1 ^ Math.imul(h4 ^ k, 2716044179);
  }
  h1 = Math.imul(h3 ^ (h1 >>> 18), 597399067);
  h2 = Math.imul(h4 ^ (h2 >>> 22), 2869860233);
  h3 = Math.imul(h1 ^ (h3 >>> 17), 951274213);
  h4 = Math.imul(h2 ^ (h4 >>> 19), 2716044179);
  h1 ^= (h2 ^ h3 ^ h4); h2 ^= h1; h3 ^= h1; h4 ^= h1;
  return [h1 >>> 0, h2 >>> 0, h3 >>> 0, h4 >>> 0];
}
function sfc32(a, b, c, d) {
  return function () {
    a |= 0; b |= 0; c |= 0; d |= 0;
    const t = (((a + b) | 0) + d) | 0;
    d = (d + 1) | 0;
    a = b ^ (b >>> 9);
    b = (c + (c << 3)) | 0;
    c = (c << 21) | (c >>> 11);
    c = (c + t) | 0;
    return (t >>> 0) / 4294967296;
  };
}
class RNG {
  constructor(seed) {
    this.seed = String(seed);
    const s = hashString(this.seed);
    this._next = sfc32(s[0], s[1], s[2], s[3]);
    for (let i = 0; i < 12; i++) this._next();
  }
  float() { return this._next(); }
  int(n) { return Math.floor(this._next() * n); }
  range(a, b) { return a + this.int(b - a + 1); }
  pick(arr) { return arr[this.int(arr.length)]; }
  shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = this.int(i + 1); const t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
}
/** Derive a child seed string from a book seed and any parts (type, index, ...). */
function deriveSeed() { return Array.prototype.slice.call(arguments).map(String).join('|'); }
/** Random-looking human-friendly seed (uses supplied entropy source; UI passes crypto values). */
function makeSeedFromNumber(n) {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let s = ''; let x = n >>> 0;
  for (let i = 0; i < 6; i++) { s += alphabet[x % alphabet.length]; x = Math.floor(x / alphabet.length) ^ (i * 2654435761 >>> 0) % 977; }
  return s;
}
module.exports = { RNG, hashString, deriveSeed, makeSeedFromNumber };

};
__defs["core/sha256.js"] = function(module, exports, require){
'use strict';
// Small pure-JS SHA-256 (works in Node and in file:// pages without Web Crypto).
const K = new Uint32Array([
0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2]);
function utf8(str) { return new TextEncoder().encode(str); }
function sha256Bytes(data) {
  const bytes = typeof data === 'string' ? utf8(data) : data;
  const len = bytes.length;
  const total = ((len + 9 + 63) >> 6) << 6;
  const buf = new Uint8Array(total);
  buf.set(bytes); buf[len] = 0x80;
  const bits = len * 8;
  const dv = new DataView(buf.buffer);
  dv.setUint32(total - 4, bits >>> 0);
  dv.setUint32(total - 8, Math.floor(bits / 4294967296));
  const H = new Uint32Array([0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19]);
  const W = new Uint32Array(64);
  for (let off = 0; off < total; off += 64) {
    for (let i = 0; i < 16; i++) W[i] = dv.getUint32(off + i * 4);
    for (let i = 16; i < 64; i++) {
      const w15 = W[i - 15], w2 = W[i - 2];
      const s0 = ((w15 >>> 7) | (w15 << 25)) ^ ((w15 >>> 18) | (w15 << 14)) ^ (w15 >>> 3);
      const s1 = ((w2 >>> 17) | (w2 << 15)) ^ ((w2 >>> 19) | (w2 << 13)) ^ (w2 >>> 10);
      W[i] = (W[i - 16] + s0 + W[i - 7] + s1) >>> 0;
    }
    let a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
    for (let i = 0; i < 64; i++) {
      const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
      const ch = (e & f) ^ (~e & g);
      const t1 = (h + S1 + ch + K[i] + W[i]) >>> 0;
      const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
      const mj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (S0 + mj) >>> 0;
      h = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    H[0] = (H[0] + a) >>> 0; H[1] = (H[1] + b) >>> 0; H[2] = (H[2] + c) >>> 0; H[3] = (H[3] + d) >>> 0;
    H[4] = (H[4] + e) >>> 0; H[5] = (H[5] + f) >>> 0; H[6] = (H[6] + g) >>> 0; H[7] = (H[7] + h) >>> 0;
  }
  const out = new Uint8Array(32);
  const odv = new DataView(out.buffer);
  for (let i = 0; i < 8; i++) odv.setUint32(i * 4, H[i]);
  return out;
}
function sha256Hex(data) { return Array.from(sha256Bytes(data), b => b.toString(16).padStart(2, '0')).join(''); }
module.exports = { sha256Bytes, sha256Hex };

};
__defs["pdf-engine.js"] = function(module, exports, require){
'use strict';
/*
 * PuzzleCrate PDF Engine — a small, dependency-free PDF 1.7 writer.
 * Works in Node and in the browser (no network, no CDN).
 * Coordinates: points (1 in = 72 pt), origin at the TOP-LEFT of the MediaBox, y grows downward.
 * Features: full TrueType embedding (FontFile2, unmodified font program), WinAnsi text with exact
 * glyph-width measurement, vector primitives, TrimBox/BleedBox, internal link annotations
 * (/Subtype /Link with /Dest), document outlines (bookmarks), deterministic output.
 */
const PT_PER_IN = 72;
const inch = (v) => v * PT_PER_IN;

// ---------- WinAnsi encoding ----------
const WIN_ANSI_EXTRA = { 0x20AC: 0x80, 0x201A: 0x82, 0x0192: 0x83, 0x201E: 0x84, 0x2026: 0x85, 0x2020: 0x86, 0x2021: 0x87, 0x02C6: 0x88, 0x2030: 0x89, 0x0160: 0x8A, 0x2039: 0x8B, 0x0152: 0x8C, 0x017D: 0x8E, 0x2018: 0x91, 0x2019: 0x92, 0x201C: 0x93, 0x201D: 0x94, 0x2022: 0x95, 0x2013: 0x96, 0x2014: 0x97, 0x02DC: 0x98, 0x2122: 0x99, 0x0161: 0x9A, 0x203A: 0x9B, 0x0153: 0x9C, 0x017E: 0x9E, 0x0178: 0x9F };
const CODE_TO_UNI = {};
for (const u in WIN_ANSI_EXTRA) CODE_TO_UNI[WIN_ANSI_EXTRA[u]] = Number(u);
function winAnsiCode(cp) {
  if (cp >= 32 && cp <= 126) return cp;
  if (cp >= 160 && cp <= 255) return cp;
  if (WIN_ANSI_EXTRA[cp] !== undefined) return WIN_ANSI_EXTRA[cp];
  return 63; // '?'
}
function codeToUnicode(code) {
  if (code >= 128 && code <= 159) return CODE_TO_UNI[code] || 0;
  return code;
}

// ---------- TrueType parsing (metrics only; the font program is embedded unmodified) ----------
function parseTTF(bytes) {
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const numTables = dv.getUint16(4);
  const t = {};
  for (let i = 0; i < numTables; i++) {
    const o = 12 + i * 16;
    const tag = String.fromCharCode(bytes[o], bytes[o + 1], bytes[o + 2], bytes[o + 3]);
    t[tag] = { offset: dv.getUint32(o + 8), length: dv.getUint32(o + 12) };
  }
  for (const req of ['head', 'hhea', 'hmtx', 'cmap', 'maxp']) if (!t[req]) throw new Error('Font is missing table ' + req);
  const head = t.head.offset;
  const unitsPerEm = dv.getUint16(head + 18);
  const bbox = [dv.getInt16(head + 36), dv.getInt16(head + 38), dv.getInt16(head + 40), dv.getInt16(head + 42)];
  const hhea = t.hhea.offset;
  const ascender = dv.getInt16(hhea + 4), descender = dv.getInt16(hhea + 6);
  const numH = dv.getUint16(hhea + 34);
  const numGlyphs = dv.getUint16(t.maxp.offset + 4);
  const advances = new Uint16Array(numGlyphs);
  for (let g = 0; g < numGlyphs; g++) advances[g] = g < numH ? dv.getUint16(t.hmtx.offset + g * 4) : advances[numH - 1];
  let capHeight = Math.round(ascender * 0.7), weight = 400;
  if (t['OS/2']) {
    const os2 = t['OS/2'].offset;
    weight = dv.getUint16(os2 + 4);
    if (dv.getUint16(os2) >= 2) capHeight = dv.getInt16(os2 + 88);
  }
  let italicAngle = 0;
  if (t.post) italicAngle = dv.getInt16(t.post.offset + 4) + dv.getUint16(t.post.offset + 6) / 65536;
  // cmap format 4 (3,1) or (0,x)
  const cm = t.cmap.offset;
  const nSub = dv.getUint16(cm + 2);
  let sub = -1;
  for (let i = 0; i < nSub; i++) {
    const pid = dv.getUint16(cm + 4 + i * 8), eid = dv.getUint16(cm + 6 + i * 8), off = dv.getUint32(cm + 8 + i * 8);
    if (dv.getUint16(cm + off) !== 4) continue;
    if (pid === 3 && eid === 1) { sub = cm + off; break; }
    if (pid === 0 && sub < 0) sub = cm + off;
  }
  if (sub < 0) throw new Error('Font has no Unicode cmap (format 4)');
  const segX2 = dv.getUint16(sub + 6);
  const endO = sub + 14, startO = endO + segX2 + 2, deltaO = startO + segX2, rangeO = deltaO + segX2;
  function glyphOf(cp) {
    if (cp > 0xFFFF) return 0;
    for (let i = 0; i < segX2; i += 2) {
      const end = dv.getUint16(endO + i);
      if (cp > end) continue;
      const start = dv.getUint16(startO + i);
      if (cp < start) return 0;
      const delta = dv.getInt16(deltaO + i), ro = dv.getUint16(rangeO + i);
      if (ro === 0) return (cp + delta) & 0xFFFF;
      const gi = dv.getUint16(rangeO + i + ro + (cp - start) * 2);
      return gi === 0 ? 0 : (gi + delta) & 0xFFFF;
    }
    return 0;
  }
  let psName = 'EmbeddedFont';
  if (t.name) {
    const no = t.name.offset, count = dv.getUint16(no + 2), strO = no + dv.getUint16(no + 4);
    for (let i = 0; i < count; i++) {
      const r = no + 6 + i * 12;
      const pid = dv.getUint16(r), nid = dv.getUint16(r + 6), len = dv.getUint16(r + 8), off = dv.getUint16(r + 10);
      if (nid !== 6) continue;
      let s = '';
      if (pid === 3 || pid === 0) { for (let k = 0; k < len; k += 2) s += String.fromCharCode(dv.getUint16(strO + off + k)); }
      else { for (let k = 0; k < len; k++) s += String.fromCharCode(bytes[strO + off + k]); }
      if (s) { psName = s.replace(/[^A-Za-z0-9\-]/g, ''); if (pid === 3) break; }
    }
  }
  return { unitsPerEm, bbox, ascender, descender, capHeight, weight, italicAngle, advances, glyphOf, psName };
}

class PDFFont {
  constructor(key, bytes) {
    this.key = key; // resource name, e.g. F1
    this.bytes = bytes;
    this.ttf = parseTTF(bytes);
    const s = 1000 / this.ttf.unitsPerEm;
    this.scale = s;
    this.widths = new Array(256).fill(0);
    for (let code = 32; code <= 255; code++) {
      const u = codeToUnicode(code);
      const g = u ? this.ttf.glyphOf(u) : 0;
      this.widths[code] = Math.round(this.ttf.advances[g] * s);
    }
    this.ascent = Math.round(this.ttf.ascender * s);
    this.descent = Math.round(this.ttf.descender * s);
    this.capHeight = Math.round(this.ttf.capHeight * s);
    this.name = this.ttf.psName;
  }
  /** WinAnsi codes for a JS string. */
  codes(str) { const out = []; for (const ch of String(str)) out.push(winAnsiCode(ch.codePointAt(0))); return out; }
  /** Exact advance width of a string in points at the given size (from the font's hmtx table). */
  widthOf(str, size) { let w = 0; for (const c of this.codes(str)) w += this.widths[c]; return (w * size) / 1000; }
  /** Characters that cannot be shown with this font's WinAnsi encoding. */
  unsupported(str) { const bad = []; for (const ch of String(str)) { const cp = ch.codePointAt(0); if (winAnsiCode(cp) === 63 && ch !== '?') bad.push(ch); } return bad; }
  capHeightAt(size) { return (this.capHeight * size) / 1000; }
}

// ---------- helpers ----------
function fmt(n) {
  if (!isFinite(n)) throw new Error('Non-finite number in PDF output');
  let s = (Math.round(n * 1000) / 1000).toFixed(3);
  s = s.replace(/\.?0+$/, '');
  return s === '-0' ? '0' : s;
}
function hexColor(c) {
  if (!c) return null;
  if (Array.isArray(c)) return c;
  let h = String(c).replace('#', '');
  if (h.length === 3) h = h.split('').map((x) => x + x).join('');
  return [parseInt(h.slice(0, 2), 16) / 255, parseInt(h.slice(2, 4), 16) / 255, parseInt(h.slice(4, 6), 16) / 255];
}
function colorOp(c, stroke) {
  const [r, g, b] = hexColor(c);
  if (r === g && g === b) return fmt(r) + (stroke ? ' G' : ' g');
  return fmt(r) + ' ' + fmt(g) + ' ' + fmt(b) + (stroke ? ' RG' : ' rg');
}
function alphaName(a) { return 'GA' + Math.round(Math.max(0, Math.min(1, a)) * 100); }
function pdfLiteralBytes(codes) {
  let s = '(';
  for (const c of codes) {
    if (c === 40 || c === 41 || c === 92) s += '\\' + String.fromCharCode(c);
    else if (c < 32 || c > 126) s += '\\' + c.toString(8).padStart(3, '0');
    else s += String.fromCharCode(c);
  }
  return s + ')';
}
function pdfTextString(str) {
  if (/^[\x20-\x7e]*$/.test(str)) return pdfLiteralBytes(Array.from(str, (ch) => ch.charCodeAt(0)));
  let hex = 'FEFF';
  for (let i = 0; i < str.length; i++) hex += str.charCodeAt(i).toString(16).padStart(4, '0').toUpperCase();
  return '<' + hex + '>';
}
const KAPPA = 0.5522847498;

/** Greedy word wrap using exact glyph widths. Returns array of lines. */
function wrapText(font, text, size, maxWidth) {
  const lines = [];
  for (const para of String(text).split('\n')) {
    const words = para.split(/\s+/).filter(Boolean);
    let line = '';
    for (const w of words) {
      const test = line ? line + ' ' + w : w;
      if (font.widthOf(test, size) <= maxWidth || !line) line = test;
      else { lines.push(line); line = w; }
    }
    lines.push(line);
  }
  return lines;
}

// ---------- Page ----------
class PDFPage {
  constructor(doc, width, height, opts) {
    opts = opts || {};
    this.doc = doc;
    this.width = width; this.height = height;
    this.trimBox = opts.trimBox || null; // {x,y,w,h} in top-left coords
    this.bleedBox = opts.bleedBox || null;
    this.meta = opts.meta || {};
    this.ops = [];
    this.links = [];
  }
  line(x1, y1, x2, y2, o) { o = o || {}; this.ops.push({ t: 'line', x1, y1, x2, y2, width: o.width == null ? 1 : o.width, color: o.color || '#000000', dash: o.dash || null, cap: o.cap || 0 }); return this; }
  rect(x, y, w, h, o) { o = o || {}; const op = { t: 'rect', x, y, w, h, r: o.radius || 0, fill: o.fill || null, stroke: o.stroke === undefined ? (o.fill ? null : '#000000') : o.stroke, width: o.width == null ? 1 : o.width, dash: o.dash || null }; if (o.alpha != null) op.alpha = o.alpha; if (o.guide) op.guide = true; this.ops.push(op); return this; }
  circle(cx, cy, r, o) { o = o || {}; this.ops.push({ t: 'circle', cx, cy, r, fill: o.fill || null, stroke: o.stroke === undefined ? (o.fill ? null : '#000000') : o.stroke, width: o.width == null ? 1 : o.width }); return this; }
  polyline(points, o) { o = o || {}; this.ops.push({ t: 'poly', pts: points.map((p) => [p[0], p[1]]), closed: !!o.closed, fill: o.fill || null, stroke: o.stroke === undefined ? (o.fill ? null : '#000000') : o.stroke, width: o.width == null ? 1 : o.width, join: o.join == null ? 1 : o.join, cap: o.cap == null ? 1 : o.cap, dash: o.dash || null }); return this; }
  /** Capsule (stadium) shape from (x1,y1) to (x2,y2) with radius r — used for word-search answer circles. */
  capsule(x1, y1, x2, y2, r, o) { o = o || {}; this.ops.push({ t: 'capsule', x1, y1, x2, y2, r, stroke: o.stroke || '#000000', width: o.width == null ? 1 : o.width, fill: o.fill || null }); return this; }
  /** Text: y is the BASELINE. align: left | center | right relative to x. */
  text(str, x, y, o) {
    o = o || {};
    const font = typeof o.font === 'string' ? this.doc.font(o.font) : (o.font || this.doc.font('regular'));
    const size = o.size || 12;
    const s = String(str);
    const w = font.widthOf(s, size);
    let sx = x;
    if (o.align === 'center') sx = x - w / 2; else if (o.align === 'right') sx = x - w;
    const op = { t: 'text', s, x: sx, y, w, font: font.key, size, color: o.color || '#000000' };
    if (o.angle) op.angle = o.angle; // degrees, counter-clockwise, rotating around (x, y)
    if (o.guide) op.guide = true; // not counted by bounds() (overlays such as trial watermarks)
    if (o.alpha != null) op.alpha = o.alpha; // 0..1 opacity (ExtGState)
    this.ops.push(op);
    return w;
  }
  /** Internal link: clickable rectangle that jumps to another page of this document. */
  link(x, y, w, h, target, o) {
    o = o || {};
    this.links.push({ x, y, w, h, target, fit: o.fit || 'Fit', top: o.top });
    return this;
  }
  /** Approximate ink bounds of all drawing ops (for overflow/clipping checks). */
  bounds() {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    const add = (a, b, c, d) => { x0 = Math.min(x0, a); y0 = Math.min(y0, b); x1 = Math.max(x1, c); y1 = Math.max(y1, d); };
    for (const op of this.ops) {
      if (op.guide) continue;
      const hw = (op.width || 0) / 2;
      if (op.t === 'line') add(Math.min(op.x1, op.x2) - hw, Math.min(op.y1, op.y2) - hw, Math.max(op.x1, op.x2) + hw, Math.max(op.y1, op.y2) + hw);
      else if (op.t === 'rect') add(op.x - (op.stroke ? hw : 0), op.y - (op.stroke ? hw : 0), op.x + op.w + (op.stroke ? hw : 0), op.y + op.h + (op.stroke ? hw : 0));
      else if (op.t === 'circle') add(op.cx - op.r - hw, op.cy - op.r - hw, op.cx + op.r + hw, op.cy + op.r + hw);
      else if (op.t === 'poly') for (const p of op.pts) add(p[0] - hw, p[1] - hw, p[0] + hw, p[1] + hw);
      else if (op.t === 'capsule') add(Math.min(op.x1, op.x2) - op.r - hw, Math.min(op.y1, op.y2) - op.r - hw, Math.max(op.x1, op.x2) + op.r + hw, Math.max(op.y1, op.y2) + op.r + hw);
      else if (op.t === 'text') { const f = this.doc.fontByKey(op.font); add(op.x, op.y - (f.ascent * op.size) / 1000, op.x + op.w, op.y - (f.descent * op.size) / 1000); }
    }
    if (x0 === Infinity) return null;
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  }
  _content() {
    const H = this.height;
    const Y = (y) => fmt(H - y);
    const out = [];
    for (const op of this.ops) {
      if (op.t === 'text') {
        let m = '1 0 0 1 ';
        if (op.angle) { const a = (op.angle * Math.PI) / 180, c = Math.cos(a), sn = Math.sin(a); m = fmt(c) + ' ' + fmt(sn) + ' ' + fmt(-sn) + ' ' + fmt(c) + ' '; }
        out.push((op.alpha != null ? 'q /' + alphaName(op.alpha) + ' gs ' : '') + 'BT ' + colorOp(op.color, false) + ' /' + op.font + ' ' + fmt(op.size) + ' Tf ' + m + fmt(op.x) + ' ' + Y(op.y) + ' Tm ' + pdfLiteralBytes(this.doc.fontByKey(op.font).codes(op.s)) + ' Tj ET' + (op.alpha != null ? ' Q' : ''));
        continue;
      }
      const parts = ['q'];
      if (op.alpha != null) parts.push('/' + alphaName(op.alpha) + ' gs');
      if (op.width != null) parts.push(fmt(op.width) + ' w');
      if (op.dash) parts.push('[' + op.dash.map(fmt).join(' ') + '] 0 d');
      if (op.t === 'line') {
        parts.push(op.cap + ' J', colorOp(op.color, true), fmt(op.x1) + ' ' + Y(op.y1) + ' m ' + fmt(op.x2) + ' ' + Y(op.y2) + ' l S');
      } else {
        if (op.fill) parts.push(colorOp(op.fill, false));
        if (op.stroke) parts.push(colorOp(op.stroke, true));
        if (op.t === 'poly') parts.push(op.join + ' j ' + op.cap + ' J');
        let path = '';
        if (op.t === 'rect') path = rectPath(op.x, H - op.y - op.h, op.w, op.h, Math.min(op.r, op.w / 2, op.h / 2));
        else if (op.t === 'circle') path = ellipsePath(op.cx, H - op.cy, op.r, op.r);
        else if (op.t === 'poly') path = op.pts.map((p, i) => fmt(p[0]) + ' ' + Y(p[1]) + (i ? ' l' : ' m')).join(' ') + (op.closed ? ' h' : '');
        else if (op.t === 'capsule') path = capsulePath(op.x1, H - op.y1, op.x2, H - op.y2, op.r);
        const paint = op.fill && op.stroke ? 'B' : op.fill ? 'f' : 'S';
        parts.push(path + ' ' + paint);
      }
      parts.push('Q');
      out.push(parts.join(' '));
    }
    return out.join('\n') + '\n';
  }
}
function rectPath(x, y, w, h, r) {
  if (!r) return fmt(x) + ' ' + fmt(y) + ' ' + fmt(w) + ' ' + fmt(h) + ' re';
  const k = r * KAPPA;
  const P = (a, b) => fmt(a) + ' ' + fmt(b);
  return [P(x + r, y) + ' m', P(x + w - r, y) + ' l', P(x + w - r + k, y) + ' ' + P(x + w, y + r - k) + ' ' + P(x + w, y + r) + ' c',
    P(x + w, y + h - r) + ' l', P(x + w, y + h - r + k) + ' ' + P(x + w - r + k, y + h) + ' ' + P(x + w - r, y + h) + ' c',
    P(x + r, y + h) + ' l', P(x + r - k, y + h) + ' ' + P(x, y + h - r + k) + ' ' + P(x, y + h - r) + ' c',
    P(x, y + r) + ' l', P(x, y + r - k) + ' ' + P(x + r - k, y) + ' ' + P(x + r, y) + ' c', 'h'].join(' ');
}
function ellipsePath(cx, cy, rx, ry) {
  const kx = rx * KAPPA, ky = ry * KAPPA;
  const P = (a, b) => fmt(a) + ' ' + fmt(b);
  return [P(cx + rx, cy) + ' m', P(cx + rx, cy + ky) + ' ' + P(cx + kx, cy + ry) + ' ' + P(cx, cy + ry) + ' c',
    P(cx - kx, cy + ry) + ' ' + P(cx - rx, cy + ky) + ' ' + P(cx - rx, cy) + ' c',
    P(cx - rx, cy - ky) + ' ' + P(cx - kx, cy - ry) + ' ' + P(cx, cy - ry) + ' c',
    P(cx + kx, cy - ry) + ' ' + P(cx + rx, cy - ky) + ' ' + P(cx + rx, cy) + ' c', 'h'].join(' ');
}
function capsulePath(x1, y1, x2, y2, r) {
  // PDF coordinates (y up). Two half circles joined by straight sides.
  const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy) || 1e-6;
  const ux = dx / len, uy = dy / len, nx = -uy, ny = ux;
  const P = (a, b) => fmt(a) + ' ' + fmt(b);
  const k = r * KAPPA;
  const pts = [];
  pts.push(P(x1 + nx * r, y1 + ny * r) + ' m');
  pts.push(P(x2 + nx * r, y2 + ny * r) + ' l');
  // half circle around end 2: from +n to -n via +u
  pts.push(P(x2 + nx * r + ux * k, y2 + ny * r + uy * k) + ' ' + P(x2 + ux * r + nx * k, y2 + uy * r + ny * k) + ' ' + P(x2 + ux * r, y2 + uy * r) + ' c');
  pts.push(P(x2 + ux * r - nx * k, y2 + uy * r - ny * k) + ' ' + P(x2 - nx * r + ux * k, y2 - ny * r + uy * k) + ' ' + P(x2 - nx * r, y2 - ny * r) + ' c');
  pts.push(P(x1 - nx * r, y1 - ny * r) + ' l');
  pts.push(P(x1 - nx * r - ux * k, y1 - ny * r - uy * k) + ' ' + P(x1 - ux * r - nx * k, y1 - uy * r - ny * k) + ' ' + P(x1 - ux * r, y1 - uy * r) + ' c');
  pts.push(P(x1 - ux * r + nx * k, y1 - uy * r + ny * k) + ' ' + P(x1 + nx * r - ux * k, y1 + ny * r - uy * k) + ' ' + P(x1 + nx * r, y1 + ny * r) + ' c');
  pts.push('h');
  return pts.join(' ');
}

// ---------- Document ----------
class PDFDocument {
  constructor(opts) {
    opts = opts || {};
    this.info = { Title: opts.title || 'Untitled', Author: opts.author || '', Subject: opts.subject || '', Creator: opts.creator || 'PuzzleCrate', Producer: opts.producer || 'PuzzleCrate PDF Engine 1.0', Keywords: opts.keywords || '' };
    this.creationDate = opts.creationDate || 'D:20260101000000Z';
    this.pages = [];
    this.fonts = [];
    this._fontByName = {};
    this._fontByKey = {};
    this.outlineRoot = { children: [] };
    this.pageMode = opts.pageMode || null; // 'UseOutlines' to open with bookmarks panel
  }
  addFont(name, bytes) {
    if (this._fontByName[name]) return this._fontByName[name];
    // share parsed font if the same bytes object is registered twice
    const f = new PDFFont('F' + (this.fonts.length + 1), bytes);
    this.fonts.push(f); this._fontByName[name] = f; this._fontByKey[f.key] = f;
    return f;
  }
  font(name) { const f = this._fontByName[name]; if (!f) throw new Error('Font not registered: ' + name); return f; }
  fontByKey(k) { return this._fontByKey[k]; }
  addPage(width, height, opts) { const p = new PDFPage(this, width, height, opts); p.index = this.pages.length; this.pages.push(p); return p; }
  /** Add a bookmark. target: page index or page object. Returns a node you can pass as opts.parent. */
  addOutline(title, target, opts) {
    opts = opts || {};
    const node = { title: String(title), target, children: [], open: opts.open !== false };
    (opts.parent || this.outlineRoot).children.push(node);
    return node;
  }
  _pageIndex(target) { const i = typeof target === 'number' ? target : target.index; if (!(i >= 0 && i < this.pages.length)) throw new Error('Link/outline target page out of range: ' + i); return i; }

  /** Build PDF bytes synchronously (streams uncompressed). */
  saveSync() { return this._assemble(null); }
  /** Build PDF bytes; compresses streams with Flate when CompressionStream is available. */
  async save(opts) {
    opts = opts || {};
    const compress = opts.compress !== false && typeof CompressionStream !== 'undefined';
    if (!compress) return this._assemble(null);
    const streams = this._collectStreams();
    const comp = new Map();
    for (const s of streams) comp.set(s.id, await deflate(s.data));
    return this._assemble(comp);
  }
  _collectStreams() {
    const list = [];
    this.fonts.forEach((f, i) => list.push({ id: 'font' + i, data: f.bytes }));
    this.pages.forEach((p, i) => list.push({ id: 'page' + i, data: new TextEncoder().encode(p._content()) }));
    return list;
  }
  _assemble(comp) {
    const enc = new TextEncoder();
    const objs = []; // index = obj number - 1 ; each { head: string, stream?: Uint8Array }
    const alloc = () => { objs.push(null); return objs.length; };
    const catalogN = alloc(), pagesN = alloc();
    const fontN = this.fonts.map((f, i) => {
      const fileN = alloc(), descN = alloc(), dictN = alloc();
      let data = f.bytes, filter = '';
      if (comp) { data = comp.get('font' + i); filter = ' /Filter /FlateDecode'; }
      objs[fileN - 1] = { head: '<< /Length ' + data.length + ' /Length1 ' + f.bytes.length + filter + ' >>', stream: data };
      const bb = f.ttf.bbox.map((v) => Math.round(v * f.scale));
      const flags = 32 | (f.ttf.italicAngle ? 64 : 0);
      objs[descN - 1] = { head: '<< /Type /FontDescriptor /FontName /' + f.name + ' /Flags ' + flags + ' /FontBBox [' + bb.join(' ') + '] /ItalicAngle ' + fmt(f.ttf.italicAngle) + ' /Ascent ' + f.ascent + ' /Descent ' + f.descent + ' /CapHeight ' + f.capHeight + ' /StemV ' + (f.ttf.weight >= 600 ? 140 : 80) + ' /FontFile2 ' + fileN + ' 0 R >>' };
      objs[dictN - 1] = { head: '<< /Type /Font /Subtype /TrueType /BaseFont /' + f.name + ' /FirstChar 32 /LastChar 255 /Widths [' + f.widths.slice(32).join(' ') + '] /Encoding /WinAnsiEncoding /FontDescriptor ' + descN + ' 0 R >>' };
      return dictN;
    });
    const fontRes = '<< ' + this.fonts.map((f, i) => '/' + f.key + ' ' + fontN[i] + ' 0 R').join(' ') + ' >>';
    const alphas = new Set();
    for (const pg of this.pages) for (const op of pg.ops) if (op.alpha != null) alphas.add(alphaName(op.alpha));
    const gsRes = alphas.size ? ' /ExtGState << ' + Array.from(alphas).map((n) => '/' + n + ' << /Type /ExtGState /ca ' + fmt(Number(n.slice(2)) / 100) + ' /CA ' + fmt(Number(n.slice(2)) / 100) + ' >>').join(' ') + ' >>' : '';
    const pageN = this.pages.map(() => alloc());
    const contentN = this.pages.map(() => alloc());
    const annotN = this.pages.map((p) => p.links.map(() => alloc()));
    this.pages.forEach((p, i) => {
      const H = p.height;
      const box = (b) => '[' + [b.x, H - b.y - b.h, b.x + b.w, H - b.y].map(fmt).join(' ') + ']';
      let extra = '';
      if (p.trimBox) extra += ' /TrimBox ' + box(p.trimBox);
      if (p.bleedBox) extra += ' /BleedBox ' + box(p.bleedBox);
      if (p.links.length) extra += ' /Annots [' + annotN[i].map((n) => n + ' 0 R').join(' ') + ']';
      objs[pageN[i] - 1] = { head: '<< /Type /Page /Parent ' + pagesN + ' 0 R /MediaBox [0 0 ' + fmt(p.width) + ' ' + fmt(p.height) + ']' + extra + ' /Resources << /Font ' + fontRes + gsRes + ' /ProcSet [/PDF /Text] >> /Contents ' + contentN[i] + ' 0 R >>' };
      let data = comp ? comp.get('page' + i) : enc.encode(p._content());
      objs[contentN[i] - 1] = { head: '<< /Length ' + data.length + (comp ? ' /Filter /FlateDecode' : '') + ' >>', stream: data };
      p.links.forEach((l, k) => {
        const ti = this._pageIndex(l.target);
        const tp = this.pages[ti];
        const dest = l.fit === 'XYZ' ? '[' + pageN[ti] + ' 0 R /XYZ 0 ' + fmt(tp.height - (l.top || 0)) + ' 0]' : '[' + pageN[ti] + ' 0 R /Fit]';
        objs[annotN[i][k] - 1] = { head: '<< /Type /Annot /Subtype /Link /Rect ' + box({ x: l.x, y: l.y, w: l.w, h: l.h }) + ' /Border [0 0 0] /F 4 /Dest ' + dest + ' >>' };
      });
    });
    // outlines
    let outlinesN = 0;
    if (this.outlineRoot.children.length) {
      outlinesN = alloc();
      const assign = (node) => { node.children.forEach((c) => { c.n = alloc(); assign(c); }); };
      assign(this.outlineRoot);
      const visibleCount = (node) => node.children.reduce((a, c) => a + 1 + (c.open ? visibleCount(c) : 0), 0);
      const write = (node, parentN) => {
        node.children.forEach((c, idx) => {
          const prev = node.children[idx - 1], next = node.children[idx + 1];
          const ti = this._pageIndex(c.target);
          let h = '<< /Title ' + pdfTextString(c.title) + ' /Parent ' + parentN + ' 0 R /Dest [' + pageN[ti] + ' 0 R /Fit]';
          if (prev) h += ' /Prev ' + prev.n + ' 0 R';
          if (next) h += ' /Next ' + next.n + ' 0 R';
          if (c.children.length) {
            const cnt = visibleCount(c);
            h += ' /First ' + c.children[0].n + ' 0 R /Last ' + c.children[c.children.length - 1].n + ' 0 R /Count ' + (c.open ? cnt : -cnt);
          }
          objs[c.n - 1] = { head: h + ' >>' };
          write(c, c.n);
        });
      };
      write(this.outlineRoot, outlinesN);
      const r = this.outlineRoot.children;
      objs[outlinesN - 1] = { head: '<< /Type /Outlines /First ' + r[0].n + ' 0 R /Last ' + r[r.length - 1].n + ' 0 R /Count ' + visibleCount(this.outlineRoot) + ' >>' };
    }
    objs[pagesN - 1] = { head: '<< /Type /Pages /Kids [' + pageN.map((n) => n + ' 0 R').join(' ') + '] /Count ' + this.pages.length + ' >>' };
    let cat = '<< /Type /Catalog /Pages ' + pagesN + ' 0 R';
    if (outlinesN) cat += ' /Outlines ' + outlinesN + ' 0 R';
    if (this.pageMode) cat += ' /PageMode /' + this.pageMode;
    objs[catalogN - 1] = { head: cat + ' >>' };
    const infoN = alloc();
    const info = Object.keys(this.info).filter((k) => this.info[k]).map((k) => '/' + k + ' ' + pdfTextString(String(this.info[k]))).join(' ');
    objs[infoN - 1] = { head: '<< ' + info + ' /CreationDate (' + this.creationDate + ') /ModDate (' + this.creationDate + ') >>' };

    // serialize
    const chunks = []; let pos = 0;
    const push = (u8) => { chunks.push(u8); pos += u8.length; };
    push(enc.encode('%PDF-1.7\n'));
    push(new Uint8Array([37, 226, 227, 207, 211, 10])); // binary marker comment
    const offsets = [];
    objs.forEach((o, i) => {
      offsets.push(pos);
      push(enc.encode((i + 1) + ' 0 obj\n' + o.head + '\n'));
      if (o.stream) { push(enc.encode('stream\n')); push(o.stream); push(enc.encode('\nendstream\n')); }
      push(enc.encode('endobj\n'));
    });
    const body = concat(chunks, pos);
    const id = sha256Short(body);
    const xrefPos = pos;
    let xref = 'xref\n0 ' + (objs.length + 1) + '\n0000000000 65535 f \n';
    for (const off of offsets) xref += String(off).padStart(10, '0') + ' 00000 n \n';
    xref += 'trailer\n<< /Size ' + (objs.length + 1) + ' /Root ' + catalogN + ' 0 R /Info ' + infoN + ' 0 R /ID [<' + id + '> <' + id + '>] >>\nstartxref\n' + xrefPos + '\n%%EOF\n';
    const tail = enc.encode(xref);
    const out = new Uint8Array(body.length + tail.length);
    out.set(body); out.set(tail, body.length);
    return out;
  }
}
function concat(chunks, total) { const out = new Uint8Array(total); let o = 0; for (const c of chunks) { out.set(c, o); o += c.length; } return out; }
function sha256Short(bytes) {
  // deterministic document ID (first 16 bytes of SHA-256 of the body)
  const { sha256Hex } = require('./core/sha256.js');
  return sha256Hex(bytes).slice(0, 32).toUpperCase();
}
async function deflate(u8) {
  const cs = new CompressionStream('deflate');
  const writer = cs.writable.getWriter();
  writer.write(u8); writer.close();
  const buf = await new Response(cs.readable).arrayBuffer();
  return new Uint8Array(buf);
}
function base64ToBytes(b64) {
  if (typeof atob === 'function') { const bin = atob(b64); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; }
  return new Uint8Array(Buffer.from(b64, 'base64'));
}

module.exports = { PDFDocument, PDFPage, PDFFont, parseTTF, wrapText, inch, PT_PER_IN, fmt, winAnsiCode, base64ToBytes };

};
__defs["layout/kdp-spec.js"] = function(module, exports, require){
'use strict';
// Amazon KDP paperback interior rules (checked 2026-12-13 against KDP Help:
// "Set Trim Size, Bleed, and Margins" and "Fix Paperback and Hardcover Formatting Issues").
const IN = 72;
// Page limits: KDP "Trim size specifications" table, black ink and white paper (checked 2026-12-14).
const TRIMS = {
  '8.5x11': { w: 8.5, h: 11, label: '8.5 × 11 in (Large / Letter)', maxPages: 590 },
  '6x9': { w: 6, h: 9, label: '6 × 9 in (Standard paperback)', maxPages: 828 },
  '8x10': { w: 8, h: 10, label: '8 × 10 in', maxPages: 828 },
  '7x10': { w: 7, h: 10, label: '7 × 10 in', maxPages: 828 },
  '8.5x8.5': { w: 8.5, h: 8.5, label: '8.5 × 8.5 in (Square)', maxPages: 590 },
  '5.5x8.5': { w: 5.5, h: 8.5, label: '5.5 × 8.5 in (Digest)', maxPages: 828 },
  '5x8': { w: 5, h: 8, label: '5 × 8 in (Pocket)', maxPages: 828 },
  '5.06x7.81': { w: 5.06, h: 7.81, label: '5.06 × 7.81 in', maxPages: 828 },
  '5.25x8': { w: 5.25, h: 8, label: '5.25 × 8 in', maxPages: 828 },
  '6.14x9.21': { w: 6.14, h: 9.21, label: '6.14 × 9.21 in', maxPages: 828 },
  '6.69x9.61': { w: 6.69, h: 9.61, label: '6.69 × 9.61 in', maxPages: 828 },
  '7.44x9.69': { w: 7.44, h: 9.69, label: '7.44 × 9.69 in', maxPages: 828 },
  '7.5x9.25': { w: 7.5, h: 9.25, label: '7.5 × 9.25 in', maxPages: 828 },
  '8.25x8.25': { w: 8.25, h: 8.25, label: '8.25 × 8.25 in (Square)', maxPages: 800 },
  '8.25x6': { w: 8.25, h: 6, label: '8.25 × 6 in (Landscape)', maxPages: 800 },
  '8.27x11.69': { w: 8.27, h: 11.69, label: '8.27 × 11.69 in (A4)', maxPages: 780 },
  'letter': { w: 8.5, h: 11, label: 'US Letter 8.5 × 11 in (TpT / Etsy printable)', maxPages: 9999, printable: true }
};
const MIN_PAGES = 24;
const BLEED = 0.125;
// [maxPages, inside margin (gutter) in inches]
const GUTTER_TABLE = [[150, 0.375], [300, 0.5], [500, 0.625], [700, 0.75], [828, 0.875]];
const MIN_OUTSIDE_NO_BLEED = 0.25, MIN_OUTSIDE_BLEED = 0.375;
const SAFETY_EXTRA_INSIDE = 0.125; // PuzzleCrate default: KDP minimum + 1/8 in for safety
const DEFAULT_OUTSIDE = 0.5;

/** KDP minimum inside margin for a page count (KDP rounds page counts up to even). */
function kdpMinGutter(pageCount) {
  const n = Math.max(MIN_PAGES, pageCount + (pageCount % 2));
  for (const [max, g] of GUTTER_TABLE) if (n <= max) return g;
  return GUTTER_TABLE[GUTTER_TABLE.length - 1][1];
}
function minOutside(bleed) { return bleed ? MIN_OUTSIDE_BLEED : MIN_OUTSIDE_NO_BLEED; }

/**
 * Geometry of one page (all values in points, top-left origin).
 * pageNumber is 1-based; odd pages are right-hand (recto) pages, so their gutter is on the LEFT.
 */
function pageGeometry(o) {
  const trim = TRIMS[o.trim];
  if (!trim) throw new Error('Unknown trim size: ' + o.trim);
  const printable = o.layout === 'worksheet' || trim.printable;
  const bleed = !printable && !!o.bleed;
  const W = trim.w * IN, H = trim.h * IN, b = bleed ? BLEED * IN : 0;
  const isRight = o.pageNumber % 2 === 1;
  const mediaW = W + b, mediaH = H + 2 * b;
  const trimX = isRight ? 0 : b, trimY = b;
  const outsideIn = Math.max(o.outerMargin == null ? DEFAULT_OUTSIDE : o.outerMargin, minOutside(bleed));
  let insideIn, gutterMin = null;
  if (printable) insideIn = outsideIn;
  else { gutterMin = kdpMinGutter(o.totalPages); insideIn = gutterMin + SAFETY_EXTRA_INSIDE; }
  const leftIn = printable ? outsideIn : (isRight ? insideIn : outsideIn);
  const rightIn = printable ? outsideIn : (isRight ? outsideIn : insideIn);
  const content = { x: trimX + leftIn * IN, y: trimY + outsideIn * IN, w: W - (leftIn + rightIn) * IN, h: H - 2 * outsideIn * IN };
  return {
    mediaW, mediaH, bleed, printable, isRight,
    trimBox: { x: trimX, y: trimY, w: W, h: H },
    bleedBox: bleed ? { x: 0, y: 0, w: mediaW, h: mediaH } : null,
    content, insideIn, outsideIn, gutterMin,
    gutterSide: printable ? null : (isRight ? 'left' : 'right')
  };
}
module.exports = { TRIMS, MIN_PAGES, BLEED, GUTTER_TABLE, kdpMinGutter, minOutside, pageGeometry, SAFETY_EXTRA_INSIDE, DEFAULT_OUTSIDE, MIN_OUTSIDE_NO_BLEED, MIN_OUTSIDE_BLEED };

};
__defs["puzzles/content.js"] = function(module, exports, require){
'use strict';
// Built-in content. All word lists are plain everyday nouns compiled for PuzzleCrate, and every
// cryptogram sentence below was written for PuzzleCrate (no famous quotes, lyrics, brands or titles).
const THEMES = {
  animals: { label: 'Animals', words: ['LION', 'TIGER', 'ZEBRA', 'GIRAFFE', 'MONKEY', 'RABBIT', 'TURTLE', 'PANDA', 'KOALA', 'BEAVER', 'OTTER', 'MOOSE', 'CAMEL', 'HIPPO', 'LLAMA', 'FERRET', 'BADGER', 'JAGUAR', 'GORILLA', 'HEDGEHOG', 'SQUIRREL', 'KANGAROO', 'LEOPARD', 'BISON', 'WALRUS', 'FOX', 'WOLF', 'BEAR', 'DEER', 'MOUSE'] },
  ocean: { label: 'Ocean Life', words: ['WHALE', 'SHARK', 'DOLPHIN', 'OCTOPUS', 'SQUID', 'CRAB', 'LOBSTER', 'SEAHORSE', 'STARFISH', 'JELLYFISH', 'CORAL', 'OYSTER', 'CLAM', 'SHRIMP', 'SEAL', 'PELICAN', 'TIDE', 'WAVE', 'REEF', 'KELP', 'SAND', 'SHELL', 'URCHIN', 'MANATEE', 'PLANKTON', 'ANCHOR', 'LAGOON', 'CURRENT'] },
  food: { label: 'Tasty Food', words: ['PIZZA', 'PASTA', 'BREAD', 'CHEESE', 'BUTTER', 'SALAD', 'SOUP', 'NOODLES', 'RICE', 'TACO', 'BURRITO', 'PANCAKE', 'WAFFLE', 'MUFFIN', 'COOKIE', 'CEREAL', 'YOGURT', 'OMELET', 'SANDWICH', 'PRETZEL', 'POPCORN', 'BAGEL', 'HONEY', 'JAM', 'PICKLE', 'DUMPLING', 'CURRY', 'STEW'] },
  fruitveg: { label: 'Fruits and Vegetables', words: ['APPLE', 'BANANA', 'CHERRY', 'GRAPE', 'LEMON', 'MANGO', 'ORANGE', 'PEACH', 'PEAR', 'PLUM', 'KIWI', 'MELON', 'PAPAYA', 'CARROT', 'CELERY', 'POTATO', 'TOMATO', 'ONION', 'GARLIC', 'PEPPER', 'SPINACH', 'CABBAGE', 'RADISH', 'PUMPKIN', 'BROCCOLI', 'LETTUCE', 'TURNIP', 'BEET'] },
  garden: { label: 'In the Garden', words: ['FLOWER', 'TULIP', 'DAISY', 'ROSE', 'LILY', 'SUNFLOWER', 'SEED', 'SOIL', 'SPROUT', 'ROOTS', 'LEAF', 'STEM', 'PETAL', 'SHOVEL', 'RAKE', 'HOSE', 'BUCKET', 'FENCE', 'BENCH', 'WORM', 'BEETLE', 'BLOSSOM', 'HEDGE', 'IVY', 'MOSS', 'COMPOST', 'TROWEL', 'GREENHOUSE'] },
  weather: { label: 'Weather', words: ['SUNNY', 'CLOUDY', 'RAIN', 'SNOW', 'HAIL', 'SLEET', 'FOG', 'MIST', 'WIND', 'STORM', 'THUNDER', 'LIGHTNING', 'RAINBOW', 'BREEZE', 'DRIZZLE', 'FROST', 'ICICLE', 'TORNADO', 'HURRICANE', 'MONSOON', 'HUMID', 'CHILLY', 'FORECAST', 'CLIMATE', 'DEW', 'GUST', 'BLIZZARD', 'DROUGHT'] },
  seasons: { label: 'Four Seasons', words: ['SPRING', 'SUMMER', 'AUTUMN', 'WINTER', 'HARVEST', 'BLOOM', 'PICNIC', 'BEACH', 'SUNSHINE', 'SCARF', 'MITTENS', 'SLED', 'SNOWMAN', 'ACORN', 'MAPLE', 'LEAVES', 'SANDALS', 'SWIMMING', 'CAMPFIRE', 'COCOA', 'BLANKET', 'SWEATER', 'PUDDLE', 'UMBRELLA', 'KITE', 'BUTTERFLY', 'ORCHARD', 'GOURD'] },
  school: { label: 'Back to School', words: ['PENCIL', 'ERASER', 'RULER', 'CRAYON', 'MARKER', 'NOTEBOOK', 'BACKPACK', 'TEACHER', 'STUDENT', 'LIBRARY', 'RECESS', 'LUNCH', 'GLOBE', 'SCISSORS', 'GLUE', 'PAPER', 'DESK', 'CHAIR', 'CHALK', 'LESSON', 'SPELLING', 'MATH', 'SCIENCE', 'HISTORY', 'MUSIC', 'ART', 'QUIZ', 'FOLDER'] },
  space: { label: 'Outer Space', words: ['PLANET', 'STAR', 'MOON', 'COMET', 'GALAXY', 'ORBIT', 'ROCKET', 'ASTRONAUT', 'METEOR', 'NEBULA', 'SATURN', 'MARS', 'VENUS', 'JUPITER', 'MERCURY', 'NEPTUNE', 'URANUS', 'EARTH', 'GRAVITY', 'CRATER', 'ECLIPSE', 'TELESCOPE', 'SATELLITE', 'COSMOS', 'ASTEROID', 'SHUTTLE', 'LAUNCH', 'UNIVERSE'] },
  sports: { label: 'Sports and Games', words: ['SOCCER', 'TENNIS', 'HOCKEY', 'BASEBALL', 'GOLF', 'RUGBY', 'CRICKET', 'BOXING', 'ROWING', 'SKIING', 'SURFING', 'CYCLING', 'KARATE', 'ARCHERY', 'BOWLING', 'FENCING', 'SAILING', 'DIVING', 'SPRINT', 'MARATHON', 'GOAL', 'TEAM', 'COACH', 'REFEREE', 'MEDAL', 'TROPHY', 'STADIUM', 'HELMET'] },
  kitchen: { label: 'In the Kitchen', words: ['OVEN', 'STOVE', 'KETTLE', 'TOASTER', 'BLENDER', 'SPATULA', 'WHISK', 'LADLE', 'SKILLET', 'POT', 'PAN', 'PLATE', 'BOWL', 'SPOON', 'FORK', 'KNIFE', 'NAPKIN', 'APRON', 'RECIPE', 'COLANDER', 'GRATER', 'MIXER', 'FREEZER', 'PANTRY', 'TEAPOT', 'MUG', 'TRAY', 'SIEVE'] },
  music: { label: 'Music', words: ['PIANO', 'GUITAR', 'VIOLIN', 'CELLO', 'FLUTE', 'TRUMPET', 'DRUM', 'HARP', 'BANJO', 'CLARINET', 'TUBA', 'OBOE', 'UKULELE', 'TROMBONE', 'XYLOPHONE', 'MELODY', 'RHYTHM', 'TEMPO', 'CHORD', 'CHORUS', 'CONCERT', 'BAND', 'CHOIR', 'SONG', 'NOTE', 'BEAT', 'HARMONY', 'ORCHESTRA'] },
  jobs: { label: 'People at Work', words: ['DOCTOR', 'NURSE', 'FARMER', 'BAKER', 'PILOT', 'CHEF', 'DENTIST', 'PAINTER', 'PLUMBER', 'TAILOR', 'WRITER', 'SINGER', 'DANCER', 'JUDGE', 'LAWYER', 'BANKER', 'BARBER', 'GARDENER', 'ENGINEER', 'MECHANIC', 'SCIENTIST', 'LIBRARIAN', 'CARPENTER', 'FIREFIGHTER', 'ARCHITECT', 'VET', 'CLERK', 'DRIVER'] },
  travel: { label: 'Travel and Transport', words: ['TRAIN', 'PLANE', 'BUS', 'TAXI', 'SUBWAY', 'FERRY', 'BICYCLE', 'SCOOTER', 'TRUCK', 'TRAM', 'YACHT', 'CANOE', 'KAYAK', 'HELICOPTER', 'AIRPORT', 'STATION', 'TICKET', 'PASSPORT', 'LUGGAGE', 'MAP', 'JOURNEY', 'HIGHWAY', 'BRIDGE', 'TUNNEL', 'HARBOR', 'SUITCASE', 'COMPASS', 'ROUTE'] },
  camping: { label: 'Camping Trip', words: ['TENT', 'LANTERN', 'FLASHLIGHT', 'HIKING', 'TRAIL', 'FOREST', 'RIVER', 'LAKE', 'CANYON', 'CABIN', 'HAMMOCK', 'COOLER', 'MARSHMALLOW', 'FIREWOOD', 'BACKPACK', 'BINOCULARS', 'CANTEEN', 'KNAPSACK', 'MOUNTAIN', 'MEADOW', 'PINECONE', 'OWL', 'STARS', 'COMPASS', 'MAP', 'BOOTS', 'PADDLE', 'WATERFALL'] },
  birds: { label: 'Birds', words: ['ROBIN', 'SPARROW', 'EAGLE', 'HAWK', 'FALCON', 'OWL', 'PARROT', 'PENGUIN', 'FLAMINGO', 'PEACOCK', 'SWAN', 'GOOSE', 'DUCK', 'HERON', 'CRANE', 'STORK', 'PIGEON', 'DOVE', 'CROW', 'RAVEN', 'FINCH', 'WREN', 'CARDINAL', 'BLUEJAY', 'TOUCAN', 'OSTRICH', 'PUFFIN', 'GULL'] },
  farm: { label: 'On the Farm', words: ['BARN', 'TRACTOR', 'COW', 'PIG', 'SHEEP', 'GOAT', 'HORSE', 'CHICKEN', 'ROOSTER', 'DONKEY', 'PONY', 'LAMB', 'CALF', 'PIGLET', 'HAY', 'SILO', 'FIELD', 'PASTURE', 'STABLE', 'CORN', 'WHEAT', 'MILK', 'EGGS', 'FARMER', 'PLOW', 'ORCHARD', 'FENCE', 'SCARECROW'] },
  feelings: { label: 'Feelings', words: ['HAPPY', 'CALM', 'BRAVE', 'PROUD', 'KIND', 'GENTLE', 'CHEERFUL', 'CURIOUS', 'EXCITED', 'GRATEFUL', 'HOPEFUL', 'JOYFUL', 'PATIENT', 'PEACEFUL', 'RELAXED', 'SILLY', 'SURPRISED', 'THANKFUL', 'CONFIDENT', 'FRIENDLY', 'CARING', 'LOVING', 'ELATED', 'CONTENT', 'COZY', 'PLAYFUL', 'SHY', 'GLAD'] }
};

// Original sentences written for PuzzleCrate. Free to use inside books made with PuzzleCrate.
const QUOTES = [
  'A small step every day builds a long road.',
  'The kettle never boils faster because you stare at it.',
  'Plant the seed today and thank yourself next spring.',
  'A tidy desk is a quiet invitation to begin.',
  'Good friends are like warm socks on a cold morning.',
  'The best map is the one you draw while walking.',
  'Patience turns hard puzzles into happy endings.',
  'Every sunrise is a fresh page in an open notebook.',
  'A gentle word can open a door that force cannot.',
  'Curiosity is the lantern that lights the next room.',
  'Rain makes the garden grow and the puddles shine.',
  'A shared joke turns strangers into neighbors.',
  'A bicycle only balances once you start pedaling.',
  'Busy hands and a calm mind make light work.',
  'The tallest tree was once a seed that stayed put.',
  'A good question is worth more than a quick answer.',
  'Slow honey is still sweeter than fast vinegar.',
  'Practice is just tomorrow saying hello early.',
  'Even the moon has phases, so be kind to yourself.',
  'Share your umbrella and the storm feels smaller.',
  'The river carves stone not by force but by staying.',
  'Write it down, or the idea will fly away by lunch.',
  'A smile costs nothing and still pays everyone back.',
  'Sharpen your pencils before the test, not during it.',
  'Big dreams fit nicely inside small daily habits.',
  'The quiet library holds a thousand loud adventures.',
  'Mistakes are the footprints of someone trying.',
  'A warm meal tastes better at a crowded table.',
  'Stars are easier to see when you turn off the noise.',
  'A new skill is a pocket that never gets a hole.',
  'Morning people get sunrises and night owls get comets.',
  'One kind deed can ripple further than you will see.',
  'A garden teaches patience one green leaf at a time.',
  'Try one new recipe and your kitchen gets bigger.',
  'The puzzle looks hard until you find the first corner.',
  'Bring a snack, a map, and a little extra bravery.',
  'Tea tastes best when shared with a patient friend.',
  'Keep your boots muddy and your heart open.',
  'An open window lets in both breeze and birdsong.',
  'Your first pancake is allowed to be a little lumpy.',
  'Hold the door and you may open a whole day for someone.',
  'A walk in the park can untangle a knotted day.',
  'Make a list of good things and watch it keep growing.',
  'The road is long, but the view keeps getting better.',
  'Bright ideas often arrive while washing the dishes.',
  'Quiet ears often hear the clever answer first.',
  'Teach a neighbor a trick and now two people know it.',
  'Some puzzles need coffee and some need a nap.',
  'Snowflakes are fragile, but look what they do together.',
  'Old shoes know the way home even in the dark.',
  'Better to ask the way than to wander all afternoon.',
  'Thank the cook and the soup somehow tastes richer.',
  'Wisdom grows in quiet corners and long conversations.',
  'Do the hard thing first and the day feels lighter.',
  'The ocean is made of drops that kept showing up.',
  'A short nap can fix what an hour of grumbling cannot.',
  'A song in the morning keeps the grumbles away.',
  'Plans are pencil sketches; the day adds the color.',
  'Clear skies come to those who wait out the clouds.',
  'Hope is a small boat that floats in deep water.',
  'An honest friend is a mirror that also gives hugs.',
  'Twig by twig the sparrow finishes its tiny home.',
  'The blank page is only scary until the first word.',
  'Fresh bread and fresh starts both need a little time.',
  'Good habits are seeds that bloom while you sleep.',
  'Turn the page, the next chapter might surprise you.',
  'A brave heart and comfy shoes will take you far.',
  'Never judge a cookie by its slightly burnt edges.',
  'Every closed door is also a wall to hang a picture on.',
  'The sun does not ask permission to shine on Monday.',
  'Clouds pass, coffee cools, and the puzzle gets solved.',
  'Pack extra patience; trails are longer than their signs.'
];
// Short words we never want to appear by accident in random filler (ROT13-encoded to keep the source clean).
const BLOCKED_ROT13 = ['SHPX', 'FUVG', 'PHAG', 'QVPX', 'PBPX', 'CVFF', 'GJNG', 'FYHG', 'JUBER', 'SNT', 'ANMV', 'UBEAL', 'ONFGNEQ', 'NFF', 'ONYYF', 'GVGF', 'FRK', 'CBEA', 'XVYY', 'QVR', 'ENCR', 'ARTEB', 'ANTTRE'];
function rot13(s) { return s.replace(/[A-Z]/g, (c) => String.fromCharCode(((c.charCodeAt(0) - 65 + 13) % 26) + 65)); }
const BLOCKED = BLOCKED_ROT13.map(rot13);
module.exports = { THEMES, QUOTES, BLOCKED };

};
__defs["puzzles/words.js"] = function(module, exports, require){
'use strict';
// Word input helpers shared by Word Search and Word Scramble.
/** Parse pasted text or CSV into raw word strings. Accepts one-per-line, commas, semicolons, tabs and quoted CSV. */
function parseWordInput(text) {
  if (!text) return [];
  const out = [];
  const lines = String(text).replace(/\r\n?/g, '\n').split('\n');
  for (let li = 0; li < lines.length; li++) {
    const line = lines[li];
    const cells = [];
    let cur = '', q = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (q) { if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') q = false; else cur += ch; }
      else if (ch === '"') q = true;
      else if (ch === ',' || ch === ';' || ch === '\t') { cells.push(cur); cur = ''; }
      else cur += ch;
    }
    cells.push(cur);
    for (const c of cells) { const t = c.trim(); if (t) out.push(t); }
  }
  if (out.length && /^(words?|term|vocab(ulary)?)$/i.test(out[0])) out.shift();
  return out;
}
/** Normalize to A–Z upper case; report rejected entries with plain-English reasons. */
function normalizeWords(raw, opts) {
  opts = opts || {};
  const minLen = opts.minLen || 2, maxLen = opts.maxLen || 99;
  const words = [], rejected = [], seen = new Set();
  for (const r of raw) {
    const deaccent = String(r).normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const w = deaccent.toUpperCase().replace(/[\s\-'’.]/g, '');
    if (!w) continue;
    if (/[^A-Z]/.test(w)) { rejected.push({ word: r, reason: 'only letters A–Z can be used' }); continue; }
    if (w.length < minLen) { rejected.push({ word: r, reason: 'too short (minimum ' + minLen + ' letters)' }); continue; }
    if (w.length > maxLen) { rejected.push({ word: r, reason: 'too long for the grid (maximum ' + maxLen + ' letters)' }); continue; }
    if (seen.has(w)) continue;
    seen.add(w); words.push(w);
  }
  return { words, rejected };
}
module.exports = { parseWordInput, normalizeWords };

};
__defs["puzzles/sudoku.js"] = function(module, exports, require){
'use strict';
const { RNG } = require('../core/rng.js');
// Sudoku generator with a bitmask solver that proves every puzzle has exactly one solution.
const ROW = [], COL = [], BOX = [], PEERS = [];
for (let i = 0; i < 81; i++) { ROW[i] = Math.floor(i / 9); COL[i] = i % 9; BOX[i] = Math.floor(ROW[i] / 3) * 3 + Math.floor(COL[i] / 3); }
for (let i = 0; i < 81; i++) { const s = new Set(); for (let j = 0; j < 81; j++) if (j !== i && (ROW[j] === ROW[i] || COL[j] === COL[i] || BOX[j] === BOX[i])) s.add(j); PEERS[i] = Array.from(s); }
const UNITS = [];
for (let r = 0; r < 9; r++) UNITS.push(Array.from({ length: 9 }, (_, c) => r * 9 + c));
for (let c = 0; c < 9; c++) UNITS.push(Array.from({ length: 9 }, (_, r) => r * 9 + c));
for (let b = 0; b < 9; b++) { const u = []; for (let i = 0; i < 81; i++) if (BOX[i] === b) u.push(i); UNITS.push(u); }
const ALL = 0x3FE; // bits 1..9
function popcount(x) { let c = 0; while (x) { x &= x - 1; c++; } return c; }

/** Count solutions up to limit. Returns {count, solution} (solution = first found). */
function countSolutions(grid, limit) {
  limit = limit || 2;
  const g = grid.slice();
  const rows = new Array(9).fill(0), cols = new Array(9).fill(0), boxes = new Array(9).fill(0);
  for (let i = 0; i < 81; i++) {
    const v = g[i]; if (!v) continue;
    const bit = 1 << v;
    if ((rows[ROW[i]] | cols[COL[i]] | boxes[BOX[i]]) & bit) return { count: 0, solution: null };
    rows[ROW[i]] |= bit; cols[COL[i]] |= bit; boxes[BOX[i]] |= bit;
  }
  let count = 0, first = null;
  function rec() {
    let best = -1, bestMask = 0, bestN = 10;
    for (let i = 0; i < 81; i++) {
      if (g[i]) continue;
      const m = ALL & ~(rows[ROW[i]] | cols[COL[i]] | boxes[BOX[i]]);
      const n = popcount(m);
      if (n === 0) return;
      if (n < bestN) { bestN = n; best = i; bestMask = m; if (n === 1) break; }
    }
    if (best < 0) { count++; if (!first) first = g.slice(); return; }
    for (let v = 1; v <= 9; v++) {
      const bit = 1 << v;
      if (!(bestMask & bit)) continue;
      g[best] = v; rows[ROW[best]] |= bit; cols[COL[best]] |= bit; boxes[BOX[best]] |= bit;
      rec();
      g[best] = 0; rows[ROW[best]] &= ~bit; cols[COL[best]] &= ~bit; boxes[BOX[best]] &= ~bit;
      if (count >= limit) return;
    }
  }
  rec();
  return { count, solution: first };
}

/** Logic-only solver (naked + hidden singles). Returns true if it fully solves the grid. */
function solvableBySingles(grid) {
  const g = grid.slice();
  const cand = new Array(81);
  const recompute = () => { for (let i = 0; i < 81; i++) { if (g[i]) { cand[i] = 0; continue; } let m = ALL; for (const p of PEERS[i]) if (g[p]) m &= ~(1 << g[p]); cand[i] = m; } };
  recompute();
  let progress = true;
  while (progress) {
    progress = false;
    for (let i = 0; i < 81; i++) {
      if (g[i]) continue;
      if (cand[i] === 0) return false;
      if (popcount(cand[i]) === 1) { g[i] = Math.log2(cand[i]); progress = true; }
    }
    if (progress) { recompute(); continue; }
    for (const u of UNITS) {
      for (let v = 1; v <= 9; v++) {
        const bit = 1 << v; let where = -1, n = 0, placed = false;
        for (const i of u) { if (g[i] === v) { placed = true; break; } if (!g[i] && (cand[i] & bit)) { n++; where = i; } }
        if (!placed && n === 1) { g[where] = v; progress = true; }
      }
    }
    if (progress) recompute();
  }
  return g.every((v) => v > 0);
}

function fullGrid(rng) {
  const g = new Array(81).fill(0);
  const order = [];
  function fill(pos) {
    if (pos === 81) return true;
    const used = new Set(PEERS[pos].map((p) => g[p]));
    for (const v of rng.shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9])) {
      if (used.has(v)) continue;
      g[pos] = v;
      if (fill(pos + 1)) return true;
    }
    g[pos] = 0; return false;
  }
  fill(0);
  return g;
}

const LEVELS = {
  easy: { label: 'Easy', target: 40, singles: true },
  medium: { label: 'Medium', target: 32, singles: true },
  hard: { label: 'Hard', target: 27, singles: false },
  expert: { label: 'Expert', target: 22, singles: false, needsSearch: true }
};

/**
 * Generate a Sudoku. seed: string. difficulty: easy|medium|hard|expert.
 * Every result is verified to have exactly one solution.
 */
function generateSudoku(seed, difficulty) {
  const level = LEVELS[difficulty] || LEVELS.medium;
  let best = null;
  for (let attempt = 0; attempt < 6; attempt++) {
    const rng = new RNG(seed + '#' + attempt);
    const solution = fullGrid(rng);
    const puzzle = solution.slice();
    const pairs = [];
    for (let i = 0; i <= 40; i++) pairs.push(i);
    let clues = 81;
    for (const i of rng.shuffle(pairs)) {
      if (clues <= level.target) break;
      const j = 80 - i;
      const a = puzzle[i], b = puzzle[j];
      puzzle[i] = 0; puzzle[j] = 0;
      const removed = i === j ? 1 : 2;
      let ok = countSolutions(puzzle, 2).count === 1;
      if (ok && level.singles) ok = solvableBySingles(puzzle);
      if (ok) clues -= removed; else { puzzle[i] = a; puzzle[j] = b; }
    }
    if (level.needsSearch) {
      // expert: continue with single (non-symmetric) removals for a sparser grid
      for (const i of rng.shuffle(Array.from({ length: 81 }, (_, k) => k))) {
        if (clues <= level.target) break;
        if (!puzzle[i]) continue;
        const a = puzzle[i]; puzzle[i] = 0;
        if (countSolutions(puzzle, 2).count === 1) clues--; else puzzle[i] = a;
      }
    }
    const res = { puzzle, solution, clues, difficulty: difficulty in LEVELS ? difficulty : 'medium', label: level.label, seed };
    if (!level.needsSearch) return res;
    if (!solvableBySingles(puzzle)) return res;
    if (!best || clues < best.clues) best = res;
  }
  return best;
}

function verifySudoku(s) {
  const errors = [];
  if (s.puzzle.length !== 81 || s.solution.length !== 81) errors.push('bad size');
  for (let i = 0; i < 81; i++) if (s.puzzle[i] && s.puzzle[i] !== s.solution[i]) errors.push('given contradicts solution at ' + i);
  for (const u of UNITS) { const set = new Set(u.map((i) => s.solution[i])); if (set.size !== 9 || set.has(0)) errors.push('solution unit invalid'); }
  const r = countSolutions(s.puzzle, 2);
  if (r.count !== 1) errors.push('solution count ' + r.count);
  else if (r.solution.join('') !== s.solution.join('')) errors.push('solver solution differs');
  return { ok: errors.length === 0, errors };
}
module.exports = { generateSudoku, verifySudoku, countSolutions, solvableBySingles, LEVELS };

};
__defs["puzzles/wordsearch.js"] = function(module, exports, require){
'use strict';
const { RNG } = require('../core/rng.js');
const { BLOCKED } = require('./content.js');
const DIRS = { E: [0, 1], S: [1, 0], SE: [1, 1], NE: [-1, 1], W: [0, -1], N: [-1, 0], NW: [-1, -1], SW: [1, -1] };
const DIRECTION_SETS = {
  easy: ['E', 'S'],
  medium: ['E', 'S', 'SE', 'NE'],
  hard: ['E', 'S', 'SE', 'NE', 'W', 'N', 'NW', 'SW']
};
const LETTERS = 'ABCDEFGHIJKLMNOPRSTUWY'; // filler letters (rare letters dropped so fake words are less likely)

function generateWordSearch(seed, words, size, directions) {
  const rng = new RNG(seed);
  const dirs = (directions && directions.length ? directions : DIRECTION_SETS.medium).filter((d) => DIRS[d]);
  const grid = Array.from({ length: size }, () => new Array(size).fill(''));
  const list = words.slice().sort((a, b) => b.length - a.length || (a < b ? -1 : 1));
  const placements = [], unplaced = [];
  const fits = (w, r, c, d) => {
    const [dr, dc] = DIRS[d];
    const er = r + dr * (w.length - 1), ec = c + dc * (w.length - 1);
    if (er < 0 || er >= size || ec < 0 || ec >= size) return false;
    for (let i = 0; i < w.length; i++) { const ch = grid[r + dr * i][c + dc * i]; if (ch && ch !== w[i]) return false; }
    return true;
  };
  const place = (w, r, c, d) => { const [dr, dc] = DIRS[d]; for (let i = 0; i < w.length; i++) grid[r + dr * i][c + dc * i] = w[i]; placements.push({ word: w, r, c, dir: d }); };
  for (const w of list) {
    if (w.length > size) { unplaced.push({ word: w, reason: 'longer than the ' + size + '×' + size + ' grid' }); continue; }
    let done = false;
    for (let t = 0; t < 250 && !done; t++) {
      const d = rng.pick(dirs), r = rng.int(size), c = rng.int(size);
      if (fits(w, r, c, d)) { place(w, r, c, d); done = true; }
    }
    if (!done) {
      const all = [];
      for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) for (const d of dirs) all.push([r, c, d]);
      for (const [r, c, d] of rng.shuffle(all)) if (fits(w, r, c, d)) { place(w, r, c, d); done = true; break; }
    }
    if (!done) unplaced.push({ word: w, reason: 'no free space left — use a bigger grid or fewer words' });
  }
  const filler = [];
  for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) if (!grid[r][c]) { grid[r][c] = LETTERS[rng.int(LETTERS.length)]; filler.push(r * size + c); }
  // re-roll filler letters that accidentally spell a blocked word
  const fillerSet = new Set(filler);
  for (let pass = 0; pass < 40; pass++) {
    const hit = findBlocked(grid, fillerSet);
    if (!hit) break;
    const cell = hit[rng.int(hit.length)];
    grid[Math.floor(cell / size)][cell % size] = LETTERS[rng.int(LETTERS.length)];
  }
  const placedOrder = words.filter((w) => placements.some((p) => p.word === w));
  return { size, grid: grid.map((row) => row.join('')), placements, unplaced, words: placedOrder, directions: dirs, seed };
}
function findBlocked(grid, fillerSet) {
  const size = grid.length;
  for (const d of Object.keys(DIRS)) {
    const [dr, dc] = DIRS[d];
    for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) {
      for (const b of BLOCKED) {
        const er = r + dr * (b.length - 1), ec = c + dc * (b.length - 1);
        if (er < 0 || er >= size || ec < 0 || ec >= size) continue;
        let ok = true; const cells = [];
        for (let i = 0; i < b.length; i++) { const rr = r + dr * i, cc = c + dc * i; if (grid[rr][cc] !== b[i]) { ok = false; break; } cells.push(rr * size + cc); }
        if (ok) { const f = cells.filter((x) => fillerSet.has(x)); if (f.length) return f; }
      }
    }
  }
  return null;
}
function verifyWordSearch(ws, inputWords) {
  const errors = [];
  if (ws.grid.length !== ws.size) errors.push('grid height');
  for (const row of ws.grid) if (row.length !== ws.size || /[^A-Z]/.test(row)) errors.push('grid row invalid');
  for (const p of ws.placements) {
    const [dr, dc] = DIRS[p.dir];
    let s = '';
    for (let i = 0; i < p.word.length; i++) { const r = p.r + dr * i, c = p.c + dc * i; s += (ws.grid[r] || '')[c] || '?'; }
    if (s !== p.word) errors.push('word not at answer-key position: ' + p.word);
    if (ws.directions.indexOf(p.dir) < 0) errors.push('direction not allowed: ' + p.dir);
  }
  if (inputWords) {
    const placed = new Set(ws.placements.map((p) => p.word)), un = new Set(ws.unplaced.map((u) => u.word));
    for (const w of inputWords) if (!placed.has(w) && !un.has(w)) errors.push('word lost: ' + w);
  }
  return { ok: errors.length === 0, errors };
}
module.exports = { generateWordSearch, verifyWordSearch, DIRS, DIRECTION_SETS };

};
__defs["puzzles/maze.js"] = function(module, exports, require){
'use strict';
const { RNG } = require('../core/rng.js');
// Perfect mazes (exactly one path between any two cells): recursive backtracker or Kruskal.
const N = 1, E = 2, S = 4, W = 8;
const DX = { [N]: 0, [E]: 1, [S]: 0, [W]: -1 }, DY = { [N]: -1, [E]: 0, [S]: 1, [W]: 0 }, OPP = { [N]: S, [E]: W, [S]: N, [W]: E };
function generateMaze(seed, rows, cols, algorithm) {
  const rng = new RNG(seed);
  const cells = new Uint8Array(rows * cols);
  const idx = (r, c) => r * cols + c;
  if (algorithm === 'kruskal') {
    const parent = Array.from({ length: rows * cols }, (_, i) => i);
    const find = (x) => { while (parent[x] !== x) { parent[x] = parent[parent[x]]; x = parent[x]; } return x; };
    const edges = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { if (c + 1 < cols) edges.push([r, c, E]); if (r + 1 < rows) edges.push([r, c, S]); }
    for (const [r, c, d] of rng.shuffle(edges)) {
      const a = idx(r, c), b = idx(r + DY[d], c + DX[d]);
      const ra = find(a), rb = find(b);
      if (ra === rb) continue;
      parent[ra] = rb; cells[a] |= d; cells[b] |= OPP[d];
    }
  } else {
    const visited = new Uint8Array(rows * cols);
    const stack = [[rng.int(rows), rng.int(cols)]];
    visited[idx(stack[0][0], stack[0][1])] = 1;
    while (stack.length) {
      const [r, c] = stack[stack.length - 1];
      const opts = [N, E, S, W].filter((d) => { const nr = r + DY[d], nc = c + DX[d]; return nr >= 0 && nr < rows && nc >= 0 && nc < cols && !visited[idx(nr, nc)]; });
      if (!opts.length) { stack.pop(); continue; }
      const d = rng.pick(opts);
      const nr = r + DY[d], nc = c + DX[d];
      cells[idx(r, c)] |= d; cells[idx(nr, nc)] |= OPP[d];
      visited[idx(nr, nc)] = 1; stack.push([nr, nc]);
    }
  }
  const entry = { r: 0, c: rng.int(Math.max(1, Math.floor(cols / 3))) };
  const exit = { r: rows - 1, c: cols - 1 - rng.int(Math.max(1, Math.floor(cols / 3))) };
  const maze = { rows, cols, cells: Array.from(cells), entry, exit, algorithm: algorithm === 'kruskal' ? 'kruskal' : 'backtracker', seed };
  maze.solution = solveMaze(maze);
  return maze;
}
function solveMaze(m) {
  const { rows, cols, cells } = m;
  const start = m.entry.r * cols + m.entry.c, goal = m.exit.r * cols + m.exit.c;
  const prev = new Int32Array(rows * cols).fill(-1); prev[start] = start;
  const q = [start];
  for (let h = 0; h < q.length; h++) {
    const cur = q[h]; if (cur === goal) break;
    const r = Math.floor(cur / cols), c = cur % cols;
    for (const d of [N, E, S, W]) {
      if (!(cells[cur] & d)) continue;
      const nr = r + DY[d], nc = c + DX[d];
      if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;
      const ni = nr * cols + nc; if (prev[ni] !== -1) continue;
      prev[ni] = cur; q.push(ni);
    }
  }
  if (prev[goal] === -1) return null;
  const path = []; let cur = goal;
  while (cur !== start) { path.push([Math.floor(cur / cols), cur % cols]); cur = prev[cur]; }
  path.push([m.entry.r, m.entry.c]);
  return path.reverse();
}
function verifyMaze(m) {
  const errors = [];
  const { rows, cols, cells } = m;
  let open = 0;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const v = cells[r * cols + c];
    if (v & E) { if (c + 1 >= cols || !(cells[r * cols + c + 1] & W)) errors.push('asymmetric E'); open++; }
    if (v & S) { if (r + 1 >= rows || !(cells[(r + 1) * cols + c] & N)) errors.push('asymmetric S'); open++; }
    if ((v & N) && r === 0) errors.push('opening on outer wall');
    if ((v & W) && c === 0) errors.push('opening on outer wall');
  }
  if (open !== rows * cols - 1) errors.push('passages ' + open + ' != cells-1');
  // connectivity
  const seen = new Uint8Array(rows * cols); const q = [0]; seen[0] = 1;
  for (let h = 0; h < q.length; h++) {
    const cur = q[h], r = Math.floor(cur / cols), c = cur % cols;
    for (const d of [N, E, S, W]) { if (!(cells[cur] & d)) continue; const ni = (r + DY[d]) * cols + (c + DX[d]); if (!seen[ni]) { seen[ni] = 1; q.push(ni); } }
  }
  if (q.length !== rows * cols) errors.push('not fully connected');
  const sol = m.solution;
  if (!sol || !sol.length) errors.push('no solution');
  else {
    if (sol[0][0] !== m.entry.r || sol[0][1] !== m.entry.c) errors.push('solution does not start at entry');
    const last = sol[sol.length - 1]; if (last[0] !== m.exit.r || last[1] !== m.exit.c) errors.push('solution does not end at exit');
    for (let i = 1; i < sol.length; i++) {
      const [r0, c0] = sol[i - 1], [r1, c1] = sol[i];
      const d = r1 < r0 ? N : r1 > r0 ? S : c1 > c0 ? E : W;
      if (Math.abs(r1 - r0) + Math.abs(c1 - c0) !== 1 || !(cells[r0 * cols + c0] & d)) { errors.push('solution crosses a wall'); break; }
    }
    if (new Set(sol.map((p) => p.join(','))).size !== sol.length) errors.push('solution revisits a cell');
  }
  return { ok: errors.length === 0, errors };
}
module.exports = { generateMaze, solveMaze, verifyMaze, N, E, S, W };

};
__defs["puzzles/cryptogram.js"] = function(module, exports, require){
'use strict';
const { RNG } = require('../core/rng.js');
const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
/** Substitution cipher where no letter maps to itself (a derangement). hints = number of letters revealed. */
function generateCryptogram(seed, plaintext, hints) {
  const rng = new RNG(seed);
  let perm;
  for (;;) { perm = rng.shuffle(A.split('')); if (perm.every((ch, i) => ch !== A[i])) break; }
  const key = {}; A.split('').forEach((ch, i) => { key[ch] = perm[i]; });
  const plain = String(plaintext).toUpperCase().replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[—–]/g, '-');
  const cipher = plain.replace(/[A-Z]/g, (ch) => key[ch]);
  const present = Array.from(new Set(plain.replace(/[^A-Z]/g, '').split(''))).sort();
  const n = Math.max(0, Math.min(hints || 0, Math.max(0, present.length - 3)));
  const hintLetters = rng.shuffle(present).slice(0, n).sort(); // plaintext letters revealed to the solver
  return { plaintext: plain, ciphertext: cipher, key, hints: hintLetters.map((p) => ({ plain: p, cipher: key[p] })), seed };
}
function decrypt(cipher, key) { const inv = {}; for (const k in key) inv[key[k]] = k; return cipher.replace(/[A-Z]/g, (ch) => inv[ch]); }
function verifyCryptogram(c) {
  const errors = [];
  const vals = Object.values(c.key);
  if (Object.keys(c.key).length !== 26 || new Set(vals).size !== 26) errors.push('key is not one-to-one');
  for (const k in c.key) if (c.key[k] === k) errors.push('letter maps to itself: ' + k);
  if (decrypt(c.ciphertext, c.key) !== c.plaintext) errors.push('decoding does not return the original text');
  for (const h of c.hints) if (c.key[h.plain] !== h.cipher) errors.push('hint inconsistent');
  if (c.ciphertext.replace(/[A-Z]/g, '') !== c.plaintext.replace(/[A-Z]/g, '')) errors.push('punctuation changed');
  return { ok: errors.length === 0, errors };
}
module.exports = { generateCryptogram, verifyCryptogram, decrypt };

};
__defs["puzzles/scramble.js"] = function(module, exports, require){
'use strict';
const { RNG } = require('../core/rng.js');
/** Words usable for scrambling: 3+ letters with at least two different letters. */
function scrambleable(w) { return w.length >= 3 && new Set(w.split('')).size >= 2; }
function scrambleWord(rng, w, avoid) {
  const need = Math.ceil(w.length / 2);
  let best = null, bestDiff = -1;
  for (let t = 0; t < 60; t++) {
    const s = rng.shuffle(w.split('')).join('');
    if (s === w || (avoid && avoid.has(s))) continue;
    let diff = 0; for (let i = 0; i < w.length; i++) if (s[i] !== w[i]) diff++;
    if (diff > bestDiff) { best = s; bestDiff = diff; }
    if (diff >= need) break;
  }
  if (!best) { // deterministic fallback: rotate until different
    for (let k = 1; k < w.length; k++) { const s = w.slice(k) + w.slice(0, k); if (s !== w) { best = s; break; } }
  }
  return best;
}
/** One Word Scramble puzzle (a list). hintMode: none | first | category. */
function generateScramble(seed, words, hintMode, category) {
  const rng = new RNG(seed);
  const list = words.filter(scrambleable);
  const avoid = new Set(list);
  const items = list.map((w) => ({ word: w, scrambled: scrambleWord(rng, w, avoid), hint: hintMode === 'first' ? 'Starts with ' + w[0] : '' }));
  return { items, category: hintMode === 'category' ? category || '' : '', hintMode: hintMode || 'none', seed };
}
function verifyScramble(s) {
  const errors = [];
  for (const it of s.items) {
    if (!it.scrambled || it.scrambled === it.word) errors.push('scramble equals original: ' + it.word);
    if (it.scrambled && it.scrambled.split('').sort().join('') !== it.word.split('').sort().join('')) errors.push('letters differ: ' + it.word);
  }
  return { ok: errors.length === 0, errors };
}
module.exports = { generateScramble, verifyScramble, scrambleable };

};
__defs["layout/draw.js"] = function(module, exports, require){
'use strict';
// Puzzle drawing on a PDFPage (top-left coordinates, points). Shared by PDF export and live preview.
const { wrapText } = require('../pdf-engine.js');
const { DIRS } = require('../puzzles/wordsearch.js');
const { N, E, S, W } = require('../puzzles/maze.js');
const INK = '#111111', SOFT = '#8a8a8a', MID = '#555555';

function centerDigit(page, font, ch, cx, cy, size, color) {
  const capH = font.capHeightAt(size);
  page.text(ch, cx, cy + capH / 2, { font, size, color, align: 'center' });
}

function drawSudoku(page, f, x, y, side, s, o) {
  o = o || {};
  const cell = side / 9;
  const thin = Math.max(0.45, side / 600), thick = Math.max(1.4, side / 190);
  for (let i = 0; i <= 9; i++) {
    if (i % 3 === 0) continue;
    page.line(x + i * cell, y, x + i * cell, y + side, { width: thin, color: '#444444' });
    page.line(x, y + i * cell, x + side, y + i * cell, { width: thin, color: '#444444' });
  }
  for (let i = 3; i < 9; i += 3) {
    page.line(x + i * cell, y, x + i * cell, y + side, { width: thick, color: INK, cap: 2 });
    page.line(x, y + i * cell, x + side, y + i * cell, { width: thick, color: INK, cap: 2 });
  }
  page.rect(x, y, side, side, { stroke: INK, width: thick });
  const size = cell * (o.digitScale || 0.58);
  for (let i = 0; i < 81; i++) {
    const r = Math.floor(i / 9), c = i % 9;
    const given = s.puzzle[i];
    const v = given || (o.solution ? s.solution[i] : 0);
    if (!v) continue;
    centerDigit(page, given ? f.bold : f.regular, String(v), x + (c + 0.5) * cell, y + (r + 0.5) * cell, size, given ? INK : MID);
  }
}

function drawWordSearchGrid(page, f, x, y, side, ws, o) {
  o = o || {};
  const n = ws.size, cell = side / n;
  page.rect(x - cell * 0.15, y - cell * 0.15, side + cell * 0.3, side + cell * 0.3, { stroke: INK, width: Math.max(0.8, side / 400), radius: cell * 0.35 });
  const onWord = new Set();
  if (o.solution) for (const p of ws.placements) { const [dr, dc] = DIRS[p.dir]; for (let i = 0; i < p.word.length; i++) onWord.add((p.r + dr * i) * n + (p.c + dc * i)); }
  const size = cell * 0.6;
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    const hl = o.solution && onWord.has(r * n + c);
    centerDigit(page, o.solution && hl ? f.bold : f.regular, ws.grid[r][c], x + (c + 0.5) * cell, y + (r + 0.5) * cell, size, o.solution ? (hl ? INK : '#b0b0b0') : INK);
  }
  if (o.solution) {
    for (const p of ws.placements) {
      const [dr, dc] = DIRS[p.dir];
      const x1 = x + (p.c + 0.5) * cell, y1 = y + (p.r + 0.5) * cell;
      const x2 = x + (p.c + dc * (p.word.length - 1) + 0.5) * cell, y2 = y + (p.r + dr * (p.word.length - 1) + 0.5) * cell;
      page.capsule(x1, y1, x2, y2, cell * 0.42, { stroke: '#222222', width: Math.max(0.6, cell * 0.06) });
    }
  }
}

/** Word list with tick boxes, in columns. Returns height used. measureOnly to just compute. */
function wordListLayout(f, words, w, size) {
  const sorted = words.slice().sort();
  const box = size * 0.7, gap = size * 0.9;
  const maxW = Math.max.apply(null, sorted.map((s) => f.regular.widthOf(s, size))) + box + size * 0.5;
  const cols = Math.max(1, Math.min(4, Math.floor((w + gap) / (maxW + gap))));
  const rows = Math.ceil(sorted.length / cols);
  const lineH = size * 1.55;
  return { sorted, cols, rows, lineH, box, colW: w / cols, height: rows * lineH };
}
function drawWordList(page, f, x, y, w, words, size) {
  const L = wordListLayout(f, words, w, size);
  L.sorted.forEach((wd, i) => {
    const col = Math.floor(i / L.rows), row = i % L.rows;
    const cx = x + col * L.colW + L.colW * 0.08, base = y + row * L.lineH + size;
    page.rect(cx, base - L.box * 0.95, L.box, L.box, { stroke: '#333333', width: 0.6, radius: 1 });
    page.text(wd, cx + L.box + size * 0.45, base, { font: f.regular, size, color: INK });
  });
  return L.height;
}

function drawMaze(page, f, x, y, w, h, m, o) {
  o = o || {};
  let cell = Math.min(w / m.cols, h / m.rows);
  const lw = Math.max(0.8, Math.min(2.2, cell * 0.11));
  cell = Math.min((w - lw * 2) / m.cols, (h - lw * 2) / m.rows);
  const mw = cell * m.cols, mh = cell * m.rows;
  const ox = x + (w - mw) / 2, oy = y + (h - mh) / 2;
  const segs = [];
  // horizontal walls
  for (let r = 0; r <= m.rows; r++) {
    let start = -1;
    for (let c = 0; c <= m.cols; c++) {
      let wall = false;
      if (c < m.cols) {
        if (r === 0) wall = !(m.entry.c === c);
        else if (r === m.rows) wall = !(m.exit.c === c);
        else wall = !(m.cells[(r - 1) * m.cols + c] & S);
      }
      if (wall && start < 0) start = c;
      if (!wall && start >= 0) { segs.push([ox + start * cell, oy + r * cell, ox + c * cell, oy + r * cell]); start = -1; }
    }
  }
  for (let c = 0; c <= m.cols; c++) {
    let start = -1;
    for (let r = 0; r <= m.rows; r++) {
      let wall = false;
      if (r < m.rows) wall = c === 0 || c === m.cols ? true : !(m.cells[r * m.cols + c - 1] & E);
      if (wall && start < 0) start = r;
      if (!wall && start >= 0) { segs.push([ox + c * cell, oy + start * cell, ox + c * cell, oy + r * cell]); start = -1; }
    }
  }
  if (o.solution && m.solution) {
    const pts = m.solution.map(([r, c]) => [ox + (c + 0.5) * cell, oy + (r + 0.5) * cell]);
    const pw = Math.max(1, cell * 0.38);
    pts.unshift([ox + (m.entry.c + 0.5) * cell, oy + pw / 2]);
    pts.push([ox + (m.exit.c + 0.5) * cell, oy + mh - pw / 2]);
    page.polyline(pts, { stroke: '#9a9a9a', width: Math.max(1, cell * 0.38), join: 1, cap: 1 });
  }
  for (const s of segs) page.line(s[0], s[1], s[2], s[3], { width: lw, color: INK, cap: 2 });
  // start / finish arrows
  const aw = Math.min(cell * 0.9, 14), ah = Math.min(cell * 0.9, 12);
  if (o.arrows !== false) {
    const sx = ox + (m.entry.c + 0.5) * cell;
    page.polyline([[sx - aw / 2, oy - ah - 2], [sx + aw / 2, oy - ah - 2], [sx, oy - 2]], { closed: true, fill: INK, stroke: null });
    const ex = ox + (m.exit.c + 0.5) * cell;
    page.polyline([[ex - aw / 2, oy + mh + 2], [ex + aw / 2, oy + mh + 2], [ex, oy + mh + ah + 2]], { closed: true, fill: INK, stroke: null });
  }
  return { ox, oy, mw, mh, cell };
}

// ---------- Cryptogram ----------
function cryptoMetrics(cw) { return { cw, punctW: cw * 0.55, spaceW: cw * 0.55, rowH: cw * 2.05, ansSize: cw * 0.66, ciphSize: cw * 0.5 }; }
function tokenWidth(tok, M) { let w = 0; for (const ch of tok) w += /[A-Z]/.test(ch) ? M.cw : M.punctW; return w; }
function cryptoRows(text, w, M) {
  const words = text.split(/\s+/).filter(Boolean);
  const rows = []; let row = [], rw = 0;
  for (const wd of words) {
    const tw = tokenWidth(wd, M);
    if (row.length && rw + M.spaceW + tw > w) { rows.push(row); row = []; rw = 0; }
    rw += (row.length ? M.spaceW : 0) + tw; row.push(wd);
  }
  if (row.length) rows.push(row);
  return rows;
}
function drawCryptogram(page, f, x, y, w, c, M, o) {
  o = o || {};
  const rowsP = cryptoRows(c.plaintext, w, M);
  const hintMap = {}; for (const h of c.hints) hintMap[h.plain] = true;
  let pi = 0; // walk through plaintext/ciphertext in parallel
  const P = c.plaintext.split(/\s+/).filter(Boolean), C = c.ciphertext.split(/\s+/).filter(Boolean);
  let wi = 0;
  rowsP.forEach((row, ri) => {
    const lineY = y + ri * M.rowH + M.cw * 1.0;
    const rowW = row.reduce((a, t, i) => a + tokenWidth(t, M) + (i ? M.spaceW : 0), 0);
    let cx = x + (w - rowW) / 2;
    row.forEach((tok, ti) => {
      if (ti) cx += M.spaceW;
      const pw = P[wi], cwd = C[wi]; wi++;
      for (let k = 0; k < pw.length; k++) {
        const ch = pw[k], cc = cwd[k];
        if (/[A-Z]/.test(ch)) {
          page.line(cx + M.cw * 0.1, lineY, cx + M.cw * 0.9, lineY, { width: 0.7, color: '#333333' });
          page.text(cc, cx + M.cw / 2, lineY + M.ciphSize * 1.15, { font: f.regular, size: M.ciphSize, color: MID, align: 'center' });
          if (o.solution || hintMap[ch]) page.text(ch, cx + M.cw / 2, lineY - 2.5, { font: f.bold, size: M.ansSize, color: o.solution && !hintMap[ch] ? MID : INK, align: 'center' });
          cx += M.cw;
        } else {
          page.text(ch, cx + M.punctW / 2, lineY - 2.5, { font: f.bold, size: M.ansSize, color: INK, align: 'center' });
          cx += M.punctW;
        }
      }
    });
    pi++;
  });
  return rowsP.length * M.rowH;
}

module.exports = { drawSudoku, drawWordSearchGrid, drawWordList, wordListLayout, drawMaze, cryptoMetrics, cryptoRows, drawCryptogram, tokenWidth, INK, SOFT, MID };

};
__defs["layout/book.js"] = function(module, exports, require){
'use strict';
// Book planner + renderer: turns settings into verified puzzles, paginates, applies KDP margins,
// and draws every page with the PDF engine. The same render feeds the live preview and the PDF.
const { deriveSeed, RNG } = require('../core/rng.js');
const { sha256Hex } = require('../core/sha256.js');
const { PDFDocument, wrapText } = require('../pdf-engine.js');
const KDP = require('./kdp-spec.js');
const D = require('./draw.js');
const SU = require('../puzzles/sudoku.js');
const WS = require('../puzzles/wordsearch.js');
const MZ = require('../puzzles/maze.js');
const CR = require('../puzzles/cryptogram.js');
const SC = require('../puzzles/scramble.js');
const { THEMES, QUOTES } = require('../puzzles/content.js');
const { parseWordInput, normalizeWords } = require('../puzzles/words.js');
const VERSION = '1.2.0';
const IN = 72;
const MAX_PAGES = 200;

const TYPES = {
  sudoku: { label: 'Sudoku', plural: 'Sudoku Puzzles', levels: ['easy', 'medium', 'hard', 'expert'], instructions: 'Fill every empty square so that each row, each column and each 3×3 box contains the digits 1 to 9 exactly once.' },
  wordsearch: { label: 'Word Search', plural: 'Word Searches', levels: ['easy', 'medium', 'hard'], instructions: 'Find every word from the list hidden in the grid. Words run in a straight line DIRS. Circle each word and tick its box.' },
  maze: { label: 'Maze', plural: 'Mazes', levels: ['easy', 'medium', 'hard', 'expert'], instructions: 'Start at the top arrow and find the only path to the bottom arrow without crossing a wall.' },
  cryptogram: { label: 'Cryptogram', plural: 'Cryptograms', levels: ['easy', 'medium', 'hard', 'expert'], instructions: 'Each letter stands for a different letter. Crack the code to reveal the sentence: write each answer letter on the line above its code letter.' },
  scramble: { label: 'Word Scramble', plural: 'Word Scrambles', levels: ['easy', 'medium', 'hard'], instructions: 'Unscramble the letters to make a real word. Write your answer on the line.' }
};
const LEVEL_LABEL = { easy: 'Easy', medium: 'Medium', hard: 'Hard', expert: 'Expert' };
const DIR_TEXT = { easy: 'across or down', medium: 'across, down or diagonally', hard: 'in any direction, including backwards' };
const WS_DEFAULTS = { easy: { size: 12, words: 10 }, medium: { size: 15, words: 15 }, hard: { size: 18, words: 20 } };
const MAZE_SIZES = { easy: 12, medium: 18, hard: 26, expert: 34 };
const CRYPTO_HINTS = { easy: 3, medium: 2, hard: 1, expert: 0 };

function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function normalizeConfig(c) {
  c = c || {};
  const cfg = {
    title: (c.title || 'My Puzzle Book').slice(0, 120), subtitle: (c.subtitle || '').slice(0, 160), author: (c.author || '').slice(0, 80),
    year: c.year || 2026, seed: String(c.seed || 'PUZZLECRATE').slice(0, 60), trim: KDP.TRIMS[c.trim] ? c.trim : '8.5x11',
    bleed: !!c.bleed, outerMargin: c.outerMargin == null ? KDP.DEFAULT_OUTSIDE : clamp(Number(c.outerMargin) || KDP.DEFAULT_OUTSIDE, 0.25, 1.0),
    layout: c.layout === 'worksheet' ? 'worksheet' : 'book',
    frontMatter: Object.assign({ title: true, copyright: true, toc: true }, c.frontMatter || {}),
    solutions: c.solutions !== false, pageNumbers: c.pageNumbers !== false, largePrint: !!c.largePrint,
    copyrightNote: c.copyrightNote == null ? '' : String(c.copyrightNote).slice(0, 600),
    showBookId: c.showBookId !== false,
    sections: (c.sections && c.sections.length ? c.sections : [{ type: 'sudoku', count: 24, difficulty: 'easy' }]).map((s) => {
      const t = TYPES[s.type] ? s.type : 'sudoku';
      const lv = TYPES[t].levels.indexOf(s.difficulty) >= 0 ? s.difficulty : (s.difficulty === 'expert' ? 'hard' : TYPES[t].levels[0]);
      return { type: t, count: clamp(Math.floor(Number(s.count) || 1), 1, 600), difficulty: lv, options: Object.assign({}, s.options || {}) };
    })
  };
  if (cfg.trim === 'letter') cfg.layout = cfg.layout; // printable trim: no gutter
  if (cfg.layout === 'worksheet') cfg.frontMatter = { title: false, copyright: false, toc: false };
  return cfg;
}

// ---------- puzzle creation with cache + verification ----------
const CACHE = new Map();
function cached(key, fn) { if (CACHE.has(key)) return CACHE.get(key); const v = fn(); if (CACHE.size > 4000) CACHE.delete(CACHE.keys().next().value); CACHE.set(key, v); return v; }
function canonical(type, d) {
  if (type === 'sudoku') return d.puzzle.join('');
  if (type === 'wordsearch') return d.grid.join('/');
  if (type === 'maze') return d.rows + 'x' + d.cols + ':' + d.cells.join(',') + ':' + d.entry.c + '-' + d.exit.c;
  if (type === 'cryptogram') return d.ciphertext;
  return d.items.map((i) => i.scrambled).join(',');
}
function verifyAny(type, d, words) {
  if (type === 'sudoku') return SU.verifySudoku(d);
  if (type === 'wordsearch') return WS.verifyWordSearch(d, words);
  if (type === 'maze') return MZ.verifyMaze(d);
  if (type === 'cryptogram') return CR.verifyCryptogram(d);
  return SC.verifyScramble(d);
}

function prepareSection(cfg, s, si, issues) {
  const o = s.options;
  const ctx = { pool: null, label: '' };
  if (s.type === 'wordsearch' || s.type === 'scramble') {
    if (o.customWords && String(o.customWords).trim()) {
      const n = normalizeWords(parseWordInput(o.customWords), { minLen: s.type === 'scramble' ? 3 : 2, maxLen: 20 });
      for (const r of n.rejected.slice(0, 8)) issues.push({ level: 'warn', code: 'word-rejected', msg: 'Skipped "' + r.word + '": ' + r.reason + '.' });
      if (n.rejected.length > 8) issues.push({ level: 'warn', code: 'word-rejected', msg: (n.rejected.length - 8) + ' more entries were skipped.' });
      let words = n.words;
      if (s.type === 'scramble') words = words.filter(SC.scrambleable);
      if (words.length < 3) { issues.push({ level: 'error', code: 'too-few-words', msg: 'Your word list needs at least 3 usable words. Using a built-in theme instead.' }); }
      else { ctx.pool = rngShuffle(words, deriveSeed(cfg.seed, 'pool', si)); ctx.custom = true; ctx.label = (o.customTitle || '').trim(); }
    }
    if (!ctx.pool) { ctx.theme = THEMES[o.theme] ? o.theme : 'all'; }
  }
  if (s.type === 'cryptogram') {
    let lines = [];
    if (o.customText && String(o.customText).trim()) {
      lines = String(o.customText).split(/\r?\n/).map((l) => l.trim()).filter((l) => /[A-Za-z]/.test(l)).map((l) => l.slice(0, 220));
      const bad = lines.filter((l) => /[^\x20-\x7E‘’“”—–]/.test(l));
      if (bad.length) issues.push({ level: 'warn', code: 'crypto-chars', msg: bad.length + ' sentence(s) contain characters other than plain English letters and punctuation; those characters are kept as-is.' });
    }
    ctx.custom = lines.length > 0;
    ctx.sentences = rngShuffle(lines.length ? lines : QUOTES, deriveSeed(cfg.seed, 'quotes', si));
    if (s.count > ctx.sentences.length) issues.push({ level: 'warn', code: 'crypto-repeat', msg: 'Only ' + ctx.sentences.length + ' sentences are available, so some of the ' + s.count + ' cryptograms reuse a sentence (with a different code). Paste your own sentences for more variety.' });
  }
  return ctx;
}
function rngShuffle(arr, seed) { return new RNG(seed).shuffle(arr); }

function wordsFor(cfg, s, si, i, ctx, wanted) {
  if (ctx.pool) {
    const pool = ctx.pool;
    if (pool.length <= wanted) return { words: pool.slice(), title: ctx.label || TYPES[s.type].label };
    const start = (i * wanted) % pool.length;
    const out = [];
    for (let k = 0; out.length < wanted && k < pool.length; k++) out.push(pool[(start + k) % pool.length]);
    return { words: out, title: ctx.label || TYPES[s.type].label };
  }
  const keys = Object.keys(THEMES);
  const themeKey = ctx.theme === 'all' ? rngShuffle(keys, deriveSeed(cfg.seed, 'themes', si))[i % keys.length] : ctx.theme;
  const th = THEMES[themeKey];
  const rng = new RNG(deriveSeed(cfg.seed, s.type, si, i, 'words'));
  return { words: rng.shuffle(th.words).slice(0, wanted), title: th.label };
}

function makePuzzle(cfg, s, si, i, ctx, avoid, stats) {
  const o = s.options;
  for (let salt = 0; salt < 6; salt++) {
    const seed = deriveSeed(cfg.seed, s.type, si, i, s.difficulty) + (salt ? '~' + salt : '');
    let data, words, title = TYPES[s.type].label, extra = {};
    if (s.type === 'sudoku') {
      data = cached('su|' + seed, () => SU.generateSudoku(seed, s.difficulty));
    } else if (s.type === 'wordsearch') {
      const def = WS_DEFAULTS[s.difficulty];
      const wanted = clamp(Number(o.wordsPerPuzzle) || (cfg.largePrint ? Math.min(def.words, 12) : def.words), 4, 30);
      const wf = wordsFor(cfg, s, si, i, ctx, wanted);
      words = wf.words; title = wf.title;
      const longest = Math.max.apply(null, words.map((w) => w.length));
      let size = Number(o.gridSize) || 0;
      const autoSize = !size;
      if (autoSize) size = clamp(Math.max(cfg.largePrint ? def.size - 1 : def.size, longest), 8, 20);
      size = clamp(size, 6, 24);
      const dirs = WS.DIRECTION_SETS[s.difficulty];
      data = cached('ws|' + seed + '|' + size + '|' + words.join(','), () => WS.generateWordSearch(seed, words, size, dirs));
      if (data.unplaced.length && autoSize && size < 20) {
        const bigger = clamp(size + 2, 8, 22);
        data = cached('ws|' + seed + '|' + bigger + '|' + words.join(','), () => WS.generateWordSearch(seed, words, bigger, dirs));
      }
    } else if (s.type === 'maze') {
      const cols = clamp(Number(o.mazeSize) || MAZE_SIZES[s.difficulty] - (cfg.largePrint ? 2 : 0), 5, 60);
      const ratio = (o._ratio || 1.25);
      const rows = clamp(Math.round(cols * ratio), 5, 80);
      data = cached('mz|' + seed + '|' + rows + 'x' + cols + '|' + (o.algorithm || ''), () => MZ.generateMaze(seed, rows, cols, o.algorithm));
    } else if (s.type === 'cryptogram') {
      const sentence = ctx.sentences[i % ctx.sentences.length];
      const hints = o.hints == null || o.hints === '' ? CRYPTO_HINTS[s.difficulty] : clamp(Number(o.hints), 0, 6);
      data = cached('cr|' + seed + '|' + hints + '|' + sentence, () => CR.generateCryptogram(seed, sentence, hints));
    } else {
      const wanted = clamp(Number(o.wordsPerPuzzle) || (cfg.largePrint ? 10 : 14), 4, 25);
      const wf = wordsFor(cfg, s, si, i, ctx, wanted);
      const hintMode = o.hintMode || (s.difficulty === 'easy' ? 'first' : 'none');
      let ws2 = wf.words;
      if (s.difficulty === 'hard') ws2 = ws2.slice().sort((a, b) => b.length - a.length);
      data = cached('sc|' + seed + '|' + hintMode + '|' + ws2.join(','), () => SC.generateScramble(seed, ws2, hintMode, wf.title));
      title = wf.title;
      words = ws2;
    }
    const hash = sha256Hex(s.type + ':' + canonical(s.type, data)).slice(0, 16);
    const v = verifyAny(s.type, data, words);
    if (avoid && avoid.has(hash)) { stats.duplicatesAvoided++; continue; }
    if (!v.ok) { stats.failedAttempts++; continue; }
    if (s.type === 'wordsearch' && data.unplaced.length) extra.unplaced = data.unplaced;
    return Object.assign({ type: s.type, index: i, number: i + 1, seed, data, hash, title, verified: true, verifyErrors: [] }, extra);
  }
  return { type: s.type, index: i, number: i + 1, seed: '', data: null, hash: '', title: 'Error', verified: false, verifyErrors: ['could not create a valid puzzle'] };
}

// ---------- typography scale ----------
function typo(cfg, w) {
  const k = clamp(w / (7 * IN), 0.66, 1.05) * (cfg.largePrint ? 1.15 : 1);
  return { k, title: 21 * k, sub: 11.5 * k, instr: 10.5 * k * (cfg.largePrint ? 1.1 : 1), body: 11.5 * k, small: 9 * k, pageNo: cfg.largePrint ? 11 : 9.5, footer: 0.32 * IN };
}
function conservativeArea(cfg) {
  const t = KDP.TRIMS[cfg.trim];
  const printable = cfg.layout === 'worksheet' || t.printable;
  const out = Math.max(cfg.outerMargin, KDP.minOutside(cfg.bleed && !printable));
  const inside = printable ? out : 0.875 + KDP.SAFETY_EXTRA_INSIDE;
  return { w: (t.w - out - inside) * IN, h: (t.h - 2 * out) * IN };
}

/** Widest content area any page can have (smallest KDP gutter). */
function widestArea(cfg) {
  const t = KDP.TRIMS[cfg.trim];
  const printable = cfg.layout === 'worksheet' || t.printable;
  const out = Math.max(cfg.outerMargin, KDP.minOutside(cfg.bleed && !printable));
  const inside = printable ? out : KDP.GUTTER_TABLE[0][1] + KDP.SAFETY_EXTRA_INSIDE;
  return { w: (t.w - out - inside) * IN, h: (t.h - 2 * out) * IN };
}

// ---------- header ----------
function headerLayout(cfg, f, w, title, subtitle, instructions) {
  const T = typo(cfg, w);
  let h = 0;
  const parts = [];
  if (cfg.layout === 'worksheet') { parts.push({ kind: 'name', y: h + T.body }); h += T.body * 2.4; }
  h += T.title * 0.95; parts.push({ kind: 'title', y: h, text: title }); h += T.title * 0.25;
  if (subtitle) { h += T.sub * 1.35; parts.push({ kind: 'sub', y: h, text: subtitle }); }
  if (instructions) {
    const lines = wrapText(f.regular, instructions, T.instr, w * 0.94);
    h += T.instr * 0.6;
    for (const ln of lines) { h += T.instr * 1.32; parts.push({ kind: 'instr', y: h, text: ln }); }
  }
  h += T.title * 0.6;
  return { height: h, parts, T };
}
function drawHeader(page, cfg, f, area, title, subtitle, instructions) {
  const L = headerLayout(cfg, f, area.w, title, subtitle, instructions);
  const cx = area.x + area.w / 2, T = L.T;
  for (const p of L.parts) {
    const y = area.y + p.y;
    if (p.kind === 'name') {
      page.text('Name:', area.x, y, { font: f.bold, size: T.body });
      const nx = area.x + f.bold.widthOf('Name: ', T.body);
      page.line(nx, y + 2, area.x + area.w * 0.58, y + 2, { width: 0.7 });
      const dx = area.x + area.w * 0.64;
      page.text('Date:', dx, y, { font: f.bold, size: T.body });
      page.line(dx + f.bold.widthOf('Date: ', T.body), y + 2, area.x + area.w, y + 2, { width: 0.7 });
    } else if (p.kind === 'title') page.text(p.text, cx, y, { font: f.bold, size: T.title, align: 'center' });
    else if (p.kind === 'sub') page.text(p.text, cx, y, { font: f.regular, size: T.sub, color: D.MID, align: 'center' });
    else page.text(p.text, cx, y, { font: f.regular, size: T.instr, color: '#333333', align: 'center' });
  }
  return area.y + L.height;
}

// ---------- planning ----------
function* planSteps(input, f, opts) {
  opts = opts || {};
  const cfg = normalizeConfig(input);
  const issues = [];
  const stats = { duplicatesAvoided: 0, failedAttempts: 0 };
  const avoid = opts.avoidHashes || null;
  const total = cfg.sections.reduce((a, s) => a + s.count, 0);
  let done = 0;
  const area = conservativeArea(cfg);
  const sections = [];
  for (let si = 0; si < cfg.sections.length; si++) {
    const s = cfg.sections[si];
    if (s.type === 'maze') {
      const hl = headerLayout(cfg, f, area.w, 'Maze 1', 'Medium', TYPES.maze.instructions);
      const T = typo(cfg, area.w);
      s.options._ratio = clamp((area.h - hl.height - T.footer - 30) / area.w, 0.6, 1.6);
    }
    const ctx = prepareSection(cfg, s, si, issues);
    const items = [];
    for (let i = 0; i < s.count; i++) {
      const p = makePuzzle(cfg, s, si, i, ctx, avoid, stats);
      items.push(p);
      if (avoid && p.hash) avoid.add(p.hash);
      done++;
      if (done % 8 === 0) yield { done, total };
    }
    const bad = items.filter((p) => !p.verified).length;
    if (bad) issues.push({ level: 'error', code: 'verify', msg: bad + ' ' + TYPES[s.type].label + ' puzzle(s) failed verification.' });
    const unplaced = [];
    for (const p of items) if (p.unplaced) for (const u of p.unplaced) unplaced.push(u);
    if (unplaced.length) {
      const uniq = Array.from(new Set(unplaced.map((u) => u.word)));
      issues.push({ level: 'error', code: 'word-fit', msg: uniq.length + ' word(s) did not fit and were left out of their puzzle: ' + uniq.slice(0, 6).join(', ') + (uniq.length > 6 ? '…' : '') + '. Use a bigger grid or shorter/fewer words.' });
    }
    sections.push({ type: s.type, difficulty: s.difficulty, options: s.options, items, ctx: { custom: !!ctx.custom } });
  }
  // ----- pagination -----
  const T = typo(cfg, area.w);
  const pages = [];
  if (cfg.frontMatter.title) pages.push({ kind: 'title' });
  if (cfg.frontMatter.copyright) pages.push({ kind: 'copyright' });
  if (cfg.frontMatter.toc) pages.push({ kind: 'toc' });
  const sectionLabel = (sec) => TYPES[sec.type].plural + ' — ' + LEVEL_LABEL[sec.difficulty];
  sections.forEach((sec, si) => {
    sec.label = sectionLabel(sec);
    sec.firstPage = pages.length;
    if (sec.type === 'cryptogram') {
      const M = D.cryptoMetrics(cryptoCell(cfg, area.w));
      const head = headerLayout(cfg, f, area.w, 'Cryptograms', LEVEL_LABEL[sec.difficulty], TYPES.cryptogram.instructions).height;
      const avail = area.h - head - T.footer;
      let cur = [], used = 0;
      const maxPer = cfg.layout === 'worksheet' ? 2 : 3;
      for (const p of sec.items) {
        if (!p.data) continue;
        const hgt = T.body * 1.8 + D.cryptoRows(p.data.plaintext, area.w, M).length * M.rowH + T.body;
        if (cur.length && (used + hgt > avail || cur.length >= maxPer)) { pages.push({ kind: 'puzzle', si, items: cur }); cur = []; used = 0; }
        cur.push(p.index); used += hgt;
      }
      if (cur.length) pages.push({ kind: 'puzzle', si, items: cur });
    } else {
      for (const p of sec.items) pages.push({ kind: 'puzzle', si, items: [p.index] });
    }
  });
  if (cfg.solutions) {
    sections.forEach((sec, si) => {
      sec.solFirstPage = pages.length;
      const solTitle = cfg.layout === 'worksheet' ? 'Answer Key' : 'Solutions';
      const head = headerLayout(cfg, f, area.w, solTitle, sec.label, '').height;
      const avail = area.h - head - T.footer;
      const ok = sec.items.filter((p) => p.data);
      if (sec.type === 'sudoku' || sec.type === 'wordsearch' || sec.type === 'maze') {
        const per = sec.type === 'sudoku' ? 6 : (area.w >= 5.5 * IN ? 4 : 2);
        for (let i = 0; i < ok.length; i += per) pages.push({ kind: 'solution', si, items: ok.slice(i, i + per).map((p) => p.index), per });
      } else {
        // Text answer pages are drawn with the type size of the real page width, which can be wider than the
        // conservative planning width; plan with the widest possible width so a page never overflows.
        const wFont = widestArea(cfg).w;
        const availW = area.h - headerLayout(cfg, f, wFont, solTitle, sec.label, '').height - T.footer;
        let cur = [], used = 0;
        for (const p of ok) {
          const hgt = solutionBlockHeight(cfg, f, sec.type, p, area.w, wFont);
          if (cur.length && used + hgt > Math.min(avail, availW)) { pages.push({ kind: 'solution', si, items: cur }); cur = []; used = 0; }
          cur.push(p.index); used += hgt;
        }
        if (cur.length) pages.push({ kind: 'solution', si, items: cur });
      }
    });
  }
  const totalPages = pages.length;
  const trim = KDP.TRIMS[cfg.trim];
  const printable = cfg.layout === 'worksheet' || trim.printable;
  const gutter = printable ? null : KDP.kdpMinGutter(totalPages);
  if (!printable) {
    if (totalPages < KDP.MIN_PAGES) issues.push({ level: 'error', code: 'min-pages', msg: 'KDP paperbacks need at least ' + KDP.MIN_PAGES + ' pages — this book has ' + totalPages + '. Add more puzzles or turn on solutions.' });
    if (totalPages > trim.maxPages) issues.push({ level: 'error', code: 'max-pages', msg: 'KDP allows at most ' + trim.maxPages + ' pages for this trim size.' });
    if (totalPages % 2) issues.push({ level: 'info', code: 'odd', msg: 'KDP adds one blank page at the end because the page count is odd. That is normal.' });
  }
  if (totalPages > MAX_PAGES) issues.push({ level: 'error', code: 'edition-pages', msg: 'PuzzleCrate exports up to ' + MAX_PAGES + ' pages per book (this one has ' + totalPages + '). Lower the puzzle count or split it into volumes.' });
  const allItems = [];
  sections.forEach((s) => s.items.forEach((p) => allItems.push(p)));
  const fingerprint = sha256Hex(JSON.stringify({ trim: cfg.trim, items: allItems.map((p) => p.hash) }));
  const plan = { version: VERSION, cfg, sections, pages, totalPages, gutter, printable, issues, stats, fingerprint, hashes: allItems.map((p) => p.hash) };
  plan.report = buildReport(plan);
  return plan;
}
function cryptoCell(cfg, w) { return clamp(w / 19, 17, 30) * (cfg.largePrint ? 1.18 : 1); }
function solutionBlockHeight(cfg, f, type, p, w, wFont) {
  const T = typo(cfg, Math.max(w, wFont || 0));
  if (type === 'cryptogram') return T.body * 1.6 + wrapText(f.regular, p.data.plaintext, T.body, w).length * T.body * 1.35 + T.body * 0.8;
  const cols = w >= 5.5 * IN ? 3 : 2;
  return T.body * 1.6 + Math.ceil(p.data.items.length / cols) * T.body * 1.4 + T.body * 0.8;
}
function buildReport(plan) {
  const byType = {};
  plan.sections.forEach((s) => {
    const r = byType[s.type] || (byType[s.type] = { generated: 0, verified: 0 });
    r.generated += s.items.length; r.verified += s.items.filter((p) => p.verified).length;
  });
  return {
    tool: 'PuzzleCrate', version: VERSION, title: plan.cfg.title, seed: plan.cfg.seed, trim: plan.cfg.trim, bleed: plan.cfg.bleed, layout: plan.cfg.layout,
    pages: plan.totalPages, insideMarginInches: plan.gutter == null ? null : plan.gutter + KDP.SAFETY_EXTRA_INSIDE, kdpMinimumGutterInches: plan.gutter,
    outsideMarginInches: Math.max(plan.cfg.outerMargin, KDP.minOutside(plan.cfg.bleed)), puzzles: byType,
    checks: { sudoku: 'exactly one solution (solver)', wordsearch: 'every listed word at its answer-key position', maze: 'perfect maze, connected, path entry to exit', cryptogram: 'one-to-one key, decodes to original', scramble: 'differs from original, same letters' },
    duplicatesAvoided: plan.stats.duplicatesAvoided, fingerprint: plan.fingerprint, puzzleHashes: plan.hashes,
    issues: plan.issues.map((i) => i.level + ': ' + i.msg)
  };
}
function planBook(input, fonts, opts) { const it = planSteps(input, fonts, opts); let r; while (!(r = it.next()).done); return r.value; }
async function planBookAsync(input, fonts, opts, onProgress) {
  const it = planSteps(input, fonts, opts); let r;
  while (!(r = it.next()).done) { if (onProgress) onProgress(r.value); await new Promise((res) => setTimeout(res, 0)); }
  return r.value;
}

// ---------- rendering ----------
/** Render a planned book into a PDFDocument. fontBytes: {regular, bold} Uint8Array. onlyPages: optional array of page indexes (for sample exports). */
function renderBook(plan, fontBytes, opts) {
  opts = opts || {};
  const cfg = plan.cfg;
  const doc = new PDFDocument({ title: cfg.title, author: cfg.author, subject: 'Puzzle book', creator: 'PuzzleCrate ' + VERSION, keywords: 'seed ' + cfg.seed, pageMode: cfg.frontMatter.toc && !opts.onlyPages ? 'UseOutlines' : null });
  const f = { regular: doc.addFont('regular', fontBytes.regular), bold: doc.addFont('bold', fontBytes.bold) };
  const list = opts.onlyPages || plan.pages.map((_, i) => i);
  const issues = [], overflow = [];
  const pageObjs = {};
  list.forEach((pi, k) => {
    const desc = plan.pages[pi];
    const pageNumber = opts.onlyPages ? k + 1 : pi + 1;
    const g = KDP.pageGeometry({ trim: cfg.trim, bleed: cfg.bleed, layout: cfg.layout, pageNumber, totalPages: opts.onlyPages ? Math.max(list.length, KDP.MIN_PAGES) : plan.totalPages, outerMargin: cfg.outerMargin });
    const page = doc.addPage(g.mediaW, g.mediaH, { trimBox: g.trimBox, bleedBox: g.bleedBox, meta: { geom: g, kind: desc.kind, planIndex: pi } });
    pageObjs[pi] = page;
    renderPage(page, plan, desc, g, f, pageNumber, opts);
    const b = page.bounds();
    const c = g.content, tol = 0.6;
    if (b && (b.x < c.x - tol || b.y < c.y - tol || b.x + b.w > c.x + c.w + tol || b.y + b.h > c.y + c.h + tol)) overflow.push(pageNumber);
  });
  if (opts.watermark) for (const pi of list) addTrialWatermark(pageObjs[pi], f);
  if (overflow.length) issues.push({ level: 'error', code: 'overflow', pages: overflow, msg: 'Content reaches outside the safe margins on ' + (overflow.length === 1 ? 'page ' : overflow.length + ' pages: ') + overflow.slice(0, 10).join(', ') + (overflow.length > 10 ? '…' : '') + '. Try a larger trim size, fewer words or turn off Large print.' });
  if (!opts.onlyPages) {
    // links (TOC) + bookmarks
    for (const pg of doc.pages) for (const l of pg._pendingLinks || []) pg.link(l.x, l.y, l.w, l.h, l.target);
    if (cfg.frontMatter.title) doc.addOutline('Title page', 0);
    const tocIdx = plan.pages.findIndex((p) => p.kind === 'toc');
    if (tocIdx >= 0) doc.addOutline('Contents', tocIdx);
    plan.sections.forEach((s) => { if (s.firstPage != null && s.firstPage < plan.totalPages) doc.addOutline(s.label, s.firstPage); });
    if (cfg.solutions) {
      const first = plan.sections.find((s) => s.solFirstPage != null);
      if (first) {
        const root = doc.addOutline(cfg.layout === 'worksheet' ? 'Answer Key' : 'Solutions', first.solFirstPage);
        plan.sections.forEach((s) => { if (s.solFirstPage != null && s.solFirstPage < plan.totalPages) doc.addOutline(s.label, s.solFirstPage, { parent: root }); });
      }
    }
  }
  return { doc, issues, fonts: f };
}

/** Free-trial watermark: a large light diagonal mark drawn UNDER the page content (so every puzzle stays readable)
 *  plus a small notice line in the bottom margin. Applied to every page of a free export. */
const TRIAL_MARK = 'FREE TRIAL PROOF';
const TRIAL_NOTE = 'PuzzleCrate free trial - not licensed for sale. Buy Standard or Studio to export without this watermark.';
function addTrialWatermark(page, f) {
  const W = page.width, H = page.height;
  const before = page.ops.length;
  const ang = (Math.atan2(H, W) * 180) / Math.PI, a = (ang * Math.PI) / 180;
  const diag = Math.hypot(W, H);
  const size = Math.min(110, (60 * diag * 0.72) / f.bold.widthOf(TRIAL_MARK, 60));
  const w = f.bold.widthOf(TRIAL_MARK, size), cap = f.bold.capHeightAt(size);
  // baseline start so the text is centred on the page; page coords are y-down, rotation is counter-clockwise on paper
  const cx = W / 2 + (cap / 2) * Math.sin(a), cy = H / 2 + (cap / 2) * Math.cos(a);
  page.text(TRIAL_MARK, cx - (w / 2) * Math.cos(a), cy + (w / 2) * Math.sin(a), { font: f.bold, size, color: '#cfd5dd', angle: ang, guide: true });
  const sub = 'Made with PuzzleCrate Free', ss = size * 0.26, sw = f.regular.widthOf(sub, ss), off = cap * 0.95 + ss;
  const sx = cx + off * Math.sin(a), sy = cy + off * Math.cos(a);
  page.text(sub, sx - (sw / 2) * Math.cos(a), sy + (sw / 2) * Math.sin(a), { font: f.regular, size: ss, color: '#d9dde3', angle: ang, guide: true });
  // move the diagonal mark under the content
  const marks = page.ops.splice(before);
  page.ops.unshift.apply(page.ops, marks);
  // notice line in the bottom margin, on top of everything
  const tb = page.trimBox || { x: 0, y: 0, w: W, h: H };
  const ns = Math.max(4.5, Math.min(7.5, (tb.w * 0.9 * 7.5) / f.bold.widthOf(TRIAL_NOTE, 7.5)));
  page.text(TRIAL_NOTE, tb.x + tb.w / 2, tb.y + tb.h - Math.max(9, ns * 1.6), { font: f.bold, size: ns, color: '#6b7280', align: 'center', guide: true });
}

function footer(page, cfg, f, g, pageNumber) {
  if (!cfg.pageNumbers) return;
  const T = typo(cfg, g.content.w);
  const y = g.content.y + g.content.h - T.pageNo * 0.3;
  const s = String(pageNumber);
  if (g.printable) page.text(s, g.content.x + g.content.w / 2, y, { font: f.regular, size: T.pageNo, color: D.MID, align: 'center' });
  else if (g.isRight) page.text(s, g.content.x + g.content.w, y, { font: f.regular, size: T.pageNo, color: D.MID, align: 'right' });
  else page.text(s, g.content.x, y, { font: f.regular, size: T.pageNo, color: D.MID, align: 'left' });
}

function renderPage(page, plan, desc, g, f, pageNumber, opts) {
  const cfg = plan.cfg, A = g.content, T = typo(cfg, A.w);
  if (desc.kind === 'title') {
    const lines = wrapText(f.bold, cfg.title, 30 * T.k, A.w);
    let y = A.y + A.h * 0.3;
    page.line(A.x + A.w * 0.3, y - 30 * T.k * 1.4, A.x + A.w * 0.7, y - 30 * T.k * 1.4, { width: 1.2, color: '#333333' });
    for (const ln of lines) { y += 30 * T.k * 1.15; page.text(ln, A.x + A.w / 2, y, { font: f.bold, size: 30 * T.k, align: 'center' }); }
    if (cfg.subtitle) for (const ln of wrapText(f.regular, cfg.subtitle, 15 * T.k, A.w * 0.9)) { y += 15 * T.k * 1.5; page.text(ln, A.x + A.w / 2, y, { font: f.regular, size: 15 * T.k, color: '#333333', align: 'center' }); }
    page.line(A.x + A.w * 0.3, y + 30 * T.k, A.x + A.w * 0.7, y + 30 * T.k, { width: 1.2, color: '#333333' });
    if (cfg.author) page.text(cfg.author, A.x + A.w / 2, A.y + A.h * 0.86, { font: f.regular, size: 14 * T.k, align: 'center' });
    return;
  }
  if (desc.kind === 'copyright') {
    const lines = [cfg.title, '', 'Copyright © ' + cfg.year + (cfg.author ? ' ' + cfg.author : '') + '. All rights reserved.', '',
      'No part of this book may be reproduced or shared without written permission from the copyright holder, except for brief quotations in reviews.'];
    if (cfg.copyrightNote) lines.push('', cfg.copyrightNote);
    if (cfg.showBookId) lines.push('', 'Book ID: ' + cfg.seed);
    const size = T.small * 1.05;
    const wrapped = [];
    for (const l of lines) { if (!l) wrapped.push(''); else for (const w of wrapText(f.regular, l, size, A.w)) wrapped.push(w); }
    let y = A.y + A.h - T.footer - wrapped.length * size * 1.45;
    for (const l of wrapped) { y += size * 1.45; if (l) page.text(l, A.x, y, { font: f.regular, size, color: '#222222' }); }
    return;
  }
  if (desc.kind === 'toc') {
    let y = drawHeader(page, cfg, f, A, 'Contents', '', '');
    const size = T.body * 1.1;
    const rows = [];
    plan.sections.forEach((s) => rows.push({ text: s.label + ' (' + s.items.length + ')', page: s.firstPage }));
    if (cfg.solutions) plan.sections.forEach((s) => rows.push({ text: 'Solutions: ' + s.label, page: s.solFirstPage }));
    page._pendingLinks = [];
    for (const r of rows) {
      y += size * 2;
      const num = String(r.page + 1);
      const nw = f.regular.widthOf(num, size);
      page.text(r.text, A.x, y, { font: f.regular, size });
      page.text(num, A.x + A.w, y, { font: f.regular, size, align: 'right' });
      const tw = f.regular.widthOf(r.text, size);
      const dotW = f.regular.widthOf('.', size) * 1.9;
      for (let x = A.x + tw + size * 0.6; x < A.x + A.w - nw - size * 0.6; x += dotW) page.text('.', x, y, { font: f.regular, size, color: '#999999' });
      page._pendingLinks.push({ x: A.x, y: y - size, w: A.w, h: size * 1.5, target: r.page });
    }
    footer(page, cfg, f, g, pageNumber);
    return;
  }
  const sec = plan.sections[desc.si];
  const items = desc.items.map((i) => sec.items[i]);
  const lvl = LEVEL_LABEL[sec.difficulty];
  if (desc.kind === 'puzzle') {
    const p = items[0];
    let title, sub, instr = TYPES[sec.type].instructions;
    if (sec.type === 'cryptogram') { title = 'Cryptograms'; sub = lvl + ' · Puzzles ' + items[0].number + (items.length > 1 ? '–' + items[items.length - 1].number : ''); }
    else if (sec.type === 'wordsearch') { title = p.title + ' ' + '#' + p.number; sub = lvl + ' Word Search'; instr = instr.replace('DIRS', DIR_TEXT[sec.difficulty]); }
    else if (sec.type === 'scramble') { title = 'Word Scramble #' + p.number; sub = lvl + (p.data && p.data.category ? ' · Theme: ' + p.data.category : ''); }
    else { title = TYPES[sec.type].label + ' #' + p.number; sub = lvl; }
    const top = drawHeader(page, cfg, f, A, title, sub, instr);
    const area = { x: A.x, y: top, w: A.w, h: A.y + A.h - T.footer - top };
    if (sec.type === 'sudoku') {
      const side = Math.min(area.w, area.h) - 4;
      D.drawSudoku(page, f, area.x + (area.w - side) / 2, area.y + (area.h - side) / 2 * 0.6, side, p.data, {});
    } else if (sec.type === 'wordsearch') {
      const ls = T.body * (cfg.largePrint ? 1.05 : 1);
      const wl = D.wordListLayout(f, p.data.words, area.w, ls);
      const gap = T.body * 1.4;
      const side = Math.min(area.w * 0.96, area.h - wl.height - gap) - p.data.size * 0;
      const pad = side / p.data.size * 0.15;
      const s2 = side - 2 * pad;
      const gx = area.x + (area.w - s2) / 2;
      D.drawWordSearchGrid(page, f, gx, area.y + pad, s2, p.data, {});
      D.drawWordList(page, f, area.x, area.y + side + gap * 0.6, area.w, p.data.words, ls);
    } else if (sec.type === 'maze') {
      const arrow = 16;
      D.drawMaze(page, f, area.x, area.y + arrow, area.w, area.h - 2 * arrow, p.data, {});
    } else if (sec.type === 'cryptogram') {
      const M = D.cryptoMetrics(cryptoCell(cfg, conservativeArea(cfg).w));
      let y = area.y;
      for (const it of items) {
        y += T.body * 1.2;
        let label = '#' + it.number;
        if (it.data.hints.length) label += '   Hint' + (it.data.hints.length > 1 ? 's' : '') + ': ' + it.data.hints.map((h) => h.cipher + ' = ' + h.plain).join(', ');
        page.text(label, area.x, y, { font: f.bold, size: T.body * 0.95, color: '#333333' });
        y += T.body * 0.6;
        y += D.drawCryptogram(page, f, area.x, y, area.w, it.data, M, {});
        y += T.body;
      }
    } else if (sec.type === 'scramble') {
      drawScramblePage(page, cfg, f, area, p, T);
    }
  } else if (desc.kind === 'solution') {
    const top = drawHeader(page, cfg, f, A, cfg.layout === 'worksheet' ? 'Answer Key' : 'Solutions', sec.label, '');
    const area = { x: A.x, y: top, w: A.w, h: A.y + A.h - T.footer - top };
    if (sec.type === 'sudoku' || sec.type === 'wordsearch' || sec.type === 'maze') {
      const per = desc.per || 6;
      const cols = sec.type === 'sudoku' ? 2 : (per === 4 ? 2 : 1);
      const rows = Math.ceil(per / cols);
      const labelH = T.body * 1.5, gapX = T.body * 1.6, gapY = T.body * 1.0;
      const cellW = (area.w - gapX * (cols - 1)) / cols, cellH = (area.h - gapY * (rows - 1)) / rows;
      items.forEach((it, k) => {
        const c = k % cols, r = Math.floor(k / cols);
        const x0 = area.x + c * (cellW + gapX), y0 = area.y + r * (cellH + gapY);
        page.text((sec.type === 'wordsearch' ? it.title : TYPES[sec.type].label) + ' #' + it.number, x0 + cellW / 2, y0 + T.body, { font: f.bold, size: T.body * 0.95, align: 'center' });
        const avH = cellH - labelH, side = Math.min(cellW, avH) - 3;
        if (sec.type === 'sudoku') D.drawSudoku(page, f, x0 + (cellW - side) / 2, y0 + labelH, side, it.data, { solution: true });
        else if (sec.type === 'wordsearch') { const pad = side / it.data.size * 0.15; D.drawWordSearchGrid(page, f, x0 + (cellW - side) / 2 + pad, y0 + labelH + pad, side - 2 * pad, it.data, { solution: true }); }
        else D.drawMaze(page, f, x0, y0 + labelH, cellW, avH, it.data, { solution: true, arrows: false });
      });
    } else if (sec.type === 'cryptogram') {
      let y = area.y;
      for (const it of items) {
        y += T.body * 1.4;
        page.text('Cryptogram #' + it.number, area.x, y, { font: f.bold, size: T.body });
        for (const ln of wrapText(f.regular, it.data.plaintext, T.body, area.w)) { y += T.body * 1.35; page.text(ln, area.x, y, { font: f.regular, size: T.body, color: '#222222' }); }
        y += T.body * 0.8;
      }
    } else {
      let y = area.y;
      const cols = conservativeArea(cfg).w >= 5.5 * IN ? 3 : 2;
      for (const it of items) {
        y += T.body * 1.4;
        page.text('Word Scramble #' + it.number, area.x, y, { font: f.bold, size: T.body });
        const rows = Math.ceil(it.data.items.length / cols);
        it.data.items.forEach((x, k) => {
          const c = Math.floor(k / rows), r = k % rows;
          page.text((k + 1) + '. ' + x.word, area.x + c * (area.w / cols), y + (r + 1) * T.body * 1.4, { font: f.regular, size: T.body, color: '#222222' });
        });
        y += rows * T.body * 1.4 + T.body * 0.8;
      }
    }
  }
  footer(page, cfg, f, g, pageNumber);
}

function drawScramblePage(page, cfg, f, area, p, T) {
  const items = p.data.items;
  const n = items.length;
  const rowH = Math.min(area.h / n, T.body * 3.6);
  const L = Math.min(rowH * 0.42, T.body * 1.6);
  const numW = f.bold.widthOf(n + '.', L) + L * 0.5;
  const startY = area.y + (area.h - rowH * n) * 0.25;
  items.forEach((it, k) => {
    const base = startY + k * rowH + rowH * 0.55;
    page.text((k + 1) + '.', area.x + numW - L * 0.5, base, { font: f.bold, size: L, color: D.MID, align: 'right' });
    let x = area.x + numW;
    const sp = L * 0.28;
    for (const ch of it.scrambled) { const w = page.text(ch, x, base, { font: f.bold, size: L }); x += w + sp; }
    const lx = area.x + area.w * 0.52;
    page.line(lx, base + 1, area.x + area.w, base + 1, { width: 0.7, color: '#333333' });
    if (it.hint) page.text(it.hint, area.x + numW, base + L * 0.95, { font: f.regular, size: L * 0.55, color: D.MID });
  });
}

/** Free-edition sample: one puzzle page for each of the 5 types, built from the current settings. */
function sampleConfig(cfg) {
  const c = JSON.parse(JSON.stringify(normalizeConfig(cfg)));
  const types = ['sudoku', 'wordsearch', 'maze', 'cryptogram', 'scramble'];
  c.sections = types.map((t) => { const ex = c.sections.find((s) => s.type === t); return ex ? Object.assign({}, ex, { count: 1 }) : { type: t, count: 1, difficulty: t === 'sudoku' || t === 'maze' ? 'medium' : 'easy', options: {} }; });
  c.frontMatter = { title: false, copyright: false, toc: false };
  c.solutions = false;
  return c;
}
/** Edition rules. Returns list of blocking problems (strings). */
function editionProblems(edition, plan) {
  const out = [];
  if (edition === 'standard') {
    if (new Set(plan.cfg.sections.map((s) => s.type)).size > 1) out.push('Mixed books (more than one puzzle type) are part of PuzzleCrate Studio.');
    if (plan.cfg.layout === 'worksheet') out.push('The TpT worksheet layout is part of PuzzleCrate Studio.');
  }
  return out;
}
module.exports = { TRIAL_MARK, TRIAL_NOTE, planBook, planBookAsync, renderBook, normalizeConfig, sampleConfig, editionProblems, TYPES, LEVEL_LABEL, MAX_PAGES, VERSION, headerLayout, typo };

};
__defs["layout/cover.js"] = function(module, exports, require){
'use strict';
// KDP paperback full-wrap cover (back + spine + front as ONE page), drawn with the same PDF engine.
// Rules from KDP Help "Create a Paperback Cover" and "Paperback Submission Guidelines" (checked 2026-12-14):
//   Cover width  = bleed + back width + spine width + front width + bleed;  cover height = bleed + trim height + bleed
//   bleed = 0.125 in on top, bottom and outside edges
//   spine (black & white interior) = page count × 0.002252 in (white paper) or × 0.0025 in (cream paper)
//   spine text only on books with more than 79 pages, with at least 0.0625 in between text and the spine edges
//   front/back text at least 0.125 in inside the trim lines and not into the spine
//   barcode (KDP Help "Barcodes"): 2 × 1.2 in, at least 0.25 in from the spine and trim, solid white background
// KDP counts pages in even numbers (rounding up) and needs at least 24 pages.
const { PDFDocument, wrapText } = require('../pdf-engine.js');
const KDP = require('./kdp-spec.js');
const D = require('./draw.js');
const IN = 72;
const PAPER = { white: { label: 'White paper', perPage: 0.002252 }, cream: { label: 'Cream paper', perPage: 0.0025 } };
const SPINE_TEXT_MIN_PAGES = 80; // "more than 79 pages"
const SPINE_EDGE = 0.0625, TEXT_INSET = 0.125, DESIGN_MARGIN = 0.375;
const BARCODE = { w: 2, h: 1.2, inset: 0.25 };
const MIN_SPINE_FONT = 6; // below this we leave the spine blank (unreadable)

const THEMES = {
  navy: { label: 'Navy & gold', bg: '#1d3557', deep: '#14263f', accent: '#f4b942', text: '#ffffff', soft: '#c8d5e6', paper: '#fbf8f3' },
  forest: { label: 'Forest & honey', bg: '#1f4e3d', deep: '#15372b', accent: '#f2c35b', text: '#ffffff', soft: '#cfe3d6', paper: '#fbf8f3' },
  coral: { label: 'Coral & sunshine', bg: '#d9502f', deep: '#a93b21', accent: '#ffd166', text: '#ffffff', soft: '#ffe3d6', paper: '#fffaf5' },
  plum: { label: 'Plum & blush', bg: '#55285f', deep: '#3d1c45', accent: '#ffb5a7', text: '#ffffff', soft: '#ead7ee', paper: '#fcf8fb' },
  teal: { label: 'Teal & butter', bg: '#0f6e67', deep: '#0a524c', accent: '#fde68a', text: '#ffffff', soft: '#cdeae6', paper: '#f8fbfa' },
  royal: { label: 'Royal blue & lemon (kids)', bg: '#2457c5', deep: '#193f93', accent: '#ffe14d', text: '#ffffff', soft: '#d6e2ff', paper: '#f7f9ff' },
  charcoal: { label: 'Charcoal & yellow', bg: '#262626', deep: '#141414', accent: '#facc15', text: '#ffffff', soft: '#d4d4d4', paper: '#fafaf9' }
};
const TEMPLATES = { classic: 'Classic: color all over, puzzle cards', band: 'Band: light cover with a color band', grid: 'Grid: puzzle-grid pattern, title panel' };

/** Ink extent of a line across the spine, relative to its baseline: ascenders ≈ cap height × 1.03, descenders 0.212 em. */
function spineInk(font, size) { return { up: font.capHeightAt(size) * 1.03, down: size * 0.212 }; }
function spineBaseline(font, size, centerX) { const e = spineInk(font, size); return centerX - (e.up - e.down) / 2; }
function evenPages(n) { return Math.max(KDP.MIN_PAGES, Math.ceil(n) + (Math.ceil(n) % 2)); }

/** Cover geometry. Inch values are exact (no rounding); point boxes use top-left origin. */
function coverSpec(o) {
  const trim = KDP.TRIMS[o.trim];
  if (!trim || trim.printable) throw new Error('Covers are for KDP paperback trim sizes. Pick a KDP trim size (not US Letter printable).');
  const paper = PAPER[o.paper] ? o.paper : 'white';
  const pages = evenPages(o.pages || 0);
  const spineIn = pages * PAPER[paper].perPage;
  const b = KDP.BLEED;
  const widthIn = b + trim.w + spineIn + trim.w + b, heightIn = b + trim.h + b;
  const P = (v) => v * IN;
  const back = { x: P(b), y: P(b), w: P(trim.w), h: P(trim.h) };
  const spine = { x: P(b + trim.w), y: P(b), w: P(spineIn), h: P(trim.h) };
  const front = { x: P(b + trim.w + spineIn), y: P(b), w: P(trim.w), h: P(trim.h) };
  const spineTextAllowed = pages >= SPINE_TEXT_MIN_PAGES;
  const spineSafeIn = Math.max(0, spineIn - 2 * SPINE_EDGE);
  return {
    trim: o.trim, trimW: trim.w, trimH: trim.h, paper, pagesIn: o.pages, pages, perPage: PAPER[paper].perPage, bleedIn: b,
    spineIn, widthIn, heightIn, W: P(widthIn), H: P(heightIn), back, spine, front,
    spineSafe: { x: spine.x + P(SPINE_EDGE), y: P(b + DESIGN_MARGIN), w: P(spineSafeIn), h: P(trim.h - 2 * DESIGN_MARGIN) },
    spineTextAllowed, tooFewPages: (o.pages || 0) < KDP.MIN_PAGES,
    barcode: { x: back.x + back.w - P(BARCODE.inset + BARCODE.w), y: back.y + back.h - P(BARCODE.inset + BARCODE.h), w: P(BARCODE.w), h: P(BARCODE.h) },
    frontSafe: inset(front, DESIGN_MARGIN), backSafe: inset(back, DESIGN_MARGIN)
  };
}
function inset(r, i) { return { x: r.x + i * IN, y: r.y + i * IN, w: r.w - 2 * i * IN, h: r.h - 2 * i * IN }; }

// ---------- text helpers ----------
function fitLines(font, text, maxW, maxLines, start, min) {
  for (let s = start; s >= min; s -= 0.5) { const l = wrapText(font, text, s, maxW); if (l.length <= maxLines && l.every((x) => font.widthOf(x, s) <= maxW)) return { lines: l, size: s }; }
  return { lines: wrapText(font, text, min, maxW).slice(0, maxLines), size: min };
}
function tracked(page, str, cx, y, o) {
  const track = o.track || 0, chars = Array.from(str);
  const w = chars.reduce((a, ch) => a + o.font.widthOf(ch, o.size), 0) + track * (chars.length - 1);
  let x = o.align === 'left' ? cx : cx - w / 2;
  for (const ch of chars) { page.text(ch, x, y, { font: o.font, size: o.size, color: o.color, alpha: o.alpha }); x += o.font.widthOf(ch, o.size) + track; }
  return w;
}
function textBlock(page, lines, font, size, cx, y, color, lh) {
  for (const ln of lines) { y += size * (lh || 1.12); page.text(ln, cx, y, { font, size, color, align: 'center' }); }
  return y;
}

// ---------- puzzle card art ----------
function card(page, x, y, w, h, o) {
  o = o || {};
  page.rect(x + w * 0.035, y + w * 0.045, w, h, { fill: '#000000', stroke: null, radius: 7, alpha: o.shadow == null ? 0.22 : o.shadow });
  page.rect(x, y, w, h, { fill: '#ffffff', stroke: o.border || null, width: 1, radius: 7 });
}
function drawArt(page, f, item, type, x, y, side) {
  const pad = side * 0.09, a = side - 2 * pad;
  if (!item) return;
  if (type === 'sudoku') D.drawSudoku(page, f, x + pad, y + pad, a, item.data, {});
  else if (type === 'wordsearch') { const n = item.data.size, cp = a / n * 0.18; D.drawWordSearchGrid(page, f, x + pad + cp, y + pad + cp, a - 2 * cp, item.data, {}); }
  else if (type === 'maze') D.drawMaze(page, f, x + pad, y + pad, a, a, item.data, {});
  else {
    // cryptogram / scramble: letter tiles
    const words = type === 'scramble' ? item.data.items.slice(0, 5).map((it) => it.scrambled) : item.data.ciphertext.replace(/[^A-Z ]/g, '').split(/\s+/).filter(Boolean).slice(0, 6);
    const maxLen = Math.max(5, ...words.map((w) => w.length));
    const t = Math.min(a / maxLen, a / (words.length * 1.25)) * 0.92;
    let yy = y + pad + (a - words.length * t * 1.25) / 2;
    for (const w of words) {
      let xx = x + pad + (a - w.length * t) / 2;
      for (const ch of w) { page.rect(xx + t * 0.06, yy, t * 0.88, t * 0.88, { stroke: '#111111', width: Math.max(0.6, t * 0.04), radius: t * 0.12 }); page.text(ch, xx + t * 0.5, yy + t * 0.62, { font: f.bold, size: t * 0.5, color: '#111111', align: 'center' }); xx += t; }
      yy += t * 1.25;
    }
  }
}
function artItems(plan) {
  const out = [];
  for (const s of plan.sections) for (const it of s.items.slice(0, 3)) out.push({ type: s.type, item: it });
  // prefer one of each type first (mixed books), then more of the first type
  const seen = new Set(), first = [];
  for (const a of out) if (!seen.has(a.type)) { seen.add(a.type); first.push(a); }
  return first.concat(out.filter((a) => first.indexOf(a) < 0)).slice(0, 3);
}
function cardStack(page, f, plan, cx, top, side) {
  const res = { x: cx - side / 2, y: top, w: side };
  const arts = artItems(plan);
  const back = arts.slice(1, 3);
  const off = side * 0.42;
  back.forEach((a, i) => { const s2 = side * 0.78, x = cx - s2 / 2 + (i === 0 ? -off : off), y = top + side * 0.1; card(page, x, y, s2, s2, { shadow: 0.18 }); drawArt(page, f, a.item, a.type, x, y, s2); });
  card(page, cx - side / 2, top, side, side);
  if (arts[0]) drawArt(page, f, arts[0].item, arts[0].type, cx - side / 2, top, side);
  return res;
}

// ---------- back-cover copy ----------
function autoBullets(plan) {
  const cfg = plan.cfg, by = {};
  for (const s of plan.sections) { const k = s.type; by[k] = by[k] || { n: 0, levels: [] }; by[k].n += s.items.length; if (by[k].levels.indexOf(s.difficulty) < 0) by[k].levels.push(s.difficulty); }
  const NAMES = { sudoku: ['Sudoku puzzle', 'Sudoku puzzles'], wordsearch: ['word search', 'word searches'], maze: ['maze', 'mazes'], cryptogram: ['cryptogram', 'cryptograms'], scramble: ['word scramble page', 'word scramble pages'] };
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const out = Object.keys(by).map((k) => { const v = by[k], lv = v.levels.map(cap); return v.n + ' ' + NAMES[k][v.n === 1 ? 0 : 1] + (lv.length > 1 ? ', from ' + lv[0].toLowerCase() + ' to ' + lv[lv.length - 1].toLowerCase() : ', ' + lv[0].toLowerCase()); });
  if (cfg.largePrint) out.push('Large print: big, clear grids that are easy on the eyes');
  if (cfg.solutions) out.push('Answer key for every puzzle at the back');
  out.push(KDP.TRIMS[cfg.trim].w + ' × ' + KDP.TRIMS[cfg.trim].h + ' in · ' + plan.totalPages + ' pages');
  return out;
}
function defaultBlurb(plan) {
  const t = plan.sections.map((s) => s.type);
  const one = new Set(t).size === 1;
  const what = one ? { sudoku: 'Sudoku', wordsearch: 'word search', maze: 'maze', cryptogram: 'cryptogram', scramble: 'word scramble' }[t[0]] + ' puzzles' : 'puzzles';
  return 'Relax, focus and have fun with a book full of ' + what + '. Every puzzle was checked before printing, so each one can be solved.';
}

// ---------- main ----------
/**
 * opts: { template, theme, paper, blurb, badge (bool), watermark (bool) }
 * Returns { doc, spec, issues, notes }.
 */
function renderCover(plan, fontBytes, opts) {
  opts = opts || {};
  const cfg = plan.cfg;
  const spec = coverSpec({ trim: cfg.trim, pages: plan.totalPages, paper: opts.paper });
  const th = THEMES[opts.theme] || THEMES.navy;
  const tpl = TEMPLATES[opts.template] ? opts.template : 'classic';
  const doc = new PDFDocument({ title: cfg.title + ' (cover)', author: cfg.author, subject: 'KDP paperback cover', creator: 'PuzzleCrate ' + require('./book.js').VERSION });
  const f = { regular: doc.addFont('regular', fontBytes.regular), bold: doc.addFont('bold', fontBytes.bold) };
  const page = doc.addPage(spec.W, spec.H, { trimBox: { x: spec.back.x, y: spec.back.y, w: spec.W - 2 * KDP.BLEED * IN, h: spec.H - 2 * KDP.BLEED * IN }, meta: { cover: true } });
  const issues = [], notes = [];
  if (spec.tooFewPages) issues.push({ level: 'error', msg: 'KDP paperbacks need at least ' + KDP.MIN_PAGES + ' pages; this interior has ' + plan.totalPages + '. Add puzzles first.' });
  const W = spec.W, H = spec.H, Fr = spec.front, Bk = spec.back, Sp = spec.spine, FS = spec.frontSafe, BS = spec.backSafe;
  const light = tpl === 'band';
  const ink = light ? '#1c1917' : th.text;

  // 1) backgrounds (always to the bleed edge)
  page.rect(0, 0, W, H, { fill: light ? th.paper : th.bg, stroke: null });
  if (tpl === 'grid') {
    const step = 0.5 * IN;
    for (let x = step / 2; x < W; x += step) page.rect(x, 0, 0.8, H, { fill: '#ffffff', stroke: null, alpha: 0.07 });
    for (let y = step / 2; y < H; y += step) page.rect(0, y, W, 0.8, { fill: '#ffffff', stroke: null, alpha: 0.07 });
  }
  if (tpl === 'band') {
    page.rect(0, 0, W, Fr.y + Fr.h * 0.47, { fill: th.bg, stroke: null }); // band across back, spine and front
  }
  // Band template: a color column over the spine that also covers KDP's 0.0625 in fold variance on both sides,
  // so a small binding shift never shows paper color on the spine. Other templates keep one continuous background.
  if (tpl === 'band') page.rect(Sp.x - 0.0625 * IN, 0, Sp.w + 0.125 * IN, H, { fill: th.bg, stroke: null });

  // 2) front cover
  const cx = Fr.x + Fr.w / 2;
  const k = Math.min(Fr.w, Fr.h * 0.78) / (8.5 * IN); // scale for trim size
  let y;
  const titleBox = tpl === 'grid' ? FS.w * 0.82 : FS.w * 0.94;
  const tFit = fitLines(f.bold, cfg.title.toUpperCase() === cfg.title ? cfg.title : cfg.title, titleBox, 3, 64 * k, 22 * k);
  if (tpl === 'grid') {
    const pw = FS.w * 0.92, px = cx - pw / 2, py = FS.y + FS.h * 0.04;
    const sFit = cfg.subtitle ? fitLines(f.regular, cfg.subtitle, pw * 0.84, 3, 19 * k, 10 * k) : null;
    const ph = tFit.lines.length * tFit.size * 1.12 + (sFit ? sFit.lines.length * sFit.size * 1.3 + 14 * k : 0) + 48 * k;
    page.rect(px, py, pw, ph, { fill: '#ffffff', stroke: null, radius: 14 * k });
    page.rect(px, py, pw, 7 * k, { fill: th.accent, stroke: null });
    y = textBlock(page, tFit.lines, f.bold, tFit.size, cx, py + 16 * k, th.deep, 1.12);
    if (sFit) y = textBlock(page, sFit.lines, f.regular, sFit.size, cx, y + 8 * k, '#44403c', 1.3);
    y = py + ph;
  } else {
    y = FS.y + FS.h * 0.03;
    page.rect(cx - 30 * k, y, 60 * k, 4 * k, { fill: th.accent, stroke: null });
    y = textBlock(page, tFit.lines, f.bold, tFit.size, cx, y + 10 * k, light ? th.text : ink, 1.1);
    if (cfg.subtitle) { const sFit = fitLines(f.regular, cfg.subtitle, FS.w * 0.86, 3, 20 * k, 10 * k); y = textBlock(page, sFit.lines, f.regular, sFit.size, cx, y + 8 * k, light ? th.soft : th.soft, 1.3); }
  }
  // puzzle cards
  const authorH = cfg.author ? 40 * k : 10 * k;
  const room = FS.y + FS.h - authorH - (y + 26 * k);
  const side = Math.max(60, Math.min(FS.w * 0.54, room * 0.88));
  const main = cardStack(page, f, plan, cx, y + 26 * k + (room - side * 1.05) / 2, side);
  // author
  if (cfg.author) {
    const aFit = fitLines(f.bold, cfg.author.toUpperCase(), FS.w * 0.9, 1, 17 * k, 8 * k);
    tracked(page, aFit.lines[0], cx, FS.y + FS.h - 6 * k, { font: f.bold, size: aFit.size, color: light ? th.bg : th.accent, track: aFit.size * 0.18 });
  }
  // large-print badge
  if (opts.badge) {
    const r = 40 * k, bx = Math.min(main.x + main.w + r * 0.25, FS.x + FS.w - r), by = Math.max(main.y - r * 0.15, y + r + 6 * k);
    page.circle(bx, by, r, { fill: th.accent, stroke: tpl === 'band' ? null : '#ffffff', width: 2.5 * k });
    page.text('LARGE', bx, by - 1 * k, { font: f.bold, size: 15 * k, color: '#1c1917', align: 'center' });
    page.text('PRINT', bx, by + 15 * k, { font: f.bold, size: 15 * k, color: '#1c1917', align: 'center' });
  }

  // 3) spine text (only when KDP allows it and it can be read)
  if (spec.spineTextAllowed) {
    const sw = spec.spineSafe.w; // text height must fit across the spine
    let size = Math.min(20, sw / 0.98);
    if (size >= MIN_SPINE_FONT) {
      const avail = spec.spineSafe.h;
      const author = cfg.author ? cfg.author.toUpperCase() : '';
      const gap = size * 1.6;
      const wT = (s) => f.bold.widthOf(cfg.title, s), wA = (s) => (author ? f.regular.widthOf(author, s * 0.8) + gap : 0);
      while (size > MIN_SPINE_FONT && wT(size) + wA(size) > avail) size -= 0.25;
      if (wT(size) + wA(size) <= avail) {
        const total = wT(size) + wA(size);
        const scx = Sp.x + Sp.w / 2;
        const baseX = spineBaseline(f.bold, size, scx); // glyph tops point to +x when rotated -90°
        let sy = spec.spineSafe.y + (avail - total) / 2;
        page.text(cfg.title, baseX, sy, { font: f.bold, size, color: tpl === 'band' ? '#ffffff' : th.text, angle: -90 });
        if (author) page.text(author, spineBaseline(f.regular, size * 0.8, scx), sy + wT(size) + gap, { font: f.regular, size: size * 0.8, color: th.accent, angle: -90 });
        notes.push('Spine text fits: ' + size.toFixed(1) + ' pt, kept 0.0625 in from each fold.');
      } else notes.push('Spine left blank: the title does not fit on a ' + spec.spineIn.toFixed(3) + ' in spine. Use a shorter title for spine text.');
    } else notes.push('Spine left blank: at ' + spec.pages + ' pages the spine is ' + spec.spineIn.toFixed(3) + ' in, too thin for readable text.');
  } else notes.push('Spine left blank: KDP only prints spine text on books with more than 79 pages (this one has ' + spec.pages + ').');

  // 4) back cover
  const bcx = Bk.x + Bk.w / 2;
  let by2 = BS.y + BS.h * 0.02;
  const bTitle = fitLines(f.bold, cfg.title, BS.w * 0.9, 2, 26 * k, 12 * k);
  by2 = textBlock(page, bTitle.lines, f.bold, bTitle.size, bcx, by2, light ? '#ffffff' : ink, 1.15);
  page.rect(bcx - 26 * k, by2 + 12 * k, 52 * k, 3.5 * k, { fill: th.accent, stroke: null });
  by2 += 22 * k;
  const blurb = (opts.blurb && opts.blurb.trim()) || defaultBlurb(plan);
  const bodyColor = light ? '#ffffff' : th.soft;
  const bl = fitLines(f.regular, blurb, BS.w * 0.86, 7, 15 * k, 9 * k);
  by2 = textBlock(page, bl.lines, f.regular, bl.size, bcx, by2, bodyColor, 1.4);
  // "inside" panel
  const items = autoBullets(plan);
  const ps = Math.max(8, 13.5 * k), lh = ps * 1.55;
  const panelTop = Math.max(by2 + 22 * k, light ? Fr.y + Fr.h * 0.47 + 18 * k : 0);
  const panelW = BS.w * 0.9, panelX = bcx - panelW / 2;
  const wrapped = items.map((t) => wrapText(f.regular, t, ps, panelW - 44 * k - ps * 1.2));
  const panelH = 26 * k + ps * 1.4 + wrapped.reduce((a, l) => a + l.length * lh, 0) + 18 * k;
  const maxBottom = spec.barcode.y - 0.2 * IN;
  let used = panelTop;
  if (panelTop + panelH <= maxBottom) {
    used = panelTop + panelH;
    page.rect(panelX, panelTop, panelW, panelH, { fill: light ? '#ffffff' : th.deep, stroke: light ? '#e7e5e4' : null, radius: 10 * k, alpha: light ? 1 : 0.8 });
    let yy = panelTop + 22 * k + ps;
    page.text('INSIDE THIS BOOK', panelX + 22 * k, yy, { font: f.bold, size: ps * 0.86, color: light ? th.bg : th.accent });
    yy += ps * 0.6;
    for (const lines of wrapped) {
      yy += lh;
      page.circle(panelX + 22 * k + ps * 0.3, yy - ps * 0.34, ps * 0.22, { fill: th.accent, stroke: null });
      lines.forEach((ln, i) => page.text(ln, panelX + 22 * k + ps * 1.2, yy + i * lh, { font: f.regular, size: ps, color: light ? '#292524' : '#ffffff' }));
      yy += (lines.length - 1) * lh;
    }
  } else notes.push('Back cover: the "Inside this book" list was left out because the blurb is long.');
  // a row of real puzzle cards (from this book) between the list and the barcode area
  {
    const arts = artItems(plan), gap = 14 * k;
    const top = used + 26 * k, bottom = spec.barcode.y - 18 * k;
    const n = Math.min(3, arts.length || 0);
    const cs1 = Math.min(bottom - top, (BS.w * 0.9 - gap * (n - 1)) / Math.max(1, n), 2.4 * IN * k);
    // fallback: the strip beside the barcode area (left of it), down to the safe-area bottom
    const lTop = used + 22 * k, lBottom = BS.y + BS.h, lRight = spec.barcode.x - 0.3 * IN;
    const cs2 = Math.min(lBottom - lTop, (lRight - BS.x - gap * (n - 1)) / Math.max(1, n), 2.4 * IN * k);
    const side = cs2 > cs1 * 1.15;
    const cs = side ? cs2 : cs1;
    if (n && cs >= 0.9 * IN) {
      const rowW = n * cs + (n - 1) * gap;
      let x = side ? BS.x + (lRight - BS.x - rowW) / 2 : bcx - rowW / 2;
      const yy = side ? lTop + (lBottom - lTop - cs) / 2 : top + (bottom - top - cs) / 2;
      for (let i = 0; i < n; i++) { card(page, x, yy, cs, cs, { shadow: 0.16 }); drawArt(page, f, arts[i].item, arts[i].type, x, yy, cs); x += cs + gap; }
    }
  }
  // barcode area: solid white, KDP places the barcode here
  page.rect(spec.barcode.x, spec.barcode.y, spec.barcode.w, spec.barcode.h, { fill: '#ffffff', stroke: null });

  if (opts.watermark) addCoverWatermark(page, f, spec);
  return { doc, spec, issues, notes, theme: th, template: tpl };
}

const TRIAL_NOTE = 'PuzzleCrate free trial cover - not licensed for sale. Buy Standard or Studio to export it without this watermark.';
function addCoverWatermark(page, f, spec) {
  for (const r of [spec.front, spec.back]) {
    const ang = (Math.atan2(r.h, r.w) * 180) / Math.PI, a = (ang * Math.PI) / 180;
    const txt = 'FREE TRIAL PROOF';
    const size = (60 * Math.hypot(r.w, r.h) * 0.7) / f.bold.widthOf(txt, 60), w = f.bold.widthOf(txt, size), cap = f.bold.capHeightAt(size);
    const cx = r.x + r.w / 2 + (cap / 2) * Math.sin(a), cy = r.y + r.h / 2 + (cap / 2) * Math.cos(a);
    const x0 = cx - (w / 2) * Math.cos(a), y0 = cy + (w / 2) * Math.sin(a);
    page.text(txt, x0 + 2, y0 + 2, { font: f.bold, size, color: '#000000', angle: ang, alpha: 0.28, guide: true });
    page.text(txt, x0, y0, { font: f.bold, size, color: '#ffffff', angle: ang, alpha: 0.62, guide: true });
  }
  const ns = Math.max(5, Math.min(8, (spec.back.w * 0.9 * 8) / f.bold.widthOf(TRIAL_NOTE, 8)));
  page.rect(spec.back.x + spec.back.w * 0.03, spec.back.y + 0.16 * IN, spec.back.w * 0.94, ns * 2.2, { fill: '#ffffff', stroke: null, radius: 4, alpha: 0.9 });
  page.text(TRIAL_NOTE, spec.back.x + spec.back.w / 2, spec.back.y + 0.16 * IN + ns * 1.5, { font: f.bold, size: ns, color: '#b91c1c', align: 'center', guide: true });
}

/** SVG overlay with the KDP guides (for the on-screen preview only; never drawn in the PDF). */
function guideSvg(spec) {
  const r = (b, c, d) => '<rect x="' + b.x.toFixed(2) + '" y="' + b.y.toFixed(2) + '" width="' + b.w.toFixed(2) + '" height="' + b.h.toFixed(2) + '" fill="none" stroke="' + c + '" stroke-width="1.2"' + (d ? ' stroke-dasharray="' + d + '"' : '') + '/>';
  const trim = { x: spec.back.x, y: spec.back.y, w: spec.W - 2 * spec.bleedIn * IN, h: spec.H - 2 * spec.bleedIn * IN };
  const lbl = (t, x, y) => '<text x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" font-size="9" font-family="Arial,sans-serif" fill="#be123c" text-anchor="middle">' + t + '</text>';
  return '<g class="cover-guides" pointer-events="none">' + r(trim, '#be123c', '5 3') + r(spec.frontSafe, '#16a34a', '3 3') + r(spec.backSafe, '#16a34a', '3 3') +
    '<line x1="' + spec.spine.x.toFixed(2) + '" y1="0" x2="' + spec.spine.x.toFixed(2) + '" y2="' + spec.H.toFixed(2) + '" stroke="#2563eb" stroke-width="1.2" stroke-dasharray="6 3"/>' +
    '<line x1="' + (spec.spine.x + spec.spine.w).toFixed(2) + '" y1="0" x2="' + (spec.spine.x + spec.spine.w).toFixed(2) + '" y2="' + spec.H.toFixed(2) + '" stroke="#2563eb" stroke-width="1.2" stroke-dasharray="6 3"/>' +
    r(spec.barcode, '#f59e0b', '4 2') + lbl('barcode area', spec.barcode.x + spec.barcode.w / 2, spec.barcode.y + spec.barcode.h / 2 + 3) + '</g>';
}

module.exports = { spineInk, coverSpec, renderCover, guideSvg, autoBullets, PAPER, THEMES, TEMPLATES, SPINE_TEXT_MIN_PAGES, SPINE_EDGE, BARCODE, TRIAL_NOTE, evenPages };

};
__defs["layout/listing.js"] = function(module, exports, require){
'use strict';
// Store listing images (Etsy, TpT, Pinterest, Amazon A+): pure layout data that the browser paints on a canvas.
// Every picture is made only from the book's real pages and cover. Nothing is shown that is not in the book.
const KDP = require('./kdp-spec.js');

const SIZES = [
  { key: 'etsy', file: '01-etsy-listing-2700x2025.jpg', w: 2700, h: 2025, label: 'Etsy listing photo', use: 'Etsy first photo. Etsy recommends at least 2000 px on each side.' },
  { key: 'mockup', file: '02-cover-mockup-2000x2000.jpg', w: 2000, h: 2000, label: 'Cover mockup (square)', use: 'TpT thumbnail (TpT asks for at least 750 x 750 px), Etsy photo, social posts.' },
  { key: 'inside', file: '03-look-inside-2000x2000.jpg', w: 2000, h: 2000, label: 'Look inside: 4 real pages', use: 'Shows buyers exactly what is inside.' },
  { key: 'answers', file: '04-puzzle-and-answer-key-2000x2000.jpg', w: 2000, h: 2000, label: 'A puzzle and its answer key', use: 'Shows that answer keys are included.' },
  { key: 'pin', file: '05-pinterest-pin-1000x1500.jpg', w: 1000, h: 1500, label: 'Pinterest pin (2:3)', use: 'Pinterest pins use a 2:3 portrait image.' },
  { key: 'aplus', file: '06-amazon-a-plus-970x600.jpg', w: 970, h: 600, label: 'Amazon A+ banner', use: 'KDP A+ Content image header module (970 x 600).' }
];
const TYPE_NAME = { sudoku: ['Sudoku puzzle', 'Sudoku puzzles', 'Sudoku'], wordsearch: ['word search', 'word searches', 'Word Search'], maze: ['maze', 'mazes', 'Mazes'], cryptogram: ['cryptogram', 'cryptograms', 'Cryptograms'], scramble: ['word scramble', 'word scrambles', 'Word Scrambles'] };
function fmtIn(v) { return String(Math.round(v * 100) / 100); }

/** Which real pages to show: the first puzzle page of each section (then more puzzle pages), and the answer page of the first puzzle. */
function pickPages(plan) {
  const P = plan.pages, puzzles = [], seen = new Set();
  P.forEach((p, i) => { if (p.kind === 'puzzle' && !seen.has(p.si)) { seen.add(p.si); puzzles.push(i); } });
  for (let i = 0; i < P.length && puzzles.length < 4; i++) if (P[i].kind === 'puzzle' && puzzles.indexOf(i) < 0) puzzles.push(i);
  const first = puzzles.length ? puzzles[0] : -1;
  let solution = -1;
  if (first >= 0) { const it = P[first].items[0], si = P[first].si; solution = P.findIndex((p) => p.kind === 'solution' && p.si === si && p.items.indexOf(it) >= 0); }
  return { puzzles: puzzles.slice(0, 4), first, solution, title: P.findIndex((p) => p.kind === 'title') };
}

/** Short, true facts about the book for the captions. */
function facts(plan) {
  const secs = plan.cfg.sections || [];
  const n = secs.reduce((a, s) => a + (s.count || 0), 0);
  const types = []; for (const s of secs) if (types.indexOf(s.type) < 0) types.push(s.type);
  const t = KDP.TRIMS[plan.cfg.trim] || { w: 8.5, h: 11 };
  let headline;
  if (types.length === 1) { const nm = TYPE_NAME[types[0]] || ['puzzle', 'puzzles']; headline = n + ' ' + (n === 1 ? nm[0] : nm[1]); }
  else headline = n + ' puzzles: ' + types.map((x) => (TYPE_NAME[x] || [x, x, x])[2]).join(', ');
  if (plan.cfg.largePrint) headline = 'Large print · ' + headline;
  const hasKeys = plan.pages.some((p) => p.kind === 'solution');
  const sub = [hasKeys ? 'Answer keys included' : null, fmtIn(t.w) + ' × ' + fmtIn(t.h) + ' in', plan.totalPages + ' pages'].filter(Boolean).join(' · ');
  return { n, types, headline, sub, hasKeys, aspect: t.w / t.h };
}

function fit(bw, bh, a) { return bw / bh > a ? { w: bh * a, h: bh } : { w: bw, h: bw / a }; }
function placed(src, cx, cy, bw, bh, a, extra) { const s = fit(bw, bh, a); return Object.assign({ t: 'img', src, x: cx - s.w / 2, y: cy - s.h / 2, w: s.w, h: s.h, shadow: true }, extra || {}); }

/**
 * Scenes for every listing image. opts: { theme: {bg, deep, accent, text, soft, paper}, hasCover, free }.
 * Layers are drawn in order: rect, img (src {kind:'cover'} or {kind:'page', i}), text.
 */
function scenes(plan, opts) {
  const th = opts.theme, f = facts(plan), pk = pickPages(plan), a = f.aspect;
  const cover = opts.hasCover ? { kind: 'cover' } : { kind: 'page', i: pk.title >= 0 ? pk.title : 0 };
  const pg = (k) => ({ kind: 'page', i: pk.puzzles.length ? pk.puzzles[k % pk.puzzles.length] : 0 });
  const bg = th.paper || '#faf7f2';
  const out = [];
  const T = (s, x, y, size, o) => Object.assign({ t: 'text', s, x, y, size, color: th.deep, bold: false, align: 'center' }, o || {});
  for (const S of SIZES) {
    const W = S.w, H = S.h, L = [];
    L.push({ t: 'rect', x: 0, y: 0, w: W, h: H, fill: bg });
    if (S.key === 'etsy') {
      L.push({ t: 'rect', x: 0, y: H - 330, w: W, h: 330, fill: th.bg });
      L.push(placed(pg(1), 1930, 830, 1100, 1350, a, { rot: 5 }));
      L.push(placed(pg(0), 1730, 860, 1100, 1350, a, { rot: -4 }));
      L.push(placed(cover, 760, 850, 1150, 1480, a, { book: true }));
      L.push(T(f.headline, W / 2, H - 205, 96, { bold: true, color: th.text, maxW: W - 240 }));
      L.push(T(f.sub, W / 2, H - 95, 60, { color: th.accent, maxW: W - 240 }));
    } else if (S.key === 'mockup') {
      L.push({ t: 'rect', x: 0, y: H - 200, w: W, h: 200, fill: th.soft || '#eee' });
      L.push(placed(pg(0), 1260, 900, 1000, 1350, a, { rot: 7 }));
      L.push(placed(cover, 900, 880, 1250, 1500, a, { book: true }));
      L.push(T(f.sub, W / 2, H - 82, 64, { maxW: W - 200 }));
    } else if (S.key === 'inside') {
      L.push({ t: 'rect', x: 0, y: 0, w: W, h: 250, fill: th.bg });
      L.push(T('Look inside', W / 2, 125, 92, { bold: true, color: th.text }));
      L.push(T(pk.puzzles.length > 1 ? 'Real pages from this book' : 'A real page from this book', W / 2, 205, 50, { color: th.accent }));
      const cells = pk.puzzles.length >= 4 ? [[505, 700], [1495, 700], [505, 1535], [1495, 1535]] : pk.puzzles.length >= 2 ? [[520, 1120], [1480, 1120]] : [[1000, 1120]];
      const bw = pk.puzzles.length >= 4 ? 930 : pk.puzzles.length >= 2 ? 900 : 1500, bh = pk.puzzles.length >= 4 ? 790 : 1600;
      cells.forEach((c, k) => L.push(placed(pg(k), c[0], c[1], bw, bh, a)));
    } else if (S.key === 'answers') {
      const hasKey = pk.solution >= 0;
      L.push({ t: 'rect', x: 0, y: 0, w: W, h: 250, fill: th.bg });
      L.push(T(hasKey ? 'Every puzzle has an answer key' : 'Real pages from this book', W / 2, 125, 84, { bold: true, color: th.text, maxW: W - 160 }));
      L.push(T(f.sub, W / 2, 205, 48, { color: th.accent, maxW: W - 160 }));
      L.push(placed(pg(0), 520, 1080, 880, 1450, a));
      L.push(placed(hasKey ? { kind: 'page', i: pk.solution } : pg(1), 1480, 1080, 880, 1450, a));
      L.push(T('Puzzle', 520, 1900, 56, { bold: true }));
      L.push(T(hasKey ? 'Answer key' : 'Another page', 1480, 1900, 56, { bold: true }));
    } else if (S.key === 'pin') {
      L.push({ t: 'rect', x: 0, y: 0, w: W, h: 330, fill: th.bg });
      L.push(T(f.headline, W / 2, 150, 66, { bold: true, color: th.text, maxW: W - 110, lines: 2 }));
      L.push(T(f.sub, W / 2, 285, 36, { color: th.accent, maxW: W - 110 }));
      L.push(placed(pg(0), 660, 930, 600, 960, a, { rot: 6 }));
      L.push(placed(cover, 455, 925, 800, 1060, a, { book: true }));
    } else if (S.key === 'aplus') {
      L.push({ t: 'rect', x: 0, y: 0, w: W, h: H, fill: th.bg });
      L.push(T(f.headline, 56, 250, 44, { bold: true, color: th.text, align: 'left', maxW: 390, lines: 3 }));
      L.push(T(f.sub, 56, 420, 25, { color: th.accent, align: 'left', maxW: 390, lines: 2 }));
      L.push(placed(pg(1), 835, 300, 250, 430, a, { rot: 6 }));
      L.push(placed(pg(0), 730, 305, 250, 430, a, { rot: -3 }));
      L.push(placed(cover, 620, 300, 290, 470, a, { book: true }));
    }
    if (opts.free) L.push(T('PuzzleCrate Free trial: not licensed for sale', W - 24, H - 22, Math.max(16, Math.round(W / 90)), { align: 'right', color: '#b91c1c' }));
    out.push(Object.assign({}, S, { layers: L }));
  }
  const fh = 2560, fw = Math.round(fh * a);
  out.push({ key: 'front', file: '07-front-cover-' + fw + 'x' + fh + '.jpg', w: fw, h: fh, label: opts.hasCover ? 'Front cover alone' : 'Title page alone', use: 'Your website, ads and social posts.',
    layers: [{ t: 'img', src: cover, x: 0, y: 0, w: fw, h: fh }].concat(opts.free ? [T('PuzzleCrate Free trial: not licensed for sale', fw - 24, fh - 24, 30, { align: 'right', color: '#b91c1c' })] : []) });
  return out;
}

function readme(plan, list, free) {
  const lines = ['Listing images for: ' + plan.cfg.title, '', 'Made from the real pages and cover of this book. Upload them where each line says.', ''];
  for (const s of list) lines.push(s.file + '  (' + s.w + ' x ' + s.h + ' px)', '  ' + s.label + '. ' + s.use, '');
  lines.push('Store rules and recommended sizes can change. Check each store\'s help pages before you upload.');
  if (free) lines.push('', 'These come from the PuzzleCrate free version, so they carry a FREE TRIAL watermark and are not licensed for sale. Standard and Studio make them clean.');
  return lines.join('\n') + '\n';
}
module.exports = { SIZES, pickPages, facts, scenes, readme };

};
__defs["render-svg.js"] = function(module, exports, require){
'use strict';
// Renders a PDFPage's drawing ops to SVG markup for the live preview (same geometry as the PDF).
function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function n(v) { return Math.round(v * 100) / 100; }
function capsulePathSvg(x1, y1, x2, y2, r) {
  const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy) || 1e-6;
  const nx = -dy / len * r, ny = dx / len * r;
  return 'M' + n(x1 + nx) + ' ' + n(y1 + ny) + ' L' + n(x2 + nx) + ' ' + n(y2 + ny) + ' A' + n(r) + ' ' + n(r) + ' 0 0 0 ' + n(x2 - nx) + ' ' + n(y2 - ny) +
    ' L' + n(x1 - nx) + ' ' + n(y1 - ny) + ' A' + n(r) + ' ' + n(r) + ' 0 0 0 ' + n(x1 + nx) + ' ' + n(y1 + ny) + ' Z';
}
/** fontFamilies: { F1: 'PCSans', F2: 'PCSansBold' } */
function pageToSvg(page, fontFamilies, extra) {
  const out = [];
  out.push('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + n(page.width) + ' ' + n(page.height) + '" class="pc-page" role="img" aria-label="Page preview">');
  out.push('<rect x="0" y="0" width="' + n(page.width) + '" height="' + n(page.height) + '" fill="#ffffff"/>');
  for (const op of page.ops) {
    const dash = (op.dash ? ' stroke-dasharray="' + op.dash.join(' ') + '"' : '') + (op.alpha != null ? ' opacity="' + op.alpha + '"' : '');
    if (op.t === 'line') out.push('<line x1="' + n(op.x1) + '" y1="' + n(op.y1) + '" x2="' + n(op.x2) + '" y2="' + n(op.y2) + '" stroke="' + op.color + '" stroke-width="' + n(op.width) + '" stroke-linecap="' + ['butt', 'round', 'square'][op.cap || 0] + '"' + dash + '/>');
    else if (op.t === 'rect') out.push('<rect x="' + n(op.x) + '" y="' + n(op.y) + '" width="' + n(op.w) + '" height="' + n(op.h) + '"' + (op.r ? ' rx="' + n(op.r) + '"' : '') + ' fill="' + (op.fill || 'none') + '" stroke="' + (op.stroke || 'none') + '" stroke-width="' + n(op.width) + '"' + dash + '/>');
    else if (op.t === 'circle') out.push('<circle cx="' + n(op.cx) + '" cy="' + n(op.cy) + '" r="' + n(op.r) + '" fill="' + (op.fill || 'none') + '" stroke="' + (op.stroke || 'none') + '" stroke-width="' + n(op.width) + '"/>');
    else if (op.t === 'poly') out.push('<' + (op.closed ? 'polygon' : 'polyline') + ' points="' + op.pts.map((p) => n(p[0]) + ',' + n(p[1])).join(' ') + '" fill="' + (op.fill || 'none') + '" stroke="' + (op.stroke || 'none') + '" stroke-width="' + n(op.width) + '" stroke-linejoin="round" stroke-linecap="round"' + dash + '/>');
    else if (op.t === 'capsule') out.push('<path d="' + capsulePathSvg(op.x1, op.y1, op.x2, op.y2, op.r) + '" fill="' + (op.fill || 'none') + '" stroke="' + op.stroke + '" stroke-width="' + n(op.width) + '"/>');
    else if (op.t === 'text') out.push('<text x="' + n(op.x) + '" y="' + n(op.y) + '" font-family="' + (fontFamilies[op.font] || 'sans-serif') + '" font-size="' + n(op.size) + '" fill="' + op.color + '"' + (op.alpha != null ? ' opacity="' + op.alpha + '"' : '') + (op.angle ? ' transform="rotate(' + n(-op.angle) + ' ' + n(op.x) + ' ' + n(op.y) + ')"' : '') + ' xml:space="preserve">' + esc(op.s) + '</text>');
  }
  if (extra) out.push(extra);
  out.push('</svg>');
  return out.join('');
}
module.exports = { pageToSvg, esc };

};
__defs["zip.js"] = function(module, exports, require){
'use strict';
// Minimal deterministic ZIP writer (stored entries, no compression). Used by the build and by Studio series export.
let CRC_TABLE = null;
function crc32(u8) {
  if (!CRC_TABLE) { CRC_TABLE = new Uint32Array(256); for (let i = 0; i < 256; i++) { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; CRC_TABLE[i] = c >>> 0; } }
  let c = 0xFFFFFFFF; for (let i = 0; i < u8.length; i++) c = CRC_TABLE[(c ^ u8[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0;
}
/** files: [{ name, data: Uint8Array | string }]. Timestamp fixed to 2026-01-01 00:00 for reproducible archives. */
function makeZip(files, date) {
  const enc = new TextEncoder();
  const d = date || { y: 2026, m: 1, d: 1 };
  const dosTime = 0, dosDate = ((d.y - 1980) << 9) | (d.m << 5) | d.d;
  const locals = [], centrals = []; let offset = 0;
  for (const f of files) {
    const name = enc.encode(f.name), data = typeof f.data === 'string' ? enc.encode(f.data) : f.data;
    const crc = crc32(data);
    const lh = new Uint8Array(30 + name.length); const lv = new DataView(lh.buffer);
    lv.setUint32(0, 0x04034b50, true); lv.setUint16(4, 20, true); lv.setUint16(6, 0x0800, true); lv.setUint16(8, 0, true);
    lv.setUint16(10, dosTime, true); lv.setUint16(12, dosDate, true); lv.setUint32(14, crc, true); lv.setUint32(18, data.length, true); lv.setUint32(22, data.length, true);
    lv.setUint16(26, name.length, true); lv.setUint16(28, 0, true); lh.set(name, 30);
    locals.push(lh, data);
    const ch = new Uint8Array(46 + name.length); const cv = new DataView(ch.buffer);
    cv.setUint32(0, 0x02014b50, true); cv.setUint16(4, 20, true); cv.setUint16(6, 20, true); cv.setUint16(8, 0x0800, true); cv.setUint16(10, 0, true);
    cv.setUint16(12, dosTime, true); cv.setUint16(14, dosDate, true); cv.setUint32(16, crc, true); cv.setUint32(20, data.length, true); cv.setUint32(24, data.length, true);
    cv.setUint16(28, name.length, true); cv.setUint32(42, offset, true); ch.set(name, 46);
    centrals.push(ch);
    offset += lh.length + data.length;
  }
  const cdSize = centrals.reduce((a, c) => a + c.length, 0);
  const end = new Uint8Array(22); const ev = new DataView(end.buffer);
  ev.setUint32(0, 0x06054b50, true); ev.setUint16(8, files.length, true); ev.setUint16(10, files.length, true); ev.setUint32(12, cdSize, true); ev.setUint32(16, offset, true);
  const parts = locals.concat(centrals, [end]);
  const total = parts.reduce((a, p) => a + p.length, 0);
  const out = new Uint8Array(total); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}
module.exports = { makeZip, crc32 };

};
__defs["ui/app.js"] = function(module, exports, require){
'use strict';
// PuzzleCrate browser UI. Everything runs locally; no network APIs are used anywhere.
const book = require('../layout/book.js');
const COVER = require('../layout/cover.js');
const KDP = require('../layout/kdp-spec.js');
const { PDFFont, base64ToBytes } = require('../pdf-engine.js');
const { pageToSvg } = require('../render-svg.js');
const { makeZip } = require('../zip.js');
const { THEMES } = require('../puzzles/content.js');
const { parseWordInput, normalizeWords } = require('../puzzles/words.js');
const LISTING = require('../layout/listing.js');

const EDITION = window.PC_EDITION || 'free';
const STORE = 'puzzlecrate.v1.' + EDITION;
const HIST = 'puzzlecrate.history.v1';
const $ = (id) => document.getElementById(id);
const fontBytes = { regular: base64ToBytes(window.PC_FONTS.regular), bold: base64ToBytes(window.PC_FONTS.bold) };
const metricFonts = { regular: new PDFFont('F1', fontBytes.regular), bold: new PDFFont('F2', fontBytes.bold) };
const FAMILIES = { F1: 'PCSans, Arial, sans-serif', F2: 'PCSansBold, Arial, sans-serif' };
try {
  const a = new FontFace('PCSans', fontBytes.regular.slice().buffer), b = new FontFace('PCSansBold', fontBytes.bold.slice().buffer);
  document.fonts.add(a); document.fonts.add(b); a.load(); b.load();
} catch (e) { /* preview falls back to Arial; the PDF always embeds Liberation Sans */ }

const PRESETS = [
  { id: 'lp-sudoku', name: 'Large Print Sudoku Book', desc: '8.5 × 11 in · 100 puzzles (easy → hard) + solutions', cfg: { title: 'Large Print Sudoku', subtitle: '100 Easy to Hard Puzzles with Solutions', trim: '8.5x11', largePrint: true, sections: [{ type: 'sudoku', count: 40, difficulty: 'easy' }, { type: 'sudoku', count: 40, difficulty: 'medium' }, { type: 'sudoku', count: 20, difficulty: 'hard' }] } },
  { id: 'kids-ws', name: 'Kids Word Search Pack', desc: '8.5 × 11 in · 40 themed puzzles, big letters', cfg: { title: 'Word Search for Kids', subtitle: '40 Fun Themed Puzzles', trim: '8.5x11', largePrint: true, sections: [{ type: 'wordsearch', count: 40, difficulty: 'easy', options: { theme: 'all' } }] } },
  { id: 'maze-book', name: 'Maze Adventure Book', desc: '8.5 × 11 in · 50 mazes from easy to hard', cfg: { title: 'Maze Adventure Book', subtitle: '50 Mazes from Easy to Hard', trim: '8.5x11', sections: [{ type: 'maze', count: 20, difficulty: 'easy' }, { type: 'maze', count: 20, difficulty: 'medium' }, { type: 'maze', count: 10, difficulty: 'hard' }] } },
  { id: 'pocket-sudoku', name: 'Pocket Sudoku 6 × 9', desc: '6 × 9 in · 120 puzzles medium → expert', cfg: { title: 'Sudoku Challenge', subtitle: '120 Medium to Expert Puzzles', trim: '6x9', sections: [{ type: 'sudoku', count: 50, difficulty: 'medium' }, { type: 'sudoku', count: 40, difficulty: 'hard' }, { type: 'sudoku', count: 30, difficulty: 'expert' }] } },
  { id: 'crypto-book', name: 'Cryptogram Book', desc: '6 × 9 in · 72 original sentences to decode', cfg: { title: 'Cryptograms', subtitle: 'Crack the Code — 72 Puzzles', trim: '6x9', sections: [{ type: 'cryptogram', count: 24, difficulty: 'easy' }, { type: 'cryptogram', count: 24, difficulty: 'medium' }, { type: 'cryptogram', count: 24, difficulty: 'hard' }] } },
  { id: 'scramble-pack', name: 'Word Scramble Pack', desc: '8.5 × 11 in · 30 themed lists with first-letter hints', cfg: { title: 'Word Scramble Puzzles', subtitle: '30 Themed Lists', trim: '8.5x11', sections: [{ type: 'scramble', count: 30, difficulty: 'easy', options: { theme: 'all' } }] } },
  { id: 'mixed', name: 'Mixed Activity Book', desc: '8.5 × 11 in · Sudoku, word search, mazes, codes & scrambles', studio: true, cfg: { title: 'Big Activity Book', subtitle: 'Sudoku, Word Search, Mazes and More', trim: '8.5x11', sections: [{ type: 'sudoku', count: 20, difficulty: 'easy' }, { type: 'wordsearch', count: 20, difficulty: 'medium', options: { theme: 'all' } }, { type: 'maze', count: 20, difficulty: 'medium' }, { type: 'cryptogram', count: 12, difficulty: 'easy' }, { type: 'scramble', count: 10, difficulty: 'easy', options: { theme: 'all' } }] } },
  { id: 'tpt', name: 'TpT Classroom Worksheets', desc: 'US Letter · Name & Date line · answer keys', studio: true, cfg: { title: 'Classroom Puzzle Worksheets', trim: 'letter', layout: 'worksheet', largePrint: true, sections: [{ type: 'wordsearch', count: 8, difficulty: 'easy', options: { theme: 'school' } }, { type: 'scramble', count: 8, difficulty: 'easy', options: { theme: 'school' } }, { type: 'maze', count: 8, difficulty: 'easy' }] } }
];
const TYPE_KEYS = ['sudoku', 'wordsearch', 'maze', 'cryptogram', 'scramble'];

const state = { cfg: null, mode: 'beginner', presetId: null, page: 0, plan: null, doc: null, renderIssues: [], token: 0, busy: false };

function el(tag, attrs, kids) {
  const e = document.createElement(tag);
  if (attrs) for (const k in attrs) { if (k === 'text') e.textContent = attrs[k]; else if (k === 'on') for (const ev in attrs.on) e.addEventListener(ev, attrs.on[ev]); else if (attrs[k] !== false && attrs[k] != null) e.setAttribute(k, attrs[k] === true ? '' : attrs[k]); }
  (kids || []).forEach((c) => e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c));
  return e;
}
function clone(o) { return JSON.parse(JSON.stringify(o)); }
function newSeed() {
  const a = new Uint32Array(2); crypto.getRandomValues(a);
  const alpha = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let s = '';
  for (let i = 0; i < 8; i++) { const src = i < 4 ? a[0] : a[1]; s += alpha[(src >>> ((i % 4) * 5)) & 31]; if (i === 3) s += '-'; }
  return s;
}
function slug(s) { return (String(s || 'puzzle-book').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'puzzle-book').slice(0, 60); }
function presetAllowed(p) { return !p.studio || EDITION !== 'standard'; }

// ---------- storage ----------
function save() {
  try { localStorage.setItem(STORE, JSON.stringify({ cfg: state.cfg, mode: state.mode, presetId: state.presetId })); $('savedNote').textContent = 'Draft saved in this browser.'; } catch (e) { $('savedNote').textContent = ''; }
}
function load() { try { return JSON.parse(localStorage.getItem(STORE) || 'null'); } catch (e) { return null; } }
function history() { try { return JSON.parse(localStorage.getItem(HIST) || '[]'); } catch (e) { return []; } }
function setHistory(h) { try { localStorage.setItem(HIST, JSON.stringify(h.slice(-500))); } catch (e) { /* storage full or blocked */ } }

// ---------- presets ----------
function renderPresets() {
  const box = $('presets'); box.innerHTML = '';
  for (const p of PRESETS) {
    if (!presetAllowed(p)) continue;
    const b = el('button', { type: 'button', class: 'preset' + (state.presetId === p.id ? ' on' : ''), 'data-preset': p.id, 'aria-pressed': state.presetId === p.id ? 'true' : 'false', on: { click: () => applyPreset(p.id) } },
      [el('span', { class: 'pt', text: p.name }), el('span', { class: 'pd', text: p.desc })]);
    if (p.studio && EDITION === 'free') b.appendChild(el('span', { class: 'studio-tag', text: 'Studio' }));
    box.appendChild(b);
  }
}
function applyPreset(id) {
  const p = PRESETS.find((x) => x.id === id); if (!p) return;
  const prevAuthor = state.cfg && state.cfg.author;
  state.cfg = Object.assign({ author: prevAuthor || '', year: new Date().getFullYear(), seed: newSeed(), bleed: false, outerMargin: 0.5, layout: 'book', solutions: true, pageNumbers: true, largePrint: false, showBookId: true, copyrightNote: '', frontMatter: { title: true, copyright: true, toc: true } }, clone(p.cfg));
  state.cfg.sections.forEach((s) => { s.options = s.options || {}; });
  state.presetId = id; state.page = 0;
  renderPresets(); fillForm(); save(); rebuild();
}

// ---------- form ----------
function fillSelect(sel, items, value) { sel.innerHTML = ''; for (const [v, t] of items) sel.appendChild(el('option', { value: v, text: t })); sel.value = value; }
function fillForm() {
  const c = state.cfg; document.body.dataset.ready = c ? 'true' : 'false'; if (!c) return;
  $('fTitle').value = c.title || ''; $('fSubtitle').value = c.subtitle || ''; $('fAuthor').value = c.author || '';
  $('fLarge').checked = !!c.largePrint; $('fSolutions').checked = c.solutions !== false;
  fillSelect($('fTrim'), Object.keys(KDP.TRIMS).map((k) => [k, KDP.TRIMS[k].label]), c.trim);
  $('fBleed').checked = !!c.bleed; $('fOuter').value = c.outerMargin; $('oOuter').textContent = Number(c.outerMargin).toFixed(2);
  $('fLayout').value = c.layout || 'book';
  $('fSeed').value = c.seed; const fm = c.frontMatter || {};
  $('fFmTitle').checked = fm.title !== false; $('fFmCopy').checked = fm.copyright !== false; $('fFmToc').checked = fm.toc !== false;
  $('fPageNo').checked = c.pageNumbers !== false; $('fBookId').checked = c.showBookId !== false; $('fNote').value = c.copyrightNote || '';
  renderSections();
}
function readForm() {
  const c = state.cfg; if (!c) return;
  c.title = $('fTitle').value; c.subtitle = $('fSubtitle').value; c.author = $('fAuthor').value;
  c.largePrint = $('fLarge').checked; c.solutions = $('fSolutions').checked; c.trim = $('fTrim').value; c.bleed = $('fBleed').checked;
  c.outerMargin = Number($('fOuter').value); $('oOuter').textContent = c.outerMargin.toFixed(2);
  c.layout = EDITION === 'standard' ? 'book' : $('fLayout').value;
  c.seed = $('fSeed').value.trim() || 'PUZZLECRATE';
  c.frontMatter = { title: $('fFmTitle').checked, copyright: $('fFmCopy').checked, toc: $('fFmToc').checked };
  c.pageNumbers = $('fPageNo').checked; c.showBookId = $('fBookId').checked; c.copyrightNote = $('fNote').value;
}
const LEVELS = { easy: 'Easy', medium: 'Medium', hard: 'Hard', expert: 'Expert' };
function renderSections() {
  const c = state.cfg, box = $('sections'); box.innerHTML = '';
  const oneType = EDITION === 'standard';
  $('bookTypeWrap').style.display = oneType ? '' : 'none';
  if (oneType) {
    fillSelect($('fBookType'), TYPE_KEYS.map((t) => [t, book.TYPES[t].label]), c.sections[0].type);
  }
  c.sections.forEach((s, i) => {
    const levels = book.TYPES[s.type].levels;
    const line = el('div', { class: 'line' + (oneType ? ' notype' : '') });
    if (!oneType) {
      const ts = el('select', { 'aria-label': 'Puzzle type for section ' + (i + 1), 'data-k': 'type' });
      fillSelect(ts, TYPE_KEYS.map((t) => [t, book.TYPES[t].label]), s.type);
      ts.addEventListener('change', () => { s.type = ts.value; if (book.TYPES[s.type].levels.indexOf(s.difficulty) < 0) s.difficulty = book.TYPES[s.type].levels[0]; s.options = {}; renderSections(); changed(); });
      line.appendChild(ts);
    }
    const ds = el('select', { 'aria-label': 'Difficulty for section ' + (i + 1) });
    fillSelect(ds, levels.map((l) => [l, LEVELS[l]]), s.difficulty);
    ds.addEventListener('change', () => { s.difficulty = ds.value; changed(); });
    const cn = el('input', { type: 'number', min: '1', max: '200', value: String(s.count), 'aria-label': 'Number of puzzles in section ' + (i + 1), title: 'Number of puzzles' });
    cn.addEventListener('input', () => { s.count = Math.max(1, Math.min(200, Math.floor(Number(cn.value) || 1))); changed(); });
    const rm = el('button', { type: 'button', class: 'x', 'aria-label': 'Remove section ' + (i + 1), title: 'Remove', text: '×' });
    rm.disabled = c.sections.length < 2;
    rm.addEventListener('click', () => { c.sections.splice(i, 1); renderSections(); changed(); });
    line.appendChild(ds); line.appendChild(cn); line.appendChild(rm);
    const wrap = el('div', { class: 'sec' }, [line]);
    const opts = el('div', { class: 'opts' });
    s.options = s.options || {};
    const o = s.options;
    if (s.type === 'wordsearch' || s.type === 'scramble') {
      const th = el('select', { 'aria-label': 'Word theme' });
      fillSelect(th, [['all', 'Words: mix of all themes']].concat(Object.keys(THEMES).map((k) => [k, 'Words: ' + THEMES[k].label]), [['custom', 'Words: my own list…']]), o.customWords ? 'custom' : (o.theme || 'all'));
      opts.appendChild(th);
      const custom = el('div', { style: o.customWords || th.value === 'custom' ? '' : 'display:none' });
      const ta = el('textarea', { rows: '4', placeholder: 'One word per line, or comma separated', 'aria-label': 'Your own words' });
      ta.value = o.customWords || '';
      const status = el('div', { class: 'note' });
      const updStatus = () => { const n = normalizeWords(parseWordInput(ta.value), { minLen: s.type === 'scramble' ? 3 : 2, maxLen: 20 }); status.textContent = ta.value.trim() ? n.words.length + ' usable words' + (n.rejected.length ? ', ' + n.rejected.length + ' skipped (see notes on the right)' : '') : 'Paste words or import a CSV file.'; };
      updStatus();
      ta.addEventListener('input', () => { o.customWords = ta.value; updStatus(); changed(); });
      const ctitle = el('input', { type: 'text', placeholder: 'Puzzle title, e.g. "Spelling Week 3"', maxlength: '40', 'aria-label': 'Title for your word list puzzles' });
      ctitle.value = o.customTitle || '';
      ctitle.addEventListener('input', () => { o.customTitle = ctitle.value; changed(); });
      const file = el('input', { type: 'file', accept: '.csv,.txt,text/csv,text/plain', 'aria-label': 'Import a CSV or text file of words' });
      file.addEventListener('change', () => { const fl = file.files && file.files[0]; if (!fl) return; const rd = new FileReader(); rd.onload = () => { ta.value = String(rd.result || ''); o.customWords = ta.value; updStatus(); changed(); }; rd.readAsText(fl); });
      custom.appendChild(el('label', { text: 'Your words (paste, or import CSV / TXT)' }));
      custom.appendChild(ta); custom.appendChild(status); custom.appendChild(file); custom.appendChild(ctitle);
      opts.appendChild(custom);
      th.addEventListener('change', () => { if (th.value === 'custom') { custom.style.display = ''; } else { custom.style.display = 'none'; o.theme = th.value; o.customWords = ''; ta.value = ''; } changed(); });
      if (s.type === 'wordsearch') {
        opts.appendChild(proSelect('Grid size', [['', 'Auto']].concat([8, 10, 12, 14, 15, 16, 18, 20].map((n) => [String(n), n + ' × ' + n])), o.gridSize || '', (v) => { o.gridSize = v ? Number(v) : 0; }));
        opts.appendChild(proSelect('Words per puzzle', [['', 'Auto']].concat([6, 8, 10, 12, 15, 18, 20, 24].map((n) => [String(n), String(n)])), o.wordsPerPuzzle || '', (v) => { o.wordsPerPuzzle = v ? Number(v) : 0; }));
      } else {
        opts.appendChild(proSelect('Words per puzzle', [['', 'Auto']].concat([8, 10, 12, 14, 16, 20].map((n) => [String(n), String(n)])), o.wordsPerPuzzle || '', (v) => { o.wordsPerPuzzle = v ? Number(v) : 0; }));
        opts.appendChild(proSelect('Hints', [['', 'Auto (Easy = first letter)'], ['none', 'No hints'], ['first', 'First letter'], ['category', 'Show the theme']], o.hintMode || '', (v) => { o.hintMode = v; }));
      }
    } else if (s.type === 'maze') {
      opts.appendChild(proSelect('Maze style', [['backtracker', 'Long winding paths'], ['kruskal', 'Many short branches']], o.algorithm || 'backtracker', (v) => { o.algorithm = v; }));
      opts.appendChild(proSelect('Maze width (cells)', [['', 'Auto']].concat([8, 10, 12, 15, 18, 22, 26, 30, 34, 40].map((n) => [String(n), String(n)])), o.mazeSize || '', (v) => { o.mazeSize = v ? Number(v) : 0; }));
    } else if (s.type === 'cryptogram') {
      opts.appendChild(proSelect('Revealed letters', [['', 'Auto (by difficulty)'], ['0', 'None'], ['1', '1'], ['2', '2'], ['3', '3'], ['4', '4']], o.hints == null ? '' : String(o.hints), (v) => { o.hints = v === '' ? null : Number(v); }));
      const lab = el('label', { class: 'pro', text: 'Your own sentences (optional, one per line)' });
      const ta = el('textarea', { rows: '3', class: 'pro', placeholder: 'Leave empty to use the 72 built-in original sentences', 'aria-label': 'Your own cryptogram sentences' });
      ta.value = o.customText || '';
      ta.addEventListener('input', () => { o.customText = ta.value; changed(); });
      opts.appendChild(lab); opts.appendChild(ta);
    }
    if (opts.childNodes.length) wrap.appendChild(opts);
    box.appendChild(wrap);
  });
  $('addSection').onclick = () => { const last = c.sections[c.sections.length - 1]; c.sections.push({ type: last.type, count: 10, difficulty: last.difficulty, options: clone(last.options || {}) }); renderSections(); changed(); };
}
function proSelect(label, items, value, set) {
  const d = el('div', { class: 'pro' });
  const s = el('select', { 'aria-label': label });
  fillSelect(s, items, value);
  s.addEventListener('change', () => { set(s.value); changed(); });
  d.appendChild(el('label', { text: label })); d.appendChild(s);
  return d;
}
let timer = 0;
function changed() { if (!state.cfg) return; readForm(); save(); clearTimeout(timer); timer = setTimeout(rebuild, 350); }


// ---------- KDP cover ----------
function coverCfg() {
  const c = Object.assign({ template: 'classic', theme: 'navy', paper: 'white', blurb: '', badge: null }, (state.cfg && state.cfg.cover) || {});
  if (c.badge == null) c.badge = !!(state.cfg && state.cfg.largePrint);
  return c;
}
function setCover(patch) { if (!state.cfg) return; state.cfg.cover = Object.assign(coverCfg(), patch); save(); drawCover(); }
function coverRender(watermark) {
  const p = state.plan; if (!p) return null;
  if (p.printable) return { error: 'Covers are for KDP paperbacks. Choose a KDP trim size and the Book layout to make one.' };
  try { return COVER.renderCover(p, fontBytes, Object.assign({}, coverCfg(), { watermark })); } catch (e) { return { error: e.message }; }
}
function drawCover() {
  const ready = !!state.plan;
  $('coverWait').hidden = ready; $('coverGrid').hidden = !ready;
  if (!ready) return;
  const c = coverCfg();
  const tb = $('cTemplate'); tb.innerHTML = '';
  for (const k of Object.keys(COVER.TEMPLATES)) { const [name, desc] = COVER.TEMPLATES[k].split(': '); tb.appendChild(el('button', { type: 'button', class: c.template === k ? 'on' : '', 'aria-pressed': String(c.template === k), 'data-tpl': k, on: { click: () => setCover({ template: k }) } }, [el('b', { text: name }), el('span', { text: desc })])); }
  const sw = $('cTheme'); sw.innerHTML = '';
  for (const k of Object.keys(COVER.THEMES)) { const t = COVER.THEMES[k]; const b = el('button', { type: 'button', class: c.theme === k ? 'on' : '', title: t.label, 'aria-label': t.label, 'aria-pressed': String(c.theme === k), 'data-theme': k, on: { click: () => setCover({ theme: k }) } }, [el('i')]); b.style.background = t.bg; b.firstChild.style.background = t.accent; sw.appendChild(b); }
  $('cPaper').value = c.paper; $('cBadge').checked = !!c.badge; if (document.activeElement !== $('cBlurb')) $('cBlurb').value = c.blurb || '';
  const r = coverRender(EDITION === 'free');
  const facts = $('coverFacts'); facts.innerHTML = '';
  const prev = $('coverPreview');
  if (!r || r.error) { facts.appendChild(el('li', { class: 'error', text: (r && r.error) || 'Pick a book first.' })); prev.innerHTML = ''; $('coverBtn').disabled = true; state.cover = null; return; }
  const s = r.spec, f3 = (v) => v.toFixed(3);
  facts.appendChild(el('li', { text: 'Full cover ' + f3(s.widthIn) + ' × ' + f3(s.heightIn) + ' in, including 0.125 in bleed' }));
  facts.appendChild(el('li', { text: 'Spine ' + f3(s.spineIn) + ' in = ' + s.pages + ' pages × ' + s.perPage + ' in (' + COVER.PAPER[s.paper].label.toLowerCase() + ')' }));
  for (const i of r.issues) facts.appendChild(el('li', { class: 'error', text: i.msg }));
  for (const n of r.notes) facts.appendChild(el('li', { class: /blank|left out/.test(n) ? 'warn' : '', text: n }));
  if (EDITION === 'free') facts.appendChild(el('li', { class: 'warn', text: 'Free version: the cover has a FREE TRIAL watermark. Standard and Studio export it clean.' }));
  prev.innerHTML = pageToSvg(r.doc.pages[0], FAMILIES, $('cGuides').checked ? COVER.guideSvg(s) : '').replace('aria-label="Page preview"', 'aria-label="Cover preview"');
  $('coverBtn').disabled = r.issues.some((i) => i.level === 'error');
  state.cover = r;
}
async function downloadCover() {
  if (!state.cover || state.busy) return;
  state.busy = true;
  try {
    const r = state.cover, bytes = await r.doc.save();
    const name = slug(state.cfg.title) + '-kdp-cover-' + r.spec.trim + '-' + r.spec.pages + 'p-' + r.spec.paper + (EDITION === 'free' ? '-free-trial-watermarked' : '') + '.pdf';
    saveBlob(bytes, name, 'application/pdf');
    $('progress').textContent = 'Cover saved: ' + r.spec.widthIn.toFixed(3) + ' × ' + r.spec.heightIn.toFixed(3) + ' in.' + (EDITION === 'free' ? ' It has a FREE TRIAL watermark; Standard and Studio export it clean.' : '');
  } catch (e) { $('progress').textContent = 'Cover export failed: ' + e.message; }
  finally { state.busy = false; }
}

// ---------- store listing images (Etsy, TpT, Pinterest, Amazon A+) ----------
function fontDefs() { return '<defs><style>@font-face{font-family:PCSans;src:url(data:font/ttf;base64,' + window.PC_FONTS.regular + ')}@font-face{font-family:PCSansBold;src:url(data:font/ttf;base64,' + window.PC_FONTS.bold + ')}</style></defs>'; }
function svgImage(page, box, pxW, pxH) {
  const b = box || { x: 0, y: 0, w: page.width, h: page.height };
  let svg = pageToSvg(page, FAMILIES);
  svg = svg.replace(/viewBox="[^"]*"/, 'viewBox="' + b.x + ' ' + b.y + ' ' + b.w + ' ' + b.h + '" width="' + Math.max(1, Math.round(pxW)) + '" height="' + Math.max(1, Math.round(pxH)) + '" preserveAspectRatio="none"');
  const i = svg.indexOf('>') + 1;
  svg = svg.slice(0, i) + fontDefs() + svg.slice(i);
  return new Promise((res, rej) => {
    const img = new Image(), url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
    img.onload = () => { URL.revokeObjectURL(url); res(img); };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('A page could not be drawn.')); };
    img.src = url;
  });
}
function wrapWords(ctx, s, maxW) {
  const words = String(s).split(' '), lines = []; let cur = '';
  for (const w of words) { const t = cur ? cur + ' ' + w : w; if (ctx.measureText(t).width <= maxW || !cur) cur = t; else { lines.push(cur); cur = w; } }
  if (cur) lines.push(cur);
  return lines;
}
function paintText(ctx, l) {
  const fam = (l.bold ? 'PCSansBold' : 'PCSans') + ', Arial, sans-serif', maxW = l.maxW || 1e9, maxL = l.lines || 1;
  let size = l.size, lines;
  for (;;) { ctx.font = size + 'px ' + fam; lines = wrapWords(ctx, l.s, maxW); if ((lines.length <= maxL && lines.every((x) => ctx.measureText(x).width <= maxW)) || size <= 10) break; size = Math.max(10, Math.floor(size * 0.93)); }
  ctx.fillStyle = l.color; ctx.textAlign = l.align || 'center'; ctx.textBaseline = 'middle';
  const lh = size * 1.16, y0 = l.y - (lines.length - 1) * lh / 2;
  lines.slice(0, maxL).forEach((s, k) => ctx.fillText(s, l.x, y0 + k * lh));
}
function paintImage(ctx, l, img) {
  ctx.save();
  ctx.translate(l.x + l.w / 2, l.y + l.h / 2);
  if (l.rot) ctx.rotate(l.rot * Math.PI / 180);
  const x = -l.w / 2, y = -l.h / 2, u = l.w / 100;
  if (l.book) {
    ctx.shadowColor = 'rgba(0,0,0,0.30)'; ctx.shadowBlur = 7 * u; ctx.shadowOffsetX = 1.2 * u; ctx.shadowOffsetY = 3.2 * u;
    ctx.fillStyle = '#e9e4da'; ctx.fillRect(x + 1.6 * u, y + 1.2 * u, l.w, l.h);
    ctx.shadowColor = 'transparent';
    ctx.fillStyle = '#ffffff'; ctx.fillRect(x + 0.9 * u, y + 0.6 * u, l.w, l.h);
    ctx.fillStyle = '#f4f1ea'; ctx.fillRect(x + 0.45 * u, y + 0.3 * u, l.w, l.h);
  } else if (l.shadow) { ctx.shadowColor = 'rgba(0,0,0,0.20)'; ctx.shadowBlur = 5 * u; ctx.shadowOffsetY = 2 * u; ctx.fillStyle = '#fff'; ctx.fillRect(x, y, l.w, l.h); ctx.shadowColor = 'transparent'; }
  ctx.drawImage(img, x, y, l.w, l.h);
  if (l.book) {
    const g = ctx.createLinearGradient(x, 0, x + l.w * 0.075, 0);
    g.addColorStop(0, 'rgba(0,0,0,0.30)'); g.addColorStop(0.28, 'rgba(255,255,255,0.20)'); g.addColorStop(0.55, 'rgba(0,0,0,0.08)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(x, y, l.w * 0.075, l.h);
  } else if (l.shadow) { ctx.strokeStyle = 'rgba(0,0,0,0.12)'; ctx.lineWidth = Math.max(1, l.w / 700); ctx.strokeRect(x, y, l.w, l.h); }
  ctx.restore();
}
async function makeListingImages() {
  if (!state.plan || state.busy) return;
  state.busy = true; $('listingBtn').disabled = true;
  const pr = $('listingStatus');
  try {
    const plan = state.plan, free = EDITION === 'free';
    pr.textContent = 'Drawing your listing images…';
    const doc = free ? book.renderBook(plan, fontBytes, { watermark: true }).doc : state.doc;
    const cov = plan.printable ? null : coverRender(free);
    const hasCover = !!(cov && !cov.error && !cov.issues.some((i) => i.level === 'error'));
    const theme = COVER.THEMES[coverCfg().theme] || COVER.THEMES.navy;
    const list = LISTING.scenes(plan, { theme, hasCover, free });
    if (document.fonts && document.fonts.ready) await document.fonts.ready;
    const top = slug(plan.cfg.title) + '-listing-images/';
    const files = [], grid = $('listingPreview');
    grid.querySelectorAll('img').forEach((im) => URL.revokeObjectURL(im.src));
    grid.innerHTML = '';
    for (const sc of list) {
      const cv = document.createElement('canvas'); cv.width = sc.w; cv.height = sc.h;
      const ctx = cv.getContext('2d');
      for (const l of sc.layers) {
        if (l.t === 'rect') { ctx.fillStyle = l.fill; ctx.fillRect(l.x, l.y, l.w, l.h); }
        else if (l.t === 'text') paintText(ctx, l);
        else {
          const isCover = l.src.kind === 'cover';
          const page = isCover ? cov.doc.pages[0] : doc.pages[l.src.i];
          const box = isCover ? cov.spec.front : page.trimBox;
          paintImage(ctx, l, await svgImage(page, box, l.w, l.h));
        }
      }
      const blob = await new Promise((res) => cv.toBlob(res, 'image/jpeg', 0.9));
      files.push({ name: top + sc.file, data: new Uint8Array(await blob.arrayBuffer()) });
      grid.appendChild(el('figure', {}, [el('img', { src: URL.createObjectURL(blob), alt: sc.label, loading: 'lazy' }), el('figcaption', { text: sc.label + ' · ' + sc.w + ' × ' + sc.h })]));
      pr.textContent = 'Drawing your listing images… ' + files.length + ' / ' + list.length;
    }
    files.push({ name: top + 'README.txt', data: LISTING.readme(plan, list, free).replace(/\n/g, '\r\n') });
    saveBlob(makeZip(files), slug(plan.cfg.title) + '-listing-images' + (free ? '-free-trial-watermarked' : '') + '.zip', 'application/zip');
    grid.hidden = false;
    pr.textContent = 'Saved ' + list.length + ' images in one ZIP' + (free ? ', with a FREE TRIAL mark. Standard and Studio make them clean.' : '.') + (hasCover || plan.printable ? '' : ' Fix the cover first to use it in the pictures; the title page is used for now.');
  } catch (e) { pr.textContent = 'Listing images failed: ' + e.message; }
  finally { state.busy = false; $('listingBtn').disabled = !state.plan; }
}

// ---------- build & preview ----------
async function rebuild() {
  if (!state.cfg) return;
  const token = ++state.token;
  $('progress').textContent = 'Generating and checking puzzles…';
  $('downloadBtn').disabled = true;
  let plan;
  try {
    plan = await book.planBookAsync(state.cfg, metricFonts, null, (p) => { if (token === state.token) $('progress').textContent = 'Generating and checking puzzles… ' + p.done + ' / ' + p.total; });
  } catch (e) { $('progress').textContent = 'Something went wrong: ' + e.message; return; }
  if (token !== state.token) return;
  const r = book.renderBook(plan, fontBytes);
  state.plan = plan; state.doc = r.doc; state.renderIssues = r.issues;
  if (state.page >= plan.totalPages) state.page = Math.max(0, plan.totalPages - 1);
  drawPreview(); updateBadge(); drawCover();
  $('progress').textContent = '';
  $('downloadBtn').disabled = false;
  $('listingBtn').disabled = false; $('listingWait').hidden = true;
}
function overlay(page) {
  const g = page.meta.geom; if (!g) return '';
  let s = '';
  if ($('gGutter').checked && g.gutterSide) {
    const w = g.insideIn * 72, x = g.gutterSide === 'left' ? g.trimBox.x : g.trimBox.x + g.trimBox.w - w;
    s += '<rect x="' + x + '" y="' + g.trimBox.y + '" width="' + w + '" height="' + g.trimBox.h + '" fill="rgba(234,88,12,0.16)"/>';
    s += '<text x="' + (x + w / 2) + '" y="' + (g.trimBox.y + 14) + '" font-size="7" text-anchor="middle" fill="#c2410c" font-family="Arial, sans-serif">gutter ' + g.insideIn.toFixed(3).replace(/0+$/, '') + ' in</text>';
  }
  if ($('gMargins').checked) s += '<rect x="' + g.content.x + '" y="' + g.content.y + '" width="' + g.content.w + '" height="' + g.content.h + '" fill="none" stroke="#16a34a" stroke-width="0.8" stroke-dasharray="4 3"/>';
  if ($('gTrim').checked && g.bleed) s += '<rect x="' + g.trimBox.x + '" y="' + g.trimBox.y + '" width="' + g.trimBox.w + '" height="' + g.trimBox.h + '" fill="none" stroke="#dc2626" stroke-width="0.8"/>';
  return s;
}
function spreadFor(idx, total) {
  const pn = idx + 1;
  if (!$('gSpread').checked) return [idx];
  if (pn === 1) return [null, 0];
  const left = pn % 2 === 0 ? pn : pn - 1;
  return [left - 1, left < total ? left : null];
}
function drawPreview() {
  const box = $('preview'); const doc = state.doc; if (!doc) return;
  const total = doc.pages.length;
  const ids = spreadFor(state.page, total);
  box.className = 'preview' + (ids.length === 1 ? ' single' : '');
  box.innerHTML = '';
  for (const i of ids) {
    const div = el('div', { class: 'pg' + (i == null ? ' blank' : '') });
    if (i != null) { const pg = doc.pages[i]; div.innerHTML = pageToSvg(pg, FAMILIES, overlay(pg)); div.setAttribute('data-page', String(i + 1)); }
    else { const pg = doc.pages[0]; div.innerHTML = '<svg viewBox="0 0 ' + pg.width + ' ' + pg.height + '"></svg>'; }
    box.appendChild(div);
  }
  const shown = ids.filter((i) => i != null).map((i) => i + 1);
  $('pageInfo').textContent = 'Page ' + shown.join('–') + ' of ' + total;
  $('prevPage').disabled = state.page <= 0; $('nextPage').disabled = Math.max.apply(null, shown) >= total;
}
function step(dir) {
  const total = state.doc ? state.doc.pages.length : 0; if (!total) return;
  if (!$('gSpread').checked) state.page = Math.max(0, Math.min(total - 1, state.page + dir));
  else {
    const pn = state.page + 1;
    const left = pn === 1 ? 0 : (pn % 2 === 0 ? pn : pn - 1);
    const nextLeft = left + dir * 2;
    state.page = nextLeft <= 0 ? 0 : Math.min(total - 1, nextLeft - 1);
  }
  drawPreview();
}
function allIssues() {
  const p = state.plan; if (!p) return [];
  const list = p.issues.concat(state.renderIssues);
  for (const m of book.editionProblems(EDITION, p)) list.push({ level: 'error', code: 'edition', msg: m });
  return list;
}
function updateBadge() {
  const p = state.plan, badge = $('kdpBadge'), ul = $('issues');
  const iss = allIssues();
  const errors = iss.filter((i) => i.level === 'error'), warns = iss.filter((i) => i.level === 'warn');
  const verified = p.sections.reduce((a, s) => a + s.items.filter((x) => x.verified).length, 0), total = p.sections.reduce((a, s) => a + s.items.length, 0);
  const marg = p.printable ? 'printable layout, ' + Math.max(p.cfg.outerMargin, 0.25).toFixed(2) + ' in margins' : 'gutter ' + (p.gutter + KDP.SAFETY_EXTRA_INSIDE).toFixed(3).replace(/0+$/, '') + ' in (KDP minimum ' + p.gutter + ' in for ' + p.totalPages + ' pages)';
  if (errors.length) { badge.dataset.state = 'error'; badge.textContent = '✗ Needs attention' + (p.printable ? '' : ' before KDP upload') + ' (' + errors.length + ')'; }
  else if (warns.length) { badge.dataset.state = 'warn'; badge.textContent = '✓ ' + (p.printable ? 'Ready to print' : 'Margins OK for KDP') + ' — check ' + warns.length + ' note' + (warns.length > 1 ? 's' : ''); }
  else { badge.dataset.state = 'ok'; badge.textContent = '✓ ' + (p.printable ? 'Ready to print' : 'Margins OK for KDP') + ' — ' + p.totalPages + ' pages'; }
  ul.innerHTML = '';
  for (const i of errors.concat(warns)) ul.appendChild(el('li', { class: i.level, text: i.msg }));
  ul.appendChild(el('li', { class: 'ok', text: p.totalPages + ' pages · ' + KDP.TRIMS[p.cfg.trim].label + ' · ' + marg + ' · fonts fully embedded' }));
  ul.appendChild(el('li', { class: 'ok', text: verified + ' of ' + total + ' puzzles checked automatically (unique Sudoku solutions, every word placed, every maze solvable, codes decode correctly).' }));
  for (const i of iss.filter((x) => x.level === 'info')) ul.appendChild(el('li', { class: 'info', text: i.msg }));
  $('downloadLabel').textContent = EDITION === 'free' ? 'Download the full book (free, watermarked)' : 'Download Print-Ready PDF';
}

// ---------- downloads ----------
function saveBlob(bytes, name, type) {
  const blob = new Blob([bytes], { type });
  const url = URL.createObjectURL(blob);
  const a = el('a', { href: url, download: name });
  document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 5000);
  window.__pcLastDownload = { name, size: bytes.length, head: String.fromCharCode.apply(null, Array.from(bytes.slice(0, 5))) };
}
async function download() {
  if (!state.plan || state.busy) return;
  state.busy = true; $('downloadBtn').disabled = true;
  try {
    if (EDITION === 'free') {
      // Free trial: the COMPLETE finished book (title, contents, every puzzle, answer keys), with a watermark on every page.
      const plan = state.plan;
      const fp = [];
      if (plan.totalPages > book.MAX_PAGES) fp.push('This book has ' + plan.totalPages + ' pages; the limit is ' + book.MAX_PAGES + '.');
      if (plan.issues.some((i) => i.code === 'verify')) fp.push('Some puzzles failed verification. Change the seed and try again.');
      if (fp.length) { $('progress').textContent = 'Cannot export yet: ' + fp.join(' '); return; }
      $('progress').textContent = 'Building your full watermarked book…';
      const r = book.renderBook(plan, fontBytes, { watermark: true });
      const bytes = await r.doc.save();
      saveBlob(bytes, slug(plan.cfg.title) + '-' + slug(plan.cfg.seed) + '-free-trial-watermarked.pdf', 'application/pdf');
      const need = book.editionProblems('standard', plan).length ? 'Studio' : 'Standard';
      const pr = $('progress'); pr.textContent = '';
      pr.appendChild(document.createTextNode('Saved: the full ' + plan.totalPages + '-page book, with a FREE TRIAL watermark on every page. Check every page. To sell it, get PuzzleCrate ' + need + ' and enter the same settings and seed "' + plan.cfg.seed + '" to make this exact book without the watermark. '));
      pr.appendChild(el('a', { href: '#pricing', text: 'See ' + need + ' pricing' }));
      return;
    }
    const plan = state.plan;
    const probs = book.editionProblems(EDITION, plan);
    if (plan.totalPages > book.MAX_PAGES) probs.push('This book has ' + plan.totalPages + ' pages; the limit is ' + book.MAX_PAGES + '.');
    if (plan.issues.some((i) => i.code === 'verify')) probs.push('Some puzzles failed verification. Change the seed and try again.');
    if (probs.length) { $('progress').textContent = 'Cannot export yet: ' + probs.join(' '); return; }
    const dup = EDITION === 'studio' ? history().find((h) => h.seed === plan.cfg.seed || h.fingerprint === plan.fingerprint) : null;
    $('progress').textContent = 'Building PDF…';
    const r = book.renderBook(plan, fontBytes);
    const bytes = await r.doc.save();
    saveBlob(bytes, slug(plan.cfg.title) + '-' + slug(plan.cfg.seed) + '.pdf', 'application/pdf');
    let msg = 'PDF saved: ' + plan.totalPages + ' pages, ' + Math.round(bytes.length / 1024) + ' KB.';
    if (EDITION === 'studio') {
      addHistory(plan, bytes.length);
      if (dup) msg += ' Note: you already exported a book with this ' + (dup.seed === plan.cfg.seed ? 'seed' : 'content') + ' on ' + dup.date + '. Click "New seed" before making another book to avoid duplicate content.';
    }
    $('progress').textContent = msg;
  } catch (e) { $('progress').textContent = 'Export failed: ' + e.message; }
  finally { state.busy = false; $('downloadBtn').disabled = false; }
}
function addHistory(plan, size) {
  const h = history();
  h.push({ date: new Date().toISOString().slice(0, 16).replace('T', ' '), title: plan.cfg.title, seed: plan.cfg.seed, pages: plan.totalPages, trim: plan.cfg.trim, types: Array.from(new Set(plan.cfg.sections.map((s) => s.type))).join('+'), fingerprint: plan.fingerprint, puzzleHashes: plan.hashes, bytes: size });
  setHistory(h); renderHistory();
}
function renderHistory() {
  const tb = document.querySelector('#histTable tbody'); if (!tb) return;
  tb.innerHTML = '';
  const h = history().slice().reverse();
  if (!h.length) { tb.appendChild(el('tr', {}, [el('td', { colspan: '5', text: 'Nothing exported yet.' })])); return; }
  for (const r of h) tb.appendChild(el('tr', {}, [el('td', { text: r.date }), el('td', { text: r.title }), el('td', { text: r.seed }), el('td', { text: String(r.pages) }), el('td', { text: r.fingerprint.slice(0, 12) + '…' })]));
}
async function buildSeries() {
  if (!state.cfg || state.busy) return;
  const n = Math.max(2, Math.min(10, Math.floor(Number($('fVolumes').value) || 3)));
  const st = $('seriesStatus');
  state.busy = true;
  try {
    const avoid = new Set();
    for (const h of history()) for (const x of h.puzzleHashes || []) avoid.add(x);
    const files = [], rep = [];
    for (let v = 1; v <= n; v++) {
      const c = clone(state.cfg); c.seed = state.cfg.seed + '-V' + v; c.title = state.cfg.title + ', Volume ' + v;
      st.textContent = 'Volume ' + v + ' of ' + n + ': generating and checking puzzles…';
      const plan = await book.planBookAsync(c, metricFonts, { avoidHashes: avoid }, (p) => { st.textContent = 'Volume ' + v + ' of ' + n + ': ' + p.done + ' / ' + p.total + ' puzzles'; });
      if (plan.totalPages > book.MAX_PAGES) { st.textContent = 'Volume ' + v + ' would have ' + plan.totalPages + ' pages (limit ' + book.MAX_PAGES + '). Lower the puzzle count.'; return; }
      const r = book.renderBook(plan, fontBytes);
      const bytes = await r.doc.save();
      files.push({ name: slug(c.title) + '.pdf', data: bytes });
      rep.push({ volume: v, title: c.title, seed: c.seed, pages: plan.totalPages, fingerprint: plan.fingerprint, duplicatesAvoided: plan.stats.duplicatesAvoided, report: plan.report });
      addHistory(plan, bytes.length);
    }
    const allHashes = rep.reduce((a, r) => a.concat(r.report.puzzleHashes), []);
    const unique = new Set(allHashes).size === allHashes.length;
    files.push({ name: 'series-report.json', data: JSON.stringify({ tool: 'PuzzleCrate Studio', volumes: rep, noRepeatedPuzzles: unique }, null, 2) });
    const zip = makeZip(files);
    saveBlob(zip, slug(state.cfg.title) + '-series.zip', 'application/zip');
    st.textContent = 'Series saved: ' + n + ' volumes. ' + (unique ? 'No puzzle repeats across volumes.' : 'Warning: some puzzles repeat.');
  } catch (e) { st.textContent = 'Series failed: ' + e.message; }
  finally { state.busy = false; }
}

// ---------- wiring ----------
function setMode(m) {
  state.mode = m; document.body.dataset.mode = m;
  $('modeBeginner').classList.toggle('on', m === 'beginner'); $('modePro').classList.toggle('on', m === 'pro');
  $('modeBeginner').setAttribute('aria-pressed', String(m === 'beginner')); $('modePro').setAttribute('aria-pressed', String(m === 'pro'));
  save();
}
function init() {
  if (EDITION === 'free') $('downloadLabel').textContent = 'Download the full book (free, watermarked)';
  if (EDITION === 'standard') { const o = $('fLayout').querySelector('option[value=worksheet]'); if (o) o.remove(); }
  ['fTitle', 'fSubtitle', 'fAuthor', 'fSeed', 'fNote'].forEach((id) => $(id).addEventListener('input', changed));
  ['fLarge', 'fSolutions', 'fTrim', 'fBleed', 'fLayout', 'fFmTitle', 'fFmCopy', 'fFmToc', 'fPageNo', 'fBookId'].forEach((id) => $(id).addEventListener('change', changed));
  $('fOuter').addEventListener('input', changed);
  $('fBookType').addEventListener('change', () => { const t = $('fBookType').value; state.cfg.sections.forEach((s) => { s.type = t; if (book.TYPES[t].levels.indexOf(s.difficulty) < 0) s.difficulty = book.TYPES[t].levels[0]; s.options = {}; }); renderSections(); changed(); });
  $('newSeed').addEventListener('click', () => { $('fSeed').value = newSeed(); changed(); });
  $('modeBeginner').addEventListener('click', () => setMode('beginner'));
  $('modePro').addEventListener('click', () => setMode('pro'));
  $('prevPage').addEventListener('click', () => step(-1)); $('nextPage').addEventListener('click', () => step(1));
  ['gSpread', 'gMargins', 'gGutter', 'gTrim'].forEach((id) => $(id).addEventListener('change', drawPreview));
  document.addEventListener('keydown', (e) => { if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return; if (e.key === 'ArrowRight') step(1); if (e.key === 'ArrowLeft') step(-1); });
  $('downloadBtn').addEventListener('click', download);
  $('coverBtn').addEventListener('click', downloadCover);
  $('listingBtn').addEventListener('click', makeListingImages);
  if (EDITION === 'free') $('coverLabel').textContent = 'Download cover PDF (free, watermarked)';
  $('cPaper').addEventListener('change', () => setCover({ paper: $('cPaper').value }));
  $('cBadge').addEventListener('change', () => setCover({ badge: $('cBadge').checked }));
  $('cGuides').addEventListener('change', drawCover);
  let blurbTimer; $('cBlurb').addEventListener('input', () => { clearTimeout(blurbTimer); blurbTimer = setTimeout(() => setCover({ blurb: $('cBlurb').value }), 300); });
  $('reportBtn').addEventListener('click', () => { if (state.plan) saveBlob(new TextEncoder().encode(JSON.stringify(state.plan.report, null, 2)), slug(state.cfg.title) + '-verification.json', 'application/json'); });
  $('resetBtn').addEventListener('click', () => { try { localStorage.removeItem(STORE); } catch (e) { /* ignore */ } location.reload(); });
  if (EDITION === 'studio') {
    $('seriesBtn').addEventListener('click', buildSeries);
    $('histExport').addEventListener('click', () => saveBlob(new TextEncoder().encode(JSON.stringify(history(), null, 2)), 'puzzlecrate-history.json', 'application/json'));
    $('histClear').addEventListener('click', () => { if (confirm('Clear the generation history saved in this browser?')) { setHistory([]); renderHistory(); } });
    renderHistory();
  }
  const saved = load();
  if (saved && saved.cfg && saved.cfg.sections) {
    state.cfg = saved.cfg; state.presetId = saved.presetId || null;
    if (EDITION === 'standard') { const p = PRESETS.find((x) => x.id === state.presetId); if (p && p.studio) { state.cfg = null; state.presetId = null; } }
    setMode(saved.mode === 'pro' ? 'pro' : 'beginner');
  }
  renderPresets();
  document.body.dataset.ready = 'false';
  if (state.cfg) { fillForm(); rebuild(); }
}
init();

};
__req("ui/app.js");
})();

