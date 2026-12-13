// StatementProof engine: turns positioned PDF text into transactions and checks the balance.
// Pure functions, no network, no DOM. Works in browsers and Node.
// (c) proofgauge. All rights reserved.

const MONTHS = {jan:1,feb:2,mar:3,apr:4,may:5,jun:6,jul:7,aug:8,sep:9,sept:9,oct:10,nov:11,dec:12};
const MON_RE = "(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\\.?";

// ---------- text -> lines -> cells ----------
export function buildLines(pages) {
  const out = [];
  pages.forEach((pg, pi) => {
    const items = pg.items.filter(it => it.s && it.s.trim() !== "").map(it => ({...it, s: it.s.replace(/\s+/g, " ")}));
    items.sort((a, b) => a.y - b.y || a.x - b.x);
    const rows = [];
    for (const it of items) {
      const h = it.h || 8;
      const row = rows.find(r => Math.abs(r.y - it.y) <= Math.max(2, h * 0.45));
      if (row) row.items.push(it); else rows.push({y: it.y, h, items: [it]});
    }
    rows.sort((a, b) => a.y - b.y);
    for (const r of rows) {
      r.items.sort((a, b) => a.x - b.x);
      const cells = [];
      for (const it of r.items) {
        const last = cells[cells.length - 1];
        const h = it.h || r.h || 8;
        const gap = last ? it.x - last.x1 : Infinity;
        const standaloneMoney = it.s.trim().length > 3 && (parseMoney(it.s, "dot") || parseMoney(it.s, "comma"));
        if (last && gap < h * 0.9 && !(standaloneMoney && !/[$£€(\-+]$/.test(last.text.trim()))) {
          last.text += (gap > h * 0.12 && !last.text.endsWith(" ") && !it.s.startsWith(" ") ? " " : "") + it.s;
          last.x1 = Math.max(last.x1, it.x + it.w);
        } else cells.push({text: it.s, x0: it.x, x1: it.x + it.w});
      }
      cells.forEach(c => c.text = c.text.trim());
      out.push({page: pi + 1, y: r.y, h: r.h, cells: cells.filter(c => c.text), text: cells.map(c => c.text).join(" ")});
    }
  });
  return out;
}

// ---------- numbers ----------
export function detectDecimal(lines) {
  let us = 0, eu = 0;
  for (const l of lines) for (const c of l.cells) {
    if (/(^|[^\d.,])\d{1,3}(,\d{3})*\.\d{2}(?!\d)/.test(c.text)) us++;
    if (/(^|[^\d.,])\d{1,3}(\.\d{3})*,\d{2}(?!\d)/.test(c.text)) eu++;
  }
  return eu > us ? "comma" : "dot";
}

// Parses a whole cell as a money value. Returns {v, signed} or null.
export function parseMoney(text, dec) {
  let t = text.trim().replace(/\u2212/g, "-");
  if (!t) return null;
  let neg = false, signed = false;
  let m;
  if ((m = t.match(/^(.*?)\s*(CR|DR|Cr|Dr|cr|dr)\.?$/))) { t = m[1].trim(); signed = true; neg = /dr/i.test(m[2]); }
  if (/^\(.*\)$/.test(t)) { neg = true; signed = true; t = t.slice(1, -1).trim(); }
  if (/-$/.test(t)) { neg = true; signed = true; t = t.slice(0, -1).trim(); }
  if (/^[-+]/.test(t)) { signed = true; neg = t[0] === "-"; t = t.slice(1).trim(); }
  t = t.replace(/^(USD|GBP|EUR|CAD|AUD|NZD|\$|£|€|A\$|C\$)\s*/i, "");
  if (/^[-+]/.test(t)) { signed = true; neg = t[0] === "-"; t = t.slice(1).trim(); }
  const re = dec === "comma" ? /^\d{1,3}(\.\d{3})*,\d{2}$|^\d+,\d{2}$/ : /^\d{1,3}(,\d{3})*\.\d{2}$|^\d+\.\d{2}$/;
  if (!re.test(t)) return null;
  const v = dec === "comma" ? Number(t.replace(/\./g, "").replace(",", ".")) : Number(t.replace(/,/g, ""));
  return {v: neg ? -v : v, signed};
}

// ---------- dates ----------
function y4(y) { y = Number(y); return y < 100 ? 2000 + y : y; }
export function dateParts(text) {
  const t = text.trim().toLowerCase();
  let m;
  if ((m = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/))) return {kind: "iso", y: +m[1], a: +m[2], b: +m[3]};
  if ((m = t.match(/^(\d{1,2})([\/.\-])(\d{1,2})(?:\2(\d{2}|\d{4}))?$/))) return {kind: m[2] === "." ? "dot" : "num", a: +m[1], b: +m[3], y: m[4] ? y4(m[4]) : null};
  if ((m = t.match(new RegExp("^(\\d{1,2})[ \\-]" + MON_RE + "(?:[ \\-,]+(\\d{2}|\\d{4}))?$")))) return {kind: "dmon", d: +m[1], mo: MONTHS[m[2]], y: m[3] ? y4(m[3]) : null};
  if ((m = t.match(new RegExp("^" + MON_RE + "[ \\-](\\d{1,2})(?:,?[ \\-]+(\\d{2}|\\d{4}))?$")))) return {kind: "mond", d: +m[2], mo: MONTHS[m[1]], y: m[3] ? y4(m[3]) : null};
  return null;
}
// Returns the date prefix of a cell (some layouts put date + description in one cell).
export function splitDatePrefix(text) {
  const t = text.trim();
  const pats = [/^\d{4}-\d{1,2}-\d{1,2}/, /^\d{1,2}[\/.\-]\d{1,2}(?:[\/.\-](?:\d{4}|\d{2}))?(?![\d\/.\-])/,
    new RegExp("^\\d{1,2}[ \\-]" + MON_RE + "(?:[ \\-,]+(?:\\d{4}|\\d{2}))?(?![a-z\\d])", "i"),
    new RegExp("^" + MON_RE + "[ \\-]\\d{1,2}(?:,?[ \\-]+\\d{4})?(?!\\d)", "i")];
  for (const p of pats) { const m = t.match(p); if (m && dateParts(m[0])) return {date: m[0], rest: t.slice(m[0].length).trim()}; }
  return null;
}

function validYMD(y, mo, d) { if (mo < 1 || mo > 12 || d < 1 || d > 31) return false; const dt = new Date(Date.UTC(y || 2000, mo - 1, d)); return dt.getUTCDate() === d; }
function iso(y, mo, d) { return y + "-" + String(mo).padStart(2, "0") + "-" + String(d).padStart(2, "0"); }

export function resolveDates(partsList, order, periodYear, periodEndMonth) {
  return partsList.map(p => {
    if (!p) return null;
    let y = p.y, mo, d;
    if (p.kind === "iso") { mo = p.a; d = p.b; }
    else if (p.kind === "dot") { d = p.a; mo = p.b; }
    else if (p.kind === "num") { if (order === "dmy") { d = p.a; mo = p.b; } else { mo = p.a; d = p.b; } }
    else { d = p.d; mo = p.mo; }
    if (!y) { y = periodYear || new Date().getFullYear(); if (periodEndMonth && mo > periodEndMonth + 1) y -= 1; }
    if (!validYMD(y, mo, d)) return null;
    return iso(y, mo, d);
  });
}

export function chooseOrder(partsList) {
  let mdyBad = 0, dmyBad = 0;
  const nums = partsList.filter(p => p && p.kind === "num");
  for (const p of nums) { if (p.a > 12) mdyBad++; if (p.b > 12) dmyBad++; }
  if (mdyBad && !dmyBad) return {order: "dmy", sure: true};
  if (dmyBad && !mdyBad) return {order: "mdy", sure: true};
  if (!nums.length) return {order: "mdy", sure: true};
  // tie-break: which order keeps dates in sequence
  const seq = order => { const ds = resolveDates(nums, order, 2000, 12).filter(Boolean); let bad = 0; for (let i = 1; i < ds.length; i++) if (ds[i] < ds[i - 1]) bad++; return bad; };
  const a = seq("mdy"), b = seq("dmy");
  if (a !== b) return {order: b < a ? "dmy" : "mdy", sure: true};
  // still tied: statements usually cover about one month, so prefer the reading with the shorter date span
  const span = order => { const ds = resolveDates(nums, order, 2000, 12).filter(Boolean).sort(); return ds.length ? (Date.parse(ds[ds.length - 1]) - Date.parse(ds[0])) : 0; };
  const sa = span("mdy"), sb = span("dmy");
  return {order: sb < sa ? "dmy" : "mdy", sure: false};
}

// ---------- header detection ----------
const ROLE_PATTERNS = [
  ["balance", /^(running\s+)?balance(\s*\(.*\))?$|^balance\s+(\$|£|€|usd|gbp|eur)$|^ledger balance$/i],
  ["debit", /^(withdrawals?|debits?|paid\s*out|money\s*out|payments?\s*out|outflows?|charges|debit\s*amount|withdrawal\s*amount|amount\s*debited|spent|out)(\s*\(.*\))?(\s*(\$|£|€|usd|gbp|eur))?$|^withdrawals?\s*(and|&|\/)\s*(other\s*)?debits$|^checks?\s*(and|&|\/)\s*debits$/i],
  ["credit", /^(deposits?|credits?|paid\s*in|money\s*in|payments?\s*in|inflows?|credit\s*amount|deposit\s*amount|amount\s*credited|received|in)(\s*\(.*\))?(\s*(\$|£|€|usd|gbp|eur))?$|^deposits?\s*(and|&|\/)\s*(other\s*)?credits$/i],
  ["amount", /^(transaction\s*)?amount(\s*\(.*\))?(\s*(\$|£|€|usd|gbp|eur))?$|^amt$/i],
  ["date", /^(trans(action)?\.?\s*date|date|txn\s*date|transaction|posting\s*date|booking\s*date|value\s*date|tran\s*date|date\s*posted)$/i],
  ["date2", /^(post(ing|ed)?\.?\s*date|value\s*date|effective\s*date|post)$/i],
  ["desc", /^(description|details|transaction\s*details|narration|narrative|particulars|memo|payee|merchant(\s*name)?|transaction\s*description|description\s*of\s*transaction|reference|activity|type|transaction\s*type|description\s*\/\s*reference)$/i],
];
function roleOf(text) {
  const t = text.trim().replace(/\s+/g, " ").replace(/:$/, "");
  for (const [role, re] of ROLE_PATTERNS) if (re.test(t)) return role;
  return null;
}
// A header line may be one cell per column or cells that hold two column names; split on 2+ spaces is impossible, so use cells.
export function findHeaders(lines) {
  const hs = [];
  lines.forEach((l, i) => {
    if (l.cells.length < 3 || l.cells.length > 10) return;
    const cols = l.cells.map(c => ({...c, role: roleOf(c.text)}));
    const roles = cols.map(c => c.role);
    const hasDate = roles.includes("date");
    const money = roles.filter(r => r === "debit" || r === "credit" || r === "amount" || r === "balance").length;
    const unknown = roles.filter(r => !r).length;
    if (hasDate && money >= 1 && unknown <= 2) {
      // second date-like column is a post/value date
      let seenDate = false;
      for (const c of cols) { if (c.role === "date") { if (seenDate) c.role = "date2"; seenDate = true; } else if (c.role === "date2" && !seenDate) { c.role = "date"; seenDate = true; } }
      if (!cols.some(c => c.role === "desc")) { const u = cols.find(c => !c.role); if (u) u.role = "desc"; }
      hs.push({index: i, page: l.page, y: l.y, cols, sig: cols.map(c => c.text.toLowerCase()).join("|")});
    }
  });
  return hs;
}

const OPEN_RE = /\b(opening|beginning|previous|starting|start(ing)?|prior)\s+balance\b|\bbalance\s+(brought|b\/)\s*f(or)?w(ar)?d\b|\bbalance\s+forward\b|\bbalance\s+b\/f\b|\bbrought\s+forward\b|\bbalance\s+last\s+statement\b/i;
const CLOSE_RE = /\b(closing|ending|new|final)\s+balance\b|\bbalance\s+(carried|c\/)\s*f(or)?w(ar)?d\b|\bbalance\s+c\/f\b|\bcarried\s+forward\b|\bbalance\s+this\s+statement\b/i;
const CARD_RE = /\b(minimum\s+payment|payment\s+due\s+date|credit\s+limit|new\s+balance|previous\s+balance|available\s+credit|statement\s+closing\s+date|purchases)\b/i;
const TOTAL_RE = /^(total|totals|subtotal|sub-total)\b/i;

function moneyCells(cells, dec) { return cells.map(c => ({c, m: parseMoney(c.text, dec)})).filter(x => x.m); }

// Find "label ... amount" summary values anywhere in the document.
function findLabeled(lines, re, dec, which) {
  const hits = [];
  for (const l of lines) {
    for (let k = 0; k < l.cells.length; k++) {
      const cell = l.cells[k];
      const mm = cell.text.match(re);
      if (!mm) continue;
      // amount inside same cell after the label, or the next money cell to the right
      const after = cell.text.slice(mm.index + mm[0].length).replace(/^[\s:]*(\(?(usd|gbp|eur)\)?)?[\s:]*/i, "");
      let m = parseMoney(after, dec);
      if (!m) for (let j = k + 1; j < l.cells.length; j++) { m = parseMoney(l.cells[j].text, dec); if (m) break; }
      if (m) hits.push({v: m.v, page: l.page, y: l.y, text: l.text});
    }
  }
  if (!hits.length) return null;
  return which === "first" ? hits[0] : hits[hits.length - 1];
}

function findPeriod(lines) {
  const text = lines.slice(0, 40).map(l => l.text).join(" \n ");
  const years = [...text.matchAll(/\b(20\d{2})\b/g)].map(m => +m[1]);
  let y = years.length ? Math.max(...years) : null;
  // look for an end month in "to"/"-" period text
  let endMonth = null;
  const m = text.match(/(?:-|to|through|thru)\s*(\d{1,2})[\/.\-]\d{1,2}[\/.\-](\d{2,4})/i);
  if (m) { endMonth = +m[1] <= 12 ? +m[1] : null; }
  const m2 = text.match(new RegExp("(?:-|to|through|thru)\\s*" + MON_RE + "\\s+\\d{1,2},?\\s+(\\d{4})", "i"));
  if (m2) { endMonth = MONTHS[m2[1].toLowerCase()]; y = +m2[2]; }
  return {year: y, endMonth};
}

// ---------- main ----------
export function analyze(pages, opts = {}) {
  const res = {ok: false, issues: [], transactions: [], meta: {}, check: null};
  const textItems = pages.reduce((n, p) => n + p.items.filter(i => i.s && i.s.trim()).length, 0);
  res.meta.pages = pages.length;
  if (textItems < 5) {
    res.unsupported = {code: "no_text", title: "This PDF has no readable text (it looks like a scan or photo).",
      detail: "StatementProof reads the text that is built into PDF files. This file only contains images, so there is nothing to read. Download the statement again from your online banking (not a scan or a photo) and try that file. We do not do OCR (reading text from images), because OCR mistakes in numbers are easy to miss."};
    return res;
  }
  const lines = buildLines(pages);
  const dec = opts.decimal || detectDecimal(lines);
  res.meta.decimal = dec;
  const period = findPeriod(lines);
  const headers = findHeaders(lines);
  res.meta.headers = headers.length;
  const isCardDoc = CARD_RE.test(lines.slice(0, 60).map(l => l.text).join(" ")) && !headers.some(h => h.cols.some(c => c.role === "balance"));
  res.meta.kind = opts.kind || (isCardDoc ? "card" : "bank");

  let rows = [];
  if (headers.length) rows = parseWithHeaders(lines, headers, dec, opts, res);
  else rows = parseHeaderless(lines, dec, res);
  if (!rows.length) {
    res.unsupported = {code: "no_table", title: "We couldn't find a transaction table in this PDF.",
      detail: headers.length ? "We found a table heading but no rows under it that start with a date and contain an amount." :
        "We looked for a table heading such as Date / Description / Amount / Balance, and for lines that start with a date and end with an amount, and found neither. This file may not be a bank or card statement, or it uses a layout we don't support yet. Nothing was converted, so you won't get a wrong file."};
    return res;
  }
  // dates
  const parts = rows.map(r => r.dateParts);
  const ord = opts.dateOrder ? {order: opts.dateOrder, sure: true} : chooseOrder(parts);
  res.meta.dateOrder = ord.order; res.meta.dateOrderSure = ord.sure;
  const isoDates = resolveDates(parts, ord.order, period.year, period.endMonth);
  rows.forEach((r, i) => { r.date = isoDates[i]; if (!r.date) r.flags.push("date"); });
  if (!ord.sure) res.issues.push({level: "info", code: "date_order", text: "Every date in this file could be read as month/day or day/month. We picked " + (ord.order === "mdy" ? "month/day (US style)" : "day/month") + ". If the dates look wrong, switch the date order in Advanced view."});

  // amounts & signs
  finalizeSigns(rows, res);
  res.transactions = rows.filter(r => !r.isBalanceRow).map((r, i) => ({
    i, date: r.date, description: r.desc.trim(), amount: round2(r.amount), balance: r.balance == null ? null : round2(r.balance),
    page: r.page, flags: r.flags, raw: r.raw}));
  // opening / closing
  const balRowsOpen = rows.filter(r => r.isBalanceRow === "open");
  const balRowsClose = rows.filter(r => r.isBalanceRow === "close");
  let opening = balRowsOpen.length ? {v: balRowsOpen[0].balanceVal, src: "table row"} : null;
  let closing = balRowsClose.length ? {v: balRowsClose[balRowsClose.length - 1].balanceVal, src: "table row"} : null;
  if (!opening) { const h = findLabeled(lines, OPEN_RE, dec, "first"); if (h) opening = {v: h.v, src: "statement summary"}; }
  if (!closing) { const h = findLabeled(lines, CLOSE_RE, dec, "last"); if (h) closing = {v: h.v, src: "statement summary"}; }
  res.check = reconcile(res.transactions, opening, closing, res.meta.kind);
  res.ok = true;
  return res;
}

function round2(v) { return Math.round(v * 100) / 100; }

function colFor(cell, cols, numeric) {
  let best = null, bd = Infinity;
  const cc = (cell.x0 + cell.x1) / 2;
  for (const c of cols) {
    const isNum = ["debit", "credit", "amount", "balance"].includes(c.role);
    if (numeric !== isNum) continue;
    const hc = (c.x0 + c.x1) / 2;
    const d = Math.min(Math.abs(cell.x1 - c.x1), Math.abs(cc - hc), Math.abs(cell.x0 - c.x0));
    if (d < bd) { bd = d; best = c; }
  }
  return best;
}

function parseWithHeaders(lines, headers, dec, opts, res) {
  const rows = [];
  let cur = null, lastTx = null;
  const map = opts.columnMap || null;
  for (let hi = 0; hi < headers.length; hi++) {
    const h = headers[hi];
    const cols = h.cols.map((c, k) => ({...c, role: map && map[k] ? map[k] : c.role}));
    res.meta.columns = cols.map(c => ({text: c.text, role: c.role}));
    const end = hi + 1 < headers.length ? headers[hi + 1].index : lines.length;
    const dateCol = cols.find(c => c.role === "date");
    const descCol = cols.find(c => c.role === "desc");
    const firstMoneyX = Math.min(...cols.filter(c => ["debit", "credit", "amount", "balance"].includes(c.role)).map(c => c.x0));
    let lastY = h.y, lastPage = h.page;
    let afterHeader = true;
    if (cur) lastTx = cur;
    for (let li = h.index + 1; li < end; li++) {
      const l = lines[li];
      if (l.page !== h.page && rows.length && l.page !== lastPage) { /* new page without header: keep going */ }
      const text = l.text;
      // stop words at bottom of tables
      const mcs = [];
      const tcs = [];
      for (const c0 of splitMoneyTails(l.cells, dec, firstMoneyX)) {
        const c = c0;
        const m = parseMoney(c.text, dec);
        if (m && c.x1 > firstMoneyX - 5) mcs.push({c, m, col: colFor(c, cols, true)});
        else tcs.push(c);
      }
      let datePart = null, descText = [];
      for (const c of tcs) {
        if (!datePart && dateCol && c.x0 < (descCol ? descCol.x0 + 2 : dateCol.x1 + 40)) {
          const sp = splitDatePrefix(c.text);
          if (sp) { datePart = sp.date; if (sp.rest) {
            // a second date (post date) may follow
            const sp2 = splitDatePrefix(sp.rest); descText.push(sp2 && cols.some(cc => cc.role === "date2") ? sp2.rest : sp.rest);
          } continue; }
        }
        // skip post-date column values
        const dc = colFor(c, cols, false);
        if (dc && dc.role === "date2" && splitDatePrefix(c.text)) continue;
        descText.push(c.text);
      }
      const desc = descText.join(" ").trim();
      const isOpen = OPEN_RE.test(desc), isClose = CLOSE_RE.test(desc);
      if (afterHeader && !cur && lastTx) cur = lastTx; // a wrapped description can continue after a page break
      const gapOK = cur && ((l.page === lastPage && (l.y - lastY) < (l.h || 9) * 2.2) || (afterHeader && li === h.index + 1));
      afterHeader = false;
      if ((isOpen || isClose) && mcs.length) {
        const bal = mcs.find(x => x.col && x.col.role === "balance") || mcs[mcs.length - 1];
        rows.push({isBalanceRow: isOpen ? "open" : "close", balanceVal: bal.m.v, desc, flags: [], dateParts: datePart ? dateParts(datePart) : null, page: l.page});
        cur = null; lastY = l.y; lastPage = l.page; continue;
      }
      if (TOTAL_RE.test(desc) && !datePart) { cur = null; continue; }
      if (datePart && mcs.length) {
        cur = newRow(datePart, desc, mcs, l, text);
        rows.push(cur); lastY = l.y; lastPage = l.page; continue;
      }
      if (!datePart && mcs.length && cur && desc && mcs.some(x => x.col && x.col.role !== "balance")) {
        // same-day transaction where the bank prints the date only once
        const r = newRow(null, desc, mcs, l, text); r.dateParts = cur.dateParts; r.datePart = cur.datePart; r.flags.push("date_inherited");
        cur = r; rows.push(r); lastY = l.y; lastPage = l.page; continue;
      }
      if (datePart && !mcs.length && desc) {
        // date + description with amount on following line(s): start pending row
        cur = {pending: true, datePart, dateParts: dateParts(datePart), desc, debit: null, credit: null, amt: null, balance: null, flags: [], page: l.page, raw: text};
        rows.push(cur); lastY = l.y; lastPage = l.page; continue;
      }
      if (!datePart && desc && !mcs.length && gapOK && descCol && l.cells[0].x0 >= descCol.x0 - 15) {
        cur.desc += " " + desc; cur.raw += " | " + text; lastY = l.y; lastPage = l.page; continue;
      }
      if (!datePart && mcs.length && cur && cur.pending && !desc) {
        fillMoney(cur, mcs); cur.pending = false; lastY = l.y; continue;
      }
      if (cur && l.page === lastPage && (l.y - lastY) > (l.h || 9) * 3) { lastTx = cur; cur = null; }
    }
  }
  return rows.filter(r => !r.pending || r.isBalanceRow);
}

// A description that runs close to an amount can be merged into one cell; split the amount back off.
const TAIL_RE = /^(.*?\S)\s*((?:[-+(]?\s?(?:[$£€])?\s?)\d[\d.,]*[.,]\d{2}(?:\)|-|\s?(?:CR|DR|Cr|Dr))?)$/;
function splitMoneyTails(cells, dec, firstMoneyX) {
  const out = [];
  for (const c of cells) {
    let cur = c, guard = 0;
    const tails = [];
    while (cur.x1 > firstMoneyX - 5 && !parseMoney(cur.text, dec) && guard++ < 3) {
      const m = cur.text.match(TAIL_RE);
      if (!m || !parseMoney(m[2], dec)) break;
      const per = (cur.x1 - cur.x0) / Math.max(1, cur.text.length);
      const split = cur.x1 - m[2].length * per;
      tails.unshift({text: m[2], x0: split, x1: cur.x1});
      cur = {text: m[1], x0: cur.x0, x1: split - per};
    }
    out.push(cur, ...tails);
  }
  return out;
}

function newRow(datePart, desc, mcs, l, text) {
  const r = {datePart, dateParts: datePart ? dateParts(datePart) : null, desc, debit: null, credit: null, amt: null, balance: null, flags: [], page: l.page, raw: text};
  fillMoney(r, mcs); return r;
}
function fillMoney(r, mcs) {
  for (const {m, col} of mcs) {
    const role = col ? col.role : "amount";
    if (role === "balance") r.balance = m.v;
    else if (role === "debit") r.debit = (r.debit || 0) + Math.abs(m.v) * (m.signed && m.v > 0 && /CR/i.test("") ? -1 : 1);
    else if (role === "credit") r.credit = (r.credit || 0) + (m.signed && m.v < 0 ? m.v : Math.abs(m.v));
    else { r.amt = m.v; r.amtSigned = m.signed; }
  }
}

function parseHeaderless(lines, dec, res) {
  const rows = [];
  let cur = null, lastY = 0, lastPage = 0;
  for (const l of lines) {
    const first = l.cells[0];
    const sp = first ? splitDatePrefix(first.text) : null;
    const money = [];
    for (let k = l.cells.length - 1; k >= 1 && money.length < 3; k--) { const m = parseMoney(l.cells[k].text, dec); if (m) money.unshift({c: l.cells[k], m}); else break; }
    if (sp && money.length >= 1 && money.length <= 2) {
      const desc = [sp.rest, ...l.cells.slice(1, l.cells.length - money.length).map(c => c.text)].join(" ").trim();
      const isOpen = OPEN_RE.test(desc), isClose = CLOSE_RE.test(desc);
      if (isOpen || isClose) { rows.push({isBalanceRow: isOpen ? "open" : "close", balanceVal: money[money.length - 1].m.v, desc, flags: [], dateParts: dateParts(sp.date), page: l.page}); continue; }
      cur = {datePart: sp.date, dateParts: dateParts(sp.date), desc, debit: null, credit: null, amt: money[0].m.v, amtSigned: money[0].m.signed, balance: money.length === 2 ? money[1].m.v : null, flags: ["no_header"], page: l.page, raw: l.text};
      rows.push(cur); lastY = l.y; lastPage = l.page;
    } else if (cur && !sp && l.page === lastPage && l.y - lastY < (l.h || 9) * 2.2 && !money.length && first && first.x0 > l.cells[0].x0 - 1 && rows.length) {
      // possible wrapped line: only if indented relative to typical date x
      cur.desc += " " + l.text; lastY = l.y;
    } else cur = null;
  }
  if (rows.filter(r => !r.isBalanceRow).length < 2) return [];
  res.issues.push({level: "warn", code: "no_header", text: "We didn't find a table heading, so columns were guessed from the position of numbers on each line. Check the result carefully."});
  return rows;
}

function finalizeSigns(rows, res) {
  const tx = rows.filter(r => !r.isBalanceRow);
  const hasBal = tx.some(r => r.balance != null);
  let inferred = 0, flipped = 0;
  let prevBal = null;
  const firstOpen = rows.find(r => r.isBalanceRow === "open");
  if (firstOpen) prevBal = firstOpen.balanceVal;
  for (const r of rows) {
    if (r.isBalanceRow) { if (r.isBalanceRow === "open") prevBal = r.balanceVal; continue; }
    let a;
    if (r.debit != null || r.credit != null) a = (r.credit || 0) - (r.debit || 0);
    else if (r.amt != null) a = r.amt;
    else a = 0;
    if (r.amt != null && r.debit == null && r.credit == null && !r.amtSigned && hasBal) {
      // unsigned single amount column: the balance column tells us the direction
      if (prevBal != null && r.balance != null) {
        const d = round2(r.balance - prevBal);
        if (Math.abs(d + a) < 0.005) { a = -a; inferred++; } else if (Math.abs(d - a) < 0.005) inferred++;
      }
    }
    if (res.meta.kind === "card" && r.amt != null && r.debit == null && r.credit == null) {
      // card statements print charges as positive numbers; for exports, money out is negative
      r.cardRaw = a; a = -a;
    }
    r.amount = a;
    if (r.balance != null) prevBal = r.balance;
  }
  if (inferred) res.issues.push({level: "info", code: "sign_inferred", text: "The amount column had no + or - signs, so the direction (money in or out) was taken from the change in the running balance."});
}

export function reconcile(txs, opening, closing, kind) {
  const ck = {status: "nocheck", reasons: [], opening, closing, sumIn: 0, sumOut: 0, count: txs.length, rowBreaks: []};
  const sign = kind === "card" ? -1 : 1; // card: balance = amount owed
  for (const t of txs) { if (t.amount >= 0) ck.sumIn += t.amount; else ck.sumOut += t.amount; }
  ck.sumIn = round2(ck.sumIn); ck.sumOut = round2(ck.sumOut);
  const net = round2(ck.sumIn + ck.sumOut);
  // running balance check
  const withBal = txs.filter(t => t.balance != null);
  let prev = opening ? opening.v : null;
  if (withBal.length) {
    for (const t of txs) {
      if (prev != null && t.balance != null) {
        const exp = round2(prev + sign * t.amount);
        if (Math.abs(exp - t.balance) > 0.005) ck.rowBreaks.push({i: t.i, expected: exp, printed: t.balance, diff: round2(t.balance - exp)});
      }
      if (t.balance != null) prev = t.balance; else if (prev != null) prev = round2(prev + sign * t.amount);
    }
    if (!opening) {
      const f = txs.find(t => t.balance != null);
      ck.derivedOpening = round2(f.balance - sign * txs.slice(0, txs.indexOf(f) + 1).reduce((s, t) => s + t.amount, 0));
    }
  }
  if (opening && closing) {
    ck.expectedClosing = round2(opening.v + sign * net);
    ck.diff = round2(closing.v - ck.expectedClosing);
    if (Math.abs(ck.diff) < 0.005 && !ck.rowBreaks.length) { ck.status = "pass"; ck.reasons.push("Opening balance + money in − money out equals the closing balance printed on the statement, to the cent."); if (withBal.length) ck.reasons.push("Every row also matches the running balance column."); }
    else {
      ck.status = "fail";
      if (Math.abs(ck.diff) >= 0.005) ck.reasons.push("The rows we read add up to " + fmt(ck.expectedClosing) + ", but the statement says the closing balance is " + fmt(closing.v) + " (difference " + fmt(ck.diff) + ").");
      const hint = explainDiff(ck.diff, txs, sign);
      if (hint) ck.reasons.push(hint);
      if (ck.rowBreaks.length) ck.reasons.push("The running balance stops matching at row " + (ck.rowBreaks[0].i + 1) + " (expected " + fmt(ck.rowBreaks[0].expected) + ", statement shows " + fmt(ck.rowBreaks[0].printed) + "). Look at that row and the one just above it.");
    }
  } else if (withBal.length) {
    if (!ck.rowBreaks.length) { ck.status = "partial"; ck.reasons.push("Every row matches the running balance column, but we couldn't find the opening and closing balance printed on the statement, so the first and last rows can't be fully proven. Compare the first and last balance with your statement."); }
    else { ck.status = "fail"; ck.reasons.push("The running balance stops matching at row " + (ck.rowBreaks[0].i + 1) + " (expected " + fmt(ck.rowBreaks[0].expected) + ", statement shows " + fmt(ck.rowBreaks[0].printed) + ")."); }
  } else {
    ck.reasons.push("This statement shows no running balance and we couldn't find both an opening and a closing balance, so the totals can't be checked. Compare the totals below with your statement.");
  }
  return ck;
}
function explainDiff(diff, txs, sign) {
  if (Math.abs(diff) < 0.005) return null;
  const d = Math.abs(diff);
  const same = txs.find(t => Math.abs(Math.abs(t.amount) - d) < 0.005);
  if (same) return "The difference equals the amount on row " + (same.i + 1) + " (" + fmt(same.amount) + "). A row with that amount may be missing, duplicated, or on a page that wasn't read.";
  const dbl = txs.find(t => Math.abs(Math.abs(t.amount) * 2 - d) < 0.005);
  if (dbl) return "The difference is exactly twice the amount on row " + (dbl.i + 1) + ", which usually means that row's money in/out direction is reversed.";
  return "No single row we read explains it. Look on your statement for a transaction of " + fmt(d) + " (or several adding up to it) that isn't in the table below — for example on a page with a different layout, or a fee or interest line printed outside the table.";
}
export function fmt(v) { const s = Math.abs(v).toLocaleString("en-US", {minimumFractionDigits: 2, maximumFractionDigits: 2}); return (v < 0 ? "−" : "") + s; }
