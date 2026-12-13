// StatementProof license check. Sends only your license key to Polar's public validation endpoint.
// Nothing else (no statement data) is ever sent. (c) proofgauge. All rights reserved.
export const ORG_ID = "c0de7b8f-0913-490c-bd82-ee6791f7f547";
export const BENEFIT_ID = "4392fe3b-ae78-454e-b307-c598169eea44";
const KEY = "statementproof.license";
const RECHECK_MS = 7 * 864e5, GRACE_MS = 30 * 864e5;
export function stored() { try { return JSON.parse(localStorage.getItem(KEY) || "null"); } catch { return null; } }
export function forget() { localStorage.removeItem(KEY); }
export async function validate(key) {
  key = String(key || "").trim();
  if (!/^[A-Za-z0-9-]{8,80}$/.test(key)) return {ok: false, reason: "format"};
  let r;
  try {
    r = await fetch("https://api.polar.sh/v1/customer-portal/license-keys/validate", {method: "POST", headers: {"Content-Type": "application/json"},
      body: JSON.stringify({key, organization_id: ORG_ID, benefit_id: BENEFIT_ID}), cache: "no-store", credentials: "omit", referrerPolicy: "no-referrer"});
  } catch (e) { return {ok: false, reason: "network"}; }
  if (r.status === 404) return {ok: false, reason: "not_found"};
  if (r.status === 429) return {ok: false, reason: "busy"};
  if (!r.ok) return {ok: false, reason: "server", status: r.status};
  const j = await r.json();
  if (j.status !== "granted") return {ok: false, reason: j.status || "revoked"};
  if (j.expires_at && Date.parse(j.expires_at) < Date.now()) return {ok: false, reason: "expired"};
  return {ok: true, expires: j.expires_at || null, display: j.display_key || ("****" + key.slice(-6))};
}
export async function activate(key) {
  const v = await validate(key);
  if (v.ok) localStorage.setItem(KEY, JSON.stringify({key: key.trim(), checkedAt: Date.now(), expires: v.expires, display: v.display}));
  return v;
}
// Returns {pro, display, note}. Re-checks at most every 7 days; offline grace of 30 days.
export async function status() {
  const s = stored();
  if (!s) return {pro: false};
  const age = Date.now() - (s.checkedAt || 0);
  if (age < RECHECK_MS) return {pro: true, display: s.display};
  const v = await validate(s.key);
  if (v.ok) { s.checkedAt = Date.now(); s.expires = v.expires; localStorage.setItem(KEY, JSON.stringify(s)); return {pro: true, display: s.display}; }
  if ((v.reason === "network" || v.reason === "busy" || v.reason === "server") && age < GRACE_MS) return {pro: true, display: s.display, note: "offline"};
  if (v.reason === "network" || v.reason === "busy" || v.reason === "server") return {pro: false, note: "recheck_failed"};
  forget(); return {pro: false, note: v.reason};
}
export const REASONS = {
  format: "That doesn't look like a license key. It starts with STATEMENTPROOF- and has letters, numbers and dashes. Copy it again from your receipt email or your Polar customer portal.",
  not_found: "We couldn't find an active key matching that. Check that you copied the whole key with no extra spaces (keys from other proofgauge products won't work here). If you had the yearly plan, it may have ended — you can renew from the Pricing section.",
  network: "We couldn't reach the license server. Check your internet connection and try again. (Conversion itself works offline.)",
  busy: "The license server is busy. Wait a minute and try again.",
  server: "The license server had a problem. Try again in a few minutes.",
  revoked: "This key is no longer active. For yearly plans this usually means the subscription ended or a payment failed. You can renew or buy again from the Pricing section.",
  disabled: "This key has been disabled. If you think this is a mistake, open your Polar customer portal to check your order.",
  expired: "This key has expired. Renew or buy again from the Pricing section.",
};
