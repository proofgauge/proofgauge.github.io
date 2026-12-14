// Craft settings for Picotine. (c) proofgauge.
export const CRAFTS = {
  cross: { id: "cross", label: "Cross-stitch", unit: "stitch", units: "stitches", tier: "free", palettes: ["dmc", "free"], defaultPalette: "dmc",
    sizeLabel: "Fabric", counts: [11, 14, 16, 18, 22], defaultCount: 14, countUnit: "count Aida", blurb: "Counted cross-stitch on Aida or evenweave." },
  embroidery: { id: "embroidery", label: "Needlepoint & embroidery", unit: "stitch", units: "stitches", tier: "free", palettes: ["dmc", "free"], defaultPalette: "dmc",
    sizeLabel: "Canvas", counts: [10, 12, 13, 14, 18], defaultCount: 13, countUnit: "mesh canvas", blurb: "Tent-stitch needlepoint or any counted embroidery." },
  crochet: { id: "crochet", label: "Crochet", unit: "square", units: "squares", tier: "free", palettes: ["free"], defaultPalette: "free", styles: ["Tapestry / graphgan (rows)", "C2C (corner to corner)"],
    gauge: true, blurb: "Graphgan blankets, tapestry crochet and corner-to-corner (C2C)." },
  knit: { id: "knit", label: "Knitting", unit: "stitch", units: "stitches", tier: "pro", palettes: ["free"], defaultPalette: "free",
    gauge: true, defaultGauge: [20, 28], blurb: "Colourwork, intarsia and duplicate-stitch charts that match your gauge." },
  beads: { id: "beads", label: "Fuse beads", unit: "bead", units: "beads", tier: "free", palettes: ["perler", "hama", "artkal", "free"], defaultPalette: "perler",
    board: 29, blurb: "Perler, Hama and Artkal-style melty beads, split by pegboard." },
};
export const PALETTE_LABELS = { dmc: "DMC floss numbers", perler: "Perler colour list", hama: "Hama colour list", artkal: "Artkal S colour list", free: "Any colours (no brand numbers)" };
export const TIERS = {
  free: { maxExport: 60, maxColors: 20, crafts: ["cross", "embroidery", "crochet", "beads"], editor: false, instructions: false, project: false },
  starter: { maxExport: 150, maxColors: 30, crafts: ["cross", "embroidery", "crochet", "beads"], editor: false, instructions: false, project: false },
  pro: { maxExport: 600, maxColors: 100, crafts: ["cross", "embroidery", "crochet", "knit", "beads"], editor: true, instructions: true, project: true },
};
// Symbols: plain characters from the standard PDF font, so they stay real (searchable) text in the PDF.
export const SYMBOLS = ("ABCDEFGHJKLMNPQRSTUVWXYZ" + "abdefghkmnpqrstuwxyz" + "23456789" + "+=#%&@$?!*<>/^~" + "\u00d7\u00f7\u00b1\u00a7\u00b6\u00a9\u00ae\u00b0\u00b5\u00a5\u00a3\u20ac\u2020\u2021\u2022\u00bf\u00a1\u00d8\u00c6\u0152\u00df\u00de\u00d0" + "\u00c0\u00c9\u00ce\u00d5\u00dc\u00c7\u00d1\u00c5\u00e6\u00f8\u00e9").split("");

// Plain colour names for brand-free palettes, e.g. "Dark warm brown".
export function colorName(lab) {
  const [L, a, b] = lab; const C = Math.hypot(a, b); let h = Math.atan2(b, a) * 180 / Math.PI; if (h < 0) h += 360;
  const light = L > 82 ? "Very light " : L > 65 ? "Light " : L < 25 ? "Very dark " : L < 42 ? "Dark " : "";
  if (C < 8) return L > 92 ? "White" : L < 12 ? "Black" : (light + "grey").replace(/^./, c => c.toUpperCase());
  let name = h < 20 ? "pink-red" : h < 45 ? "red" : h < 70 ? "orange" : h < 95 ? "golden yellow" : h < 110 ? "yellow" : h < 150 ? "olive green" : h < 200 ? "green" : h < 250 ? "teal" : h < 290 ? "blue" : h < 330 ? "purple" : "pink";
  if (C < 22 && (h < 110 || h > 330)) name = h < 95 && L < 60 ? "brown" : "beige";
  return (light + name).replace(/^./, c => c.toUpperCase());
}

// Rough floss estimate: one full cross over 1 square uses about (2*sqrt(2)+2) squares of 2-strand thread (two diagonals plus travel on the back), plus 15% for tails.
// A DMC skein is 8 m of 6 strands = 24 m of 2-strand thread.
export function skeins(stitches, count) { const metresPerStitch = (2 * Math.SQRT2 + 2) * (2.54 / count) / 100 * 1.15; return Math.max(1, Math.ceil(stitches * metresPerStitch / 24)); }
