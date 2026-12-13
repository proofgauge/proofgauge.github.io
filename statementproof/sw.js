// StatementProof service worker: keeps a copy of the app so it opens offline. It never touches your files.
const V = "statementproof-v1";
const CORE = ["./", "./index.html", "./app.css", "./app.js", "./engine.js", "./exporters.js", "./license.js", "./vendor/pdfjs/pdf.min.js", "./vendor/pdfjs/pdf.worker.min.js", "./img/icon.svg", "./samples/sample-bank-statement.pdf", "./samples/sample-missing-row.pdf"];
self.addEventListener("install", e => { e.waitUntil(caches.open(V).then(c => c.addAll(CORE)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("statementproof-") && k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin || !u.pathname.includes("/statementproof/")) return;
  // network first (fresh updates), cache as fallback (offline)
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const cp = r.clone(); caches.open(V).then(c => c.put(e.request, cp)); } return r; }).catch(() => caches.match(e.request, {ignoreSearch: true})));
});
