// StatementProof exporters: CSV, XLSX (minimal, no dependencies), OFX and QBO. (c) proofgauge. All rights reserved.
function fmtDate(iso, f) {
  if (!iso) return "";
  const [y, m, d] = iso.split("-");
  if (f === "mdy") return m + "/" + d + "/" + y;
  if (f === "dmy") return d + "/" + m + "/" + y;
  return iso;
}
function csvCell(v) {
  if (v == null) return "";
  let s = String(v);
  // spreadsheet formula injection guard (text cells only)
  if (typeof v === "string" && /^[=+\-@\t\r]/.test(s) && !/^-?\d/.test(s)) s = "'" + s;
  return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}
const n2 = v => v == null ? "" : (Math.round(v * 100) / 100).toFixed(2);

export function toCSV(rows, o = {}) {
  const df = o.dateFormat || "iso";
  let head, map;
  if (o.preset === "qbo3") { head = ["Date", "Description", "Amount"]; map = r => [fmtDate(r.date, df), r.description, n2(r.amount)]; }
  else if (o.preset === "qbo4") { head = ["Date", "Description", "Credit", "Debit"]; map = r => [fmtDate(r.date, df), r.description, r.amount > 0 ? n2(r.amount) : "", r.amount < 0 ? n2(-r.amount) : ""]; }
  else if (o.preset === "xero") { head = ["Date", "Amount", "Payee", "Description", "Reference"]; map = r => [fmtDate(r.date, df), n2(r.amount), "", r.description, ""]; }
  else {
    head = ["Date", "Description", "Amount", "Money in", "Money out", "Balance"]; if (o.categories) head.push("Category"); if (o.withSource) head.push("Source file");
    map = r => { const a = [fmtDate(r.date, df), r.description, n2(r.amount), r.amount > 0 ? n2(r.amount) : "", r.amount < 0 ? n2(-r.amount) : "", n2(r.balance)]; if (o.categories) a.push(r.category || ""); if (o.withSource) a.push(r.source || ""); return a; };
  }
  return "\ufeff" + [head, ...rows.map(map)].map(r => r.map(csvCell).join(",")).join("\r\n") + "\r\n";
}

export function reportCSV(files) {
  const head = ["File", "Pages", "Transactions", "Opening balance", "Money in", "Money out", "Expected closing", "Printed closing", "Difference", "Result", "Reasons"];
  const rows = files.map(f => { const c = f.check || {}; return [f.name, f.pages, c.count, c.opening ? n2(c.opening.v) : "", n2(c.sumIn), n2(c.sumOut ? -c.sumOut : 0), n2(c.expectedClosing), c.closing ? n2(c.closing.v) : "", n2(c.diff), (c.status || "").toUpperCase(), (c.reasons || []).join(" ")]; });
  return "\ufeff" + [head, ...rows].map(r => r.map(csvCell).join(",")).join("\r\n") + "\r\n";
}

// ---------- XLSX ----------
const enc = new TextEncoder();
let CRC_T = null;
function crc32(buf) {
  if (!CRC_T) { CRC_T = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; CRC_T[n] = c >>> 0; } }
  let c = 0xffffffff; for (let i = 0; i < buf.length; i++) c = CRC_T[(c ^ buf[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0;
}
export function zipStore(files) {
  const parts = [], central = []; let off = 0;
  for (const f of files) {
    const name = enc.encode(f.name), data = typeof f.data === "string" ? enc.encode(f.data) : f.data, crc = crc32(data);
    const h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true);
    h.setUint16(10, 0, true); h.setUint16(12, 0x21, true); h.setUint32(14, crc, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true);
    h.setUint16(26, name.length, true); h.setUint16(28, 0, true);
    parts.push(new Uint8Array(h.buffer), name, data);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(10, 0, true);
    c.setUint16(12, 0, true); c.setUint16(14, 0x21, true); c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true);
    c.setUint16(28, name.length, true); c.setUint32(42, off, true);
    central.push(new Uint8Array(c.buffer), name);
    off += 30 + name.length + data.length;
  }
  const csize = central.reduce((s, a) => s + a.length, 0);
  const e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, csize, true); e.setUint32(16, off, true);
  return new Blob([...parts, ...central, new Uint8Array(e.buffer)], {type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"});
}
const xe = s => String(s).replace(/[&<>"]/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"}[c])).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "");
function colName(i) { let s = ""; i++; while (i) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; }
function excelSerial(iso) { const [y, m, d] = iso.split("-").map(Number); return (Date.UTC(y, m - 1, d) - Date.UTC(1899, 11, 30)) / 86400000; }
function sheetXML(rows, widths) {
  // rows: array of arrays of {v, t: "s"|"n"|"d", s: styleIndex}
  const cols = "<cols>" + widths.map((w, i) => '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + w + '" customWidth="1"/>').join("") + "</cols>";
  const body = rows.map((r, ri) => '<row r="' + (ri + 1) + '">' + r.map((c, ci) => {
    if (c == null || c.v == null || c.v === "") return "";
    const ref = colName(ci) + (ri + 1), st = c.s ? ' s="' + c.s + '"' : "";
    if (c.t === "n") return '<c r="' + ref + '"' + st + '><v>' + c.v + "</v></c>";
    if (c.t === "d") return '<c r="' + ref + '"' + st + '><v>' + excelSerial(c.v) + "</v></c>";
    return '<c r="' + ref + '"' + st + ' t="inlineStr"><is><t xml:space="preserve">' + xe(c.v) + "</t></is></c>";
  }).join("") + "</row>").join("");
  return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>' + cols + "<sheetData>" + body + "</sheetData></worksheet>";
}
export function toXLSX(rows, files, o = {}) {
  const H = s => ({v: s, t: "s", s: 1});
  const head = ["Date", "Description", "Amount", "Money in", "Money out", "Balance"]; if (o.categories) head.push("Category"); if (o.withSource) head.push("Source file");
  const data = [head.map(H)];
  for (const r of rows) {
    const a = [r.date ? {v: r.date, t: "d", s: 2} : {v: "", t: "s"}, {v: r.description, t: "s"}, {v: r.amount, t: "n", s: 3}, r.amount > 0 ? {v: r.amount, t: "n", s: 3} : null, r.amount < 0 ? {v: -r.amount, t: "n", s: 3} : null, r.balance != null ? {v: r.balance, t: "n", s: 3} : null];
    if (o.categories) a.push({v: r.category || "", t: "s"}); if (o.withSource) a.push({v: r.source || "", t: "s"});
    data.push(a);
  }
  const rep = [["File", "Pages", "Transactions", "Opening balance", "Money in", "Money out", "Expected closing", "Printed closing", "Difference", "Result", "Reasons"].map(H)];
  for (const f of files) { const c = f.check || {}; rep.push([{v: f.name, t: "s"}, {v: f.pages, t: "n"}, {v: c.count, t: "n"}, c.opening ? {v: c.opening.v, t: "n", s: 3} : null, {v: c.sumIn, t: "n", s: 3}, {v: -c.sumOut, t: "n", s: 3}, c.expectedClosing != null ? {v: c.expectedClosing, t: "n", s: 3} : null, c.closing ? {v: c.closing.v, t: "n", s: 3} : null, c.diff != null ? {v: c.diff, t: "n", s: 3} : null, {v: (c.status || "").toUpperCase(), t: "s"}, {v: (c.reasons || []).join(" "), t: "s"}]); }
  const styles = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="yyyy\\-mm\\-dd"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="4"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="4" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
  const files_ = [
    {name: "[Content_Types].xml", data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>'},
    {name: "_rels/.rels", data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'},
    {name: "xl/workbook.xml", data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Transactions" sheetId="1" r:id="rId1"/><sheet name="Balance check" sheetId="2" r:id="rId2"/></sheets></workbook>'},
    {name: "xl/_rels/workbook.xml.rels", data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'},
    {name: "xl/styles.xml", data: styles},
    {name: "xl/worksheets/sheet1.xml", data: sheetXML(data, [12, 60, 14, 14, 14, 14, 18, 28].slice(0, head.length))},
    {name: "xl/worksheets/sheet2.xml", data: sheetXML(rep, [30, 8, 13, 16, 14, 14, 17, 16, 12, 10, 90])},
  ];
  return zipStore(files_);
}

// ---------- OFX / QBO ----------
function ofxText(s) { return String(s || "").replace(/[&<>]/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;"}[c])).replace(/[^\x20-\x7e]/g, " ").slice(0, 255); }
function d8(iso) { return iso ? iso.replace(/-/g, "") : ""; }
function fitid(r, i) { let h = 2166136261; const s = r.date + "|" + r.amount + "|" + r.description + "|" + i; for (let k = 0; k < s.length; k++) { h ^= s.charCodeAt(k); h = Math.imul(h, 16777619) >>> 0; } return (r.date || "").replace(/-/g, "") + h.toString(16).toUpperCase().padStart(8, "0") + String(i).padStart(4, "0"); }
export function toOFX(rows, o = {}) {
  const card = o.kind === "card";
  const now = new Date(), stamp = now.toISOString().replace(/[-:T]/g, "").slice(0, 14);
  const dates = rows.map(r => r.date).filter(Boolean).sort();
  const cur = (o.currency || "USD").toUpperCase();
  const acct = (o.account || "0000").replace(/[^0-9A-Za-z]/g, "").slice(0, 22) || "0000";
  const tx = rows.map((r, i) => "<STMTTRN>\n<TRNTYPE>" + (r.amount < 0 ? "DEBIT" : "CREDIT") + "\n<DTPOSTED>" + d8(r.date) + "\n<TRNAMT>" + (Math.round(r.amount * 100) / 100).toFixed(2) + "\n<FITID>" + fitid(r, i) + "\n<NAME>" + ofxText(r.description).slice(0, 32) + "\n<MEMO>" + ofxText(r.description) + "\n</STMTTRN>").join("\n");
  const fi = o.qbo ? "<FI>\n<ORG>" + ofxText(o.org || "StatementProof") + "\n<FID>" + (o.bid || "3000") + "\n</FI>\n<INTU.BID>" + (o.bid || "3000") + "\n" : "";
  const ledger = o.closing != null ? "<LEDGERBAL>\n<BALAMT>" + (Math.round((card ? -o.closing : o.closing) * 100) / 100).toFixed(2) + "\n<DTASOF>" + d8(dates[dates.length - 1] || "") + "\n</LEDGERBAL>\n" : "";
  const list = "<BANKTRANLIST>\n<DTSTART>" + d8(dates[0] || "") + "\n<DTEND>" + d8(dates[dates.length - 1] || "") + "\n" + tx + "\n</BANKTRANLIST>\n";
  const body = card
    ? "<CREDITCARDMSGSRSV1>\n<CCSTMTTRNRS>\n<TRNUID>1\n<STATUS>\n<CODE>0\n<SEVERITY>INFO\n</STATUS>\n<CCSTMTRS>\n<CURDEF>" + cur + "\n<CCACCTFROM>\n<ACCTID>" + acct + "\n</CCACCTFROM>\n" + list + ledger + "</CCSTMTRS>\n</CCSTMTTRNRS>\n</CREDITCARDMSGSRSV1>"
    : "<BANKMSGSRSV1>\n<STMTTRNRS>\n<TRNUID>1\n<STATUS>\n<CODE>0\n<SEVERITY>INFO\n</STATUS>\n<STMTRS>\n<CURDEF>" + cur + "\n<BANKACCTFROM>\n<BANKID>" + (o.routing || "000000000") + "\n<ACCTID>" + acct + "\n<ACCTTYPE>" + (o.acctType || "CHECKING") + "\n</BANKACCTFROM>\n" + list + ledger + "</STMTRS>\n</STMTTRNRS>\n</BANKMSGSRSV1>";
  return "OFXHEADER:100\r\nDATA:OFXSGML\r\nVERSION:102\r\nSECURITY:NONE\r\nENCODING:USASCII\r\nCHARSET:1252\r\nCOMPRESSION:NONE\r\nOLDFILEUID:NONE\r\nNEWFILEUID:NONE\r\n\r\n<OFX>\n<SIGNONMSGSRSV1>\n<SONRS>\n<STATUS>\n<CODE>0\n<SEVERITY>INFO\n</STATUS>\n<DTSERVER>" + stamp + "\n<LANGUAGE>ENG\n" + fi + "</SONRS>\n</SIGNONMSGSRSV1>\n" + body + "\n</OFX>\n";
}
export function applyRules(rows, rulesText) {
  const rules = String(rulesText || "").split(/\r?\n/).map(l => l.split(/=>|→/)).filter(p => p.length === 2 && p[0].trim() && p[1].trim()).map(p => ({k: p[0].trim().toLowerCase(), c: p[1].trim()}));
  if (!rules.length) return rows;
  return rows.map(r => { const d = (r.description || "").toLowerCase(); const hit = rules.find(x => d.includes(x.k)); return {...r, category: hit ? hit.c : ""}; });
}
