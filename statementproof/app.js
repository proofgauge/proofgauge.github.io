// StatementProof app UI. Everything runs in this browser tab. (c) proofgauge. All rights reserved.
import * as pdfjsLib from "./vendor/pdfjs/pdf.min.js";
import { analyze, reconcile, fmt } from "./engine.js";
import { toCSV, toXLSX, toOFX, reportCSV, applyRules } from "./exporters.js";
import * as lic from "./license.js";

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL("./vendor/pdfjs/pdf.worker.min.js", import.meta.url).href;
const FREE_PAGES = 3;
const $ = (s, el = document) => el.querySelector(s);
const h = (tag, attrs = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === "class") e.className = v; else if (k.startsWith("on")) e.addEventListener(k.slice(2), v); else if (k === "text") e.textContent = v; else e.setAttribute(k, v === true ? "" : v);
  }
  for (const k of kids.flat()) if (k != null && k !== false) e.append(k.nodeType ? k : document.createTextNode(String(k)));
  return e;
};
const S = {files: [], active: 0, view: localStorage.getItem("statementproof.view") || "simple", pro: false, licenseDisplay: null,
  exp: {format: "csv", preset: "standard", dateFormat: "iso", account: "", bid: "3000"}, rules: localStorage.getItem("statementproof.rules") || ""};

// ---------- privacy meter ----------
function externalRequests() {
  return performance.getEntriesByType("resource").filter(e => { try { return new URL(e.name).origin !== location.origin; } catch { return false; } });
}
function updateMeter(extra) {
  const n = externalRequests().length;
  const m = $("#meter");
  if (m) m.textContent = extra || ("Requests to other servers since this page opened: " + n + (n ? " (license check only)" : ""));
  const pm = $("#privacy-live"); if (pm) pm.textContent = String(n);
}

// ---------- PDF reading ----------
async function readPdf(file, password) {
  const data = new Uint8Array(await file.arrayBuffer());
  const doc = await pdfjsLib.getDocument({data, password, isEvalSupported: false, disableFontFace: true, useSystemFonts: false,
    cMapUrl: new URL("./vendor/pdfjs/cmaps/", import.meta.url).href, cMapPacked: true,
    standardFontDataUrl: new URL("./vendor/pdfjs/standard_fonts/", import.meta.url).href, verbosity: 0}).promise;
  const pages = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p); const vp = page.getViewport({scale: 1});
    const tc = await page.getTextContent();
    pages.push({width: vp.width, height: vp.height, items: tc.items.filter(it => "str" in it).map(it => {
      const tx = pdfjsLib.Util.transform(vp.transform, it.transform);
      return {s: it.str, x: tx[4], y: tx[5], w: it.width, h: it.height || Math.hypot(tx[2], tx[3])};
    })});
    setProgress("Reading page " + p + " of " + doc.numPages + "…", p / doc.numPages);
  }
  await doc.destroy();
  return pages;
}
function setProgress(text, frac) {
  const p = $("#progress"); p.hidden = false;
  $("#progress-text").textContent = text; $("#progress-bar").style.width = Math.round((frac || 0) * 100) + "%";
}

function layoutFixes() { try { return JSON.parse(localStorage.getItem("statementproof.layouts") || "{}"); } catch { return {}; } }
function sigOf(res) { return (res.meta.columns || []).map(c => c.text.toLowerCase()).join("|"); }

async function processFile(f) {
  f.status = "reading"; render();
  try {
    f.pagesData = await readPdf(f.file, f.password);
    f.pageCount = f.pagesData.length;
    runAnalysis(f, true);
  } catch (e) {
    if (e && e.name === "PasswordException") { f.status = "password"; f.passwordWrong = !!f.password; }
    else { f.status = "error"; f.error = e && e.name === "InvalidPDFException" ? "invalid" : "read"; console.warn(e); }
  }
  render();
}
function runAnalysis(f, useSaved) {
  const res0 = analyze(f.pagesData, f.opts || {});
  if (useSaved && S.pro && res0.ok) {
    const fix = layoutFixes()[sigOf(res0)];
    if (fix) { f.opts = {...fix}; f.savedFixApplied = true; f.res = analyze(f.pagesData, f.opts); }
    else f.res = res0;
  } else f.res = res0;
  f.rows = f.res.ok ? f.res.transactions.map(t => ({...t})) : [];
  f.status = f.res.ok ? "done" : "unsupported";
}
function recheck(f) {
  const r = f.res;
  r.check = reconcile(f.rows.map((t, i) => ({...t, i})), r.check.opening, r.check.closing, r.meta.kind);
}

// ---------- files in ----------
async function addFiles(list) {
  const pdfs = [...list].filter(x => /\.pdf$/i.test(x.name) || x.type === "application/pdf");
  const others = [...list].length - pdfs.length;
  if (!pdfs.length) { toast(others ? "That isn't a PDF file. StatementProof reads PDF statements." : "No file selected."); return; }
  let take = pdfs;
  if (!S.pro && pdfs.length > 1) { take = pdfs.slice(0, 1); toast("The free version converts one statement at a time. Pro converts several at once and merges them."); }
  S.files = take.map(file => ({file, name: file.name, status: "queued", opts: {}}));
  S.active = 0;
  $("#drop").hidden = true;
  const before = externalRequests().length;
  S.busy = true;
  for (const f of S.files) await processFile(f);
  S.busy = false;
  $("#progress").hidden = true;
  const after = externalRequests().length;
  S.lastConversionRequests = after - before;
  render();
  updateMeter();
  $("#app").scrollIntoView({behavior: "smooth", block: "start"});
}
async function loadSample(name) {
  const r = await fetch(new URL("./samples/" + name, import.meta.url));
  const b = await r.blob();
  await addFiles([new File([b], name, {type: "application/pdf"})]);
}

// ---------- rendering ----------
const STATUS = {
  pass: {cls: "pass", icon: "✓", title: "Balance check passed", sub: "Every transaction is accounted for."},
  partial: {cls: "partial", icon: "≈", title: "Rows check out — totals not fully proven", sub: "Compare the first and last balance with your statement."},
  fail: {cls: "fail", icon: "!", title: "Balance check failed — don't import yet", sub: "Something doesn't add up. The reasons are below."},
  nocheck: {cls: "nocheck", icon: "?", title: "Can't check this statement", sub: "Compare the totals with your statement before importing."},
};
function render() {
  const out = $("#result"); out.innerHTML = "";
  $("#plan").textContent = S.pro ? "Pro" : "Free";
  $("#plan").className = "plan " + (S.pro ? "pro" : "free");
  document.querySelectorAll("[data-view]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.view === S.view)));
  if (!S.files.length) { out.hidden = true; $("#drop").hidden = false; return; }
  out.hidden = false;
  if (S.files.length > 1) {
    out.append(h("div", {class: "filetabs", role: "tablist"}, S.files.map((f, i) => h("button", {class: "filetab" + (i === S.active ? " on" : ""), role: "tab", "aria-selected": String(i === S.active), onclick: () => { S.active = i; render(); }},
      h("span", {class: "dot " + (f.res && f.res.check ? f.res.check.status : f.status)}), f.name))));
  }
  const f = S.files[S.active];
  out.append(h("div", {class: "filebar"},
    h("div", {}, h("strong", {}, f.name), f.pageCount ? h("span", {class: "muted"}, " · " + f.pageCount + " page" + (f.pageCount > 1 ? "s" : "") + (f.res && f.res.ok ? " · " + (f.res.meta.kind === "card" ? "credit card statement" : "bank statement") : "")) : null),
    h("button", {class: "btn ghost", onclick: reset}, "Convert another statement")));
  if (f.status === "reading" || f.status === "queued") { out.append(h("p", {class: "muted"}, "Reading…")); return; }
  if (f.status === "password") return out.append(passwordCard(f));
  if (f.status === "error") return out.append(problemCard(f.error === "invalid" ? "This file isn't a valid PDF." : "We couldn't open this PDF.",
    f.error === "invalid" ? "The file may be damaged or not really a PDF (for example a web page saved with a .pdf name). Download the statement again from your bank's website." : "The file may be damaged. Download it again from your bank and try that copy.", "#help-open"));
  if (f.status === "unsupported") return out.append(problemCard(f.res.unsupported.title, f.res.unsupported.detail, f.res.unsupported.code === "no_text" ? "#help-scanned" : "#help-layout"));
  const ck = f.res.check, st = STATUS[ck.status];
  out.append(h("section", {class: "check " + st.cls, "aria-live": "polite"},
    h("div", {class: "check-icon", "aria-hidden": "true"}, st.icon),
    h("div", {}, h("h3", {}, st.title), h("p", {class: "check-sub"}, st.sub), h("ul", {}, ck.reasons.map(r => h("li", {}, r))),
      f.savedFixApplied ? h("p", {class: "muted small"}, "Your saved layout fix for this bank was applied.") : null)));
  const kindCard = f.res.meta.kind === "card";
  const tiles = [
    ["Opening balance", ck.opening ? fmt(ck.opening.v) : (ck.derivedOpening != null ? fmt(ck.derivedOpening) + "*" : "not found")],
    [kindCard ? "Payments & credits" : "Money in", fmt(ck.sumIn)],
    [kindCard ? "Charges" : "Money out", fmt(-ck.sumOut)],
    ["Closing balance (statement)", ck.closing ? fmt(ck.closing.v) : "not found"],
    ["Closing balance (our total)", ck.expectedClosing != null ? fmt(ck.expectedClosing) : "—"],
    ["Transactions", String(f.rows.length)],
  ];
  out.append(h("div", {class: "tiles"}, tiles.map(([k, v], i) => h("div", {class: "tile" + (ck.status === "fail" && (i === 3 || i === 4) ? " bad" : "") + (ck.status === "pass" && (i === 3 || i === 4) ? " good" : "")}, h("span", {}, k), h("b", {}, v)))));
  if (ck.derivedOpening != null && !ck.opening) out.append(h("p", {class: "muted small"}, "* Worked out from the first running balance, because no opening balance was printed."));
  if (f.res.issues.length) out.append(h("ul", {class: "issues"}, f.res.issues.map(i => h("li", {class: i.level}, i.text))));
  if (S.lastConversionRequests === 0) out.append(h("p", {class: "proof"}, h("span", {"aria-hidden": "true"}, "🔒 "), "Converted on this device. Requests to other servers during conversion: 0."));
  out.append(exportPanel());
  if (S.view === "advanced") out.append(advancedPanel(f));
  out.append(tableView(f));
}
function reset() { S.files = []; $("#progress").hidden = true; render(); $("#file").value = ""; }
function problemCard(title, detail, helpHref) {
  return h("section", {class: "problem", role: "alert"}, h("h3", {}, title), h("p", {}, detail),
    h("p", {}, "Nothing was converted, so you won't get a wrong file. ", h("a", {href: helpHref}, "What can I do?")),
    h("div", {class: "row"}, h("button", {class: "btn", onclick: () => { reset(); $("#file").click(); }}, "Try another PDF"), h("button", {class: "btn ghost", onclick: () => { reset(); loadSample("sample-bank-statement.pdf"); }}, "Try the sample statement")));
}
function passwordCard(f) {
  const inp = h("input", {type: "password", id: "pdfpw", autocomplete: "off", "aria-label": "PDF password"});
  return h("section", {class: "problem neutral"}, h("h3", {}, "This PDF is password-protected"),
    h("p", {}, "Some banks lock statement PDFs with a password (often part of your date of birth or account number — check the email the bank sent). The password is used only inside this tab to open the file. It is never stored or sent."),
    f.passwordWrong ? h("p", {class: "err"}, "That password didn't work. Try again.") : null,
    h("form", {class: "row", onsubmit: async e => { e.preventDefault(); f.password = inp.value; await processFile(f); $("#progress").hidden = true; render(); }}, inp, h("button", {class: "btn"}, "Open")));
}
function allRows(withSource) {
  const ok = S.files.filter(f => f.status === "done");
  let rows = ok.flatMap(f => f.rows.map(r => ({...r, source: f.name})));
  if (S.pro && S.rules.trim()) rows = applyRules(rows, S.rules);
  return rows;
}
function locked(f) { return !S.pro && f.pageCount > FREE_PAGES; }
function exportPanel() {
  const f = S.files[S.active];
  const fmts = [["csv", "CSV (.csv)"], ["xlsx", "Excel (.xlsx)"], ["qbo", "QuickBooks (.qbo)"], ["ofx", "OFX (.ofx)"]];
  const hints = {csv: "Opens in Excel, Google Sheets and Numbers. Imports into QuickBooks Online, Xero, Wave and most apps.", xlsx: "An Excel workbook with your transactions and a “Balance check” sheet.", qbo: "QuickBooks Web Connect file for QuickBooks Desktop and Online.", ofx: "Standard bank file for Xero, Quicken, Wave, GnuCash and most accounting apps."};
  const sel = h("select", {id: "fmt", "aria-label": "File type", onchange: e => { S.exp.format = e.target.value; render(); }},
    fmts.map(([v, t]) => h("option", {value: v, selected: S.exp.format === v}, t + (v !== "csv" && !S.pro ? "  — Pro" : ""))));
  const df = h("select", {id: "datefmt", "aria-label": "Date format", onchange: e => { S.exp.dateFormat = e.target.value; }},
    [["iso", "2026-01-31"], ["mdy", "01/31/2026 (US)"], ["dmy", "31/01/2026 (UK/EU)"]].map(([v, t]) => h("option", {value: v, selected: S.exp.dateFormat === v}, t)));
  const preset = h("select", {id: "preset", "aria-label": "Column layout", onchange: e => { S.exp.preset = e.target.value; }},
    [["standard", "Standard (all columns)"], ["qbo3", "QuickBooks Online, 3 columns"], ["qbo4", "QuickBooks Online, 4 columns"], ["xero", "Xero"]].map(([v, t]) => h("option", {value: v, selected: S.exp.preset === v}, t)));
  const isLocked = (S.exp.format !== "csv" && !S.pro) || locked(f) || (S.files.length > 1 && !S.pro);
  const warnFail = f.res.check.status === "fail";
  if (S.busy) return h("section", {class: "export"}, h("h3", {}, "Download"), h("p", {class: "muted"}, "Converting " + S.files.length + " statements… the download appears when all are done."));
  const btn = h("button", {class: "btn big" + (isLocked ? " locked" : ""), id: "download", onclick: () => isLocked ? openUpgrade(lockReason(f)) : download()},
    isLocked ? "🔒 Unlock with Pro" : "Download " + (S.exp.format === "xlsx" ? "Excel" : S.exp.format.toUpperCase()) + (S.files.length > 1 ? " (all " + S.files.filter(x => x.status === "done").length + " files merged)" : "") + (warnFail ? " anyway" : ""));
  const extra = [];
  if (S.exp.format === "csv") extra.push(h("label", {}, "Columns", preset));
  if (S.exp.format === "qbo" || S.exp.format === "ofx") extra.push(h("label", {}, "Account number (optional, last 4 is fine)", h("input", {id: "acct", value: S.exp.account, maxlength: 22, oninput: e => { S.exp.account = e.target.value; }})));
  if (S.exp.format === "qbo") extra.push(h("label", {}, "QuickBooks bank ID ", h("a", {href: "#faq-qbo"}, "(what's this?)"), h("input", {id: "bid", value: S.exp.bid, maxlength: 10, oninput: e => { S.exp.bid = e.target.value.replace(/\D/g, ""); }})));
  return h("section", {class: "export"},
    h("h3", {}, "Download"),
    h("div", {class: "export-grid"}, h("label", {}, "File type", sel, h("span", {class: "hint"}, hints[S.exp.format])), S.exp.format !== "qbo" && S.exp.format !== "ofx" ? h("label", {}, "Date format", df) : null, ...extra),
    (S.exp.format === "qbo" || S.exp.format === "ofx") && S.files.length > 1 ? h("p", {class: "muted small"}, "All files are merged into one account in this file. Merge statements from the same account only.") : null,
    locked(f) ? h("p", {class: "note"}, "This statement has " + f.pageCount + " pages. The free version downloads statements up to " + FREE_PAGES + " pages; the balance check above still ran on every page. Pro has no page limit.") : null,
    warnFail ? h("p", {class: "note warn"}, "The balance check failed. Fix the rows in Advanced view first, or check the file carefully after downloading.") : null,
    h("div", {class: "row"}, btn, S.pro ? h("button", {class: "btn ghost", onclick: () => save(new Blob([reportCSV(S.files.filter(x => x.status === "done").map(x => ({name: x.name, pages: x.pageCount, check: x.res.check})))], {type: "text/csv"}), "balance-check-report.csv")}, "Balance check report (CSV)") : null));
}
function lockReason(f) {
  if (S.files.length > 1) return "Converting several statements at once is a Pro feature.";
  if (locked(f)) return "This statement has " + f.pageCount + " pages. Free downloads are limited to " + FREE_PAGES + " pages per statement.";
  return ({xlsx: "Excel", qbo: "QuickBooks (.qbo)", ofx: "OFX"})[S.exp.format] + " downloads are part of Pro.";
}
function baseName() { const f = S.files[0]; return (S.files.length > 1 ? "statements-merged" : f.name.replace(/\.pdf$/i, "")).replace(/[^\w.\- ]+/g, "_"); }
function download() {
  const rows = allRows();
  const f = S.files[S.active];
  const cats = S.pro && S.rules.trim() !== "";
  const multi = S.files.length > 1;
  if (S.exp.format === "csv") return save(new Blob([toCSV(rows, {preset: S.exp.preset, dateFormat: S.exp.dateFormat, categories: cats, withSource: multi})], {type: "text/csv;charset=utf-8"}), baseName() + ".csv");
  if (S.exp.format === "xlsx") return save(toXLSX(rows, S.files.filter(x => x.status === "done").map(x => ({name: x.name, pages: x.pageCount, check: x.res.check})), {categories: cats, withSource: multi}), baseName() + ".xlsx");
  const last = S.files.filter(x => x.status === "done").slice(-1)[0];
  const o = {kind: f.res.meta.kind, account: S.exp.account, closing: last && last.res.check.closing ? last.res.check.closing.v : null, currency: guessCurrency(f)};
  if (S.exp.format === "qbo") return save(new Blob([toOFX(rows, {...o, qbo: true, bid: S.exp.bid || "3000"})], {type: "application/vnd.intu.qbo"}), baseName() + ".qbo");
  return save(new Blob([toOFX(rows, o)], {type: "application/x-ofx"}), baseName() + ".ofx");
}
function guessCurrency(f) { const t = f.pagesData.slice(0, 1).flatMap(p => p.items.map(i => i.s)).join(" "); if (/£|\bGBP\b/.test(t)) return "GBP"; if (/€|\bEUR\b/.test(t)) return "EUR"; if (/\bCAD\b|C\$/.test(t)) return "CAD"; if (/\bAUD\b|A\$/.test(t)) return "AUD"; return "USD"; }
function save(blob, name) {
  const a = h("a", {href: URL.createObjectURL(blob), download: name}); document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000); toast("Saved " + name + " to your Downloads.");
}
function advancedPanel(f) {
  const cols = f.res.meta.columns || [];
  const roles = [["date", "Date"], ["date2", "Second date (ignored)"], ["desc", "Description"], ["debit", "Money out"], ["credit", "Money in"], ["amount", "Amount (+/−)"], ["balance", "Balance"], ["other", "Ignore"]];
  const map = (f.opts.columnMap || cols.map(c => c.role));
  const colSel = cols.length ? h("div", {class: "colmap"}, cols.map((c, k) => h("label", {}, "“" + c.text + "”", h("select", {"aria-label": "Column " + c.text, onchange: e => { const m = [...map]; m[k] = e.target.value; f.opts.columnMap = m; f.dirtyFix = true; runAnalysis(f); render(); }},
    roles.map(([v, t]) => h("option", {value: v, selected: (map[k] || "other") === v}, t)))))) : h("p", {class: "muted small"}, "No table heading was found; columns were guessed from number positions.");
  const pick = (label, key, options, cur) => h("label", {}, label, h("select", {onchange: e => { f.opts[key] = e.target.value || undefined; f.dirtyFix = true; runAnalysis(f); render(); }}, options.map(([v, t]) => h("option", {value: v, selected: (cur || "") === v}, t))));
  return h("section", {class: "advanced"},
    h("h3", {}, "Fix the reading"),
    h("p", {class: "muted small"}, "Change these if the dates, signs or columns look wrong. The balance check re-runs instantly."),
    h("div", {class: "export-grid"},
      pick("Date order", "dateOrder", [["", "Auto (" + (f.res.meta.dateOrder === "dmy" ? "day/month" : "month/day") + ")"], ["mdy", "Month/day (US)"], ["dmy", "Day/month (UK/EU)"]], f.opts.dateOrder),
      pick("Statement type", "kind", [["", "Auto (" + (f.res.meta.kind === "card" ? "credit card" : "bank account") + ")"], ["bank", "Bank account"], ["card", "Credit card"]], f.opts.kind),
      pick("Number style", "decimal", [["", "Auto (" + (f.res.meta.decimal === "comma" ? "1.234,56" : "1,234.56") + ")"], ["dot", "1,234.56"], ["comma", "1.234,56"]], f.opts.decimal)),
    h("h4", {}, "Columns"), colSel,
    h("div", {class: "row"}, h("button", {class: "btn ghost", disabled: !f.dirtyFix, onclick: () => { if (!S.pro) return openUpgrade("Saving layout fixes for a bank is part of Pro."); const all = layoutFixes(); all[sigOf(f.res)] = f.opts; localStorage.setItem("statementproof.layouts", JSON.stringify(all)); f.dirtyFix = false; toast("Saved on this device. Statements with the same layout will use this fix."); render(); }}, (S.pro ? "" : "🔒 ") + "Remember this fix for this bank"),
      h("button", {class: "btn ghost", onclick: () => { f.opts = {}; f.dirtyFix = false; runAnalysis(f); render(); }}, "Undo all fixes")),
    h("h4", {}, "Category rules ", S.pro ? null : h("span", {class: "pill"}, "Pro")),
    h("p", {class: "muted small"}, "One rule per line: text in the description => category. Example: ", h("code", {}, "payroll => Income")),
    h("textarea", {id: "rules", rows: 4, disabled: !S.pro, placeholder: "payroll => Income\ncoffee => Meals\nrent => Rent", oninput: e => { S.rules = e.target.value; localStorage.setItem("statementproof.rules", S.rules); }}, S.rules),
    h("p", {class: "muted small"}, "Edit any cell in the table below. Click × to remove a row that isn't a transaction."));
}
function tableView(f) {
  const adv = S.view === "advanced";
  const lim = locked(f) ? 25 : (f.showAll ? Infinity : 200);
  const rows = f.rows.slice(0, lim);
  const breaks = new Set((f.res.check.rowBreaks || []).map(b => b.i));
  const tbl = h("table", {class: "tx"},
    h("thead", {}, h("tr", {}, h("th", {}, "#"), h("th", {}, "Date"), h("th", {}, "Description"), h("th", {class: "num"}, "Amount"), h("th", {class: "num"}, "Balance"), adv ? h("th", {}, h("span", {class: "sr"}, "Remove")) : null)),
    h("tbody", {}, rows.map((r, i) => h("tr", {class: (breaks.has(i) ? "brk " : "") + (r.flags && r.flags.includes("date") ? "warnrow" : "")},
      h("td", {class: "muted"}, String(i + 1)),
      cell(f, r, "date", r.date || "?", adv),
      cell(f, r, "description", r.description, adv),
      cell(f, r, "amount", (r.amount < 0 ? "−" : "+") + fmt(Math.abs(r.amount)).replace("−", ""), adv, r.amount < 0 ? "num out" : "num in"),
      h("td", {class: "num muted"}, r.balance == null ? "" : fmt(r.balance)),
      adv ? h("td", {}, h("button", {class: "x", title: "Remove this row", "aria-label": "Remove row " + (i + 1), onclick: () => { f.rows.splice(i, 1); recheck(f); render(); }}, "×")) : null))));
  return h("section", {class: "tablewrap"},
    h("div", {class: "tablehead"}, h("h3", {}, "Transactions"), h("span", {class: "muted small"}, adv ? "Click a cell to edit it." : "Switch to Advanced view to edit.")),
    h("div", {class: "scroll"}, tbl),
    f.rows.length > rows.length ? (locked(f) ? h("p", {class: "note"}, "Showing the first 25 of " + f.rows.length + " rows. Pro shows and downloads every row.") : h("button", {class: "btn ghost", onclick: () => { f.showAll = true; render(); }}, "Show all " + f.rows.length + " rows")) : null);
}
function cell(f, r, key, text, editable, cls) {
  const td = h("td", {class: cls || ""}, text);
  if (!editable) return td;
  td.contentEditable = "true"; td.spellcheck = false; td.setAttribute("aria-label", "Edit " + key);
  td.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); td.blur(); } });
  td.addEventListener("blur", () => {
    const v = td.textContent.trim();
    if (key === "amount") { const n = Number(v.replace(/[−–]/g, "-").replace(/[^\d.\-]/g, "")); if (!isNaN(n) && v !== "") r.amount = Math.round(n * 100) / 100; }
    else if (key === "date") { if (/^\d{4}-\d{2}-\d{2}$/.test(v)) r.date = v; else toast("Type dates as YYYY-MM-DD, for example 2026-01-31."); }
    else r.description = v;
    recheck(f); render();
  });
  return td;
}

// ---------- license / upgrade ----------
function openUpgrade(reason) {
  $("#up-reason").textContent = reason || "";
  $("#upgrade").showModal();
}
function openLicense() { $("#lic-msg").textContent = ""; $("#license").showModal(); setTimeout(() => $("#lic-key").focus(), 50); }
async function submitLicense(e) {
  e.preventDefault();
  const key = $("#lic-key").value.trim(), msg = $("#lic-msg");
  msg.className = "muted"; msg.textContent = "Checking with Polar (sends only your key)…";
  const v = await lic.activate(key);
  updateMeter();
  if (v.ok) { S.pro = true; S.licenseDisplay = v.display; msg.className = "ok"; msg.textContent = "Pro is unlocked on this browser. Thank you!"; syncLicenseUI(); render(); setTimeout(() => $("#license").close(), 1200); }
  else { msg.className = "err"; msg.textContent = lic.REASONS[v.reason] || lic.REASONS.server; }
}
function syncLicenseUI() {
  $("#plan").textContent = S.pro ? "Pro" : "Free";
  $("#lic-state").textContent = S.pro ? "Pro is active on this browser (key " + (S.licenseDisplay || "saved") + ")." : "No license key on this browser.";
  $("#lic-remove").hidden = !S.pro;
  document.documentElement.classList.toggle("is-pro", S.pro);
}
function toast(t) { const el = $("#toast"); el.textContent = t; el.hidden = false; clearTimeout(toast._t); toast._t = setTimeout(() => el.hidden = true, 5000); }

// ---------- wiring ----------
function init() {
  const drop = $("#drop"), file = $("#file");
  $("#choose").addEventListener("click", () => file.click());
  file.addEventListener("change", () => file.files.length && addFiles(file.files));
  document.querySelectorAll("[data-sample]").forEach(b => b.addEventListener("click", e => { e.preventDefault(); reset(); $("#app").scrollIntoView({behavior: "smooth"}); loadSample(b.dataset.sample); }));
  ["dragenter", "dragover"].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.add("over"); }));
  ["dragleave", "drop"].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.remove("over"); }));
  drop.addEventListener("drop", e => e.dataTransfer.files.length && addFiles(e.dataTransfer.files));
  window.addEventListener("dragover", e => e.preventDefault()); window.addEventListener("drop", e => { e.preventDefault(); if (!drop.hidden && !drop.contains(e.target) && e.dataTransfer.files.length) addFiles(e.dataTransfer.files); });
  document.querySelectorAll("[data-view]").forEach(b => b.addEventListener("click", () => { S.view = b.dataset.view; localStorage.setItem("statementproof.view", S.view); render(); }));
  document.querySelectorAll("[data-open-license]").forEach(b => b.addEventListener("click", e => { e.preventDefault(); if ($("#upgrade").open) $("#upgrade").close(); openLicense(); }));
  document.querySelectorAll("dialog [data-close]").forEach(b => b.addEventListener("click", () => b.closest("dialog").close()));
  $("#lic-form").addEventListener("submit", submitLicense);
  $("#lic-remove").addEventListener("click", () => { lic.forget(); S.pro = false; syncLicenseUI(); render(); $("#lic-msg").textContent = "Removed from this browser."; });
  render(); updateMeter();
  lic.status().then(s => { S.pro = !!s.pro; S.licenseDisplay = s.display; if (s.note === "offline") toast("Pro: couldn't re-check your key (offline). Still active for now."); else if (!s.pro && s.note && s.note !== "recheck_failed") toast("Your Pro key is no longer active (for example, a yearly plan ended). The free version still works."); syncLicenseUI(); render(); updateMeter(); });
  if (new URLSearchParams(location.search).has("purchased")) setTimeout(() => { openLicense(); $("#lic-msg").className = "ok"; $("#lic-msg").textContent = "Thanks for buying Pro! Paste the license key from your receipt email (or Polar customer portal)."; }, 400);
  if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("./sw.js").catch(() => {});
  // preload the PDF worker so conversion works offline once the page has loaded
  fetch(pdfjsLib.GlobalWorkerOptions.workerSrc).catch(() => {});
  window.addEventListener("online", () => updateMeter()); window.addEventListener("offline", () => updateMeter("You're offline. Conversion still works — nothing needs the internet."));
}
init();
