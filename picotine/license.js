// Picotine license check. Sends only your license key to Polar's public validation endpoint.
// Your photos never leave your device. (c) proofgauge. All rights reserved.
export const ORG_ID = "c0de7b8f-0913-490c-bd82-ee6791f7f547";
export const BENEFITS = { pro: "c5a01c5f-9f2e-46a0-8c62-7122e60876f1", starter: "5e9e5513-095a-4844-8819-517771e5ca5b" };
const KEY = "picotine.license";
const RECHECK_MS = 7 * 864e5, GRACE_MS = 30 * 864e5;
export function stored() { try { return JSON.parse(localStorage.getItem(KEY) || "null"); } catch { return null; } }
export function forget() { localStorage.removeItem(KEY); }
async function check(key, benefit) {
  let r;
  try {
    r = await fetch("https://api.polar.sh/v1/customer-portal/license-keys/validate", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ key, organization_id: ORG_ID, benefit_id: benefit }), cache: "no-store", credentials: "omit", referrerPolicy: "no-referrer" });
  } catch (e) { return { ok: false, reason: "network" }; }
  if (r.status === 404 || r.status === 422) return { ok: false, reason: "not_found" };
  if (r.status === 429) return { ok: false, reason: "busy" };
  if (!r.ok) return { ok: false, reason: "server", status: r.status };
  const j = await r.json();
  if (j.status !== "granted") return { ok: false, reason: j.status || "revoked" };
  if (j.expires_at && Date.parse(j.expires_at) < Date.now()) return { ok: false, reason: "expired" };
  return { ok: true, display: j.display_key || ("****" + key.slice(-6)) };
}
// Tries the tier the key prefix suggests first, then the other one.
export async function validate(key) {
  key = String(key || "").trim();
  if (!/^[A-Za-z0-9-]{8,80}$/.test(key)) return { ok: false, reason: "format" };
  const order = /^PICOTINE-S/i.test(key) ? ["starter", "pro"] : ["pro", "starter"];
  let last = null;
  for (const tier of order) { const v = await check(key, BENEFITS[tier]); if (v.ok) return { ...v, tier }; last = v; if (v.reason !== "not_found") break; }
  return last;
}
export async function activate(key) {
  const v = await validate(key);
  if (v.ok) localStorage.setItem(KEY, JSON.stringify({ key: key.trim(), tier: v.tier, checkedAt: Date.now(), display: v.display }));
  return v;
}
// Returns {tier: "free"|"starter"|"pro", display, note}. Re-checks at most every 7 days; works offline for 30 days.
export async function status() {
  const s = stored();
  if (!s || !BENEFITS[s.tier]) return { tier: "free" };
  const age = Date.now() - (s.checkedAt || 0);
  if (age < RECHECK_MS) return { tier: s.tier, display: s.display };
  const v = await check(s.key, BENEFITS[s.tier]);
  const soft = v.reason === "network" || v.reason === "busy" || v.reason === "server";
  if (v.ok) { s.checkedAt = Date.now(); localStorage.setItem(KEY, JSON.stringify(s)); return { tier: s.tier, display: s.display }; }
  if (soft && age < GRACE_MS) return { tier: s.tier, display: s.display, note: "offline" };
  if (soft) return { tier: "free", note: "recheck_failed" };
  forget(); return { tier: "free", note: v.reason };
}
export const REASONS = {
  format: "That doesn't look like a license key. It starts with PICOTINE- and has letters, numbers and dashes. Copy it again from your receipt email.",
  not_found: "We couldn't find an active Picotine key matching that. Check that you copied the whole key with no extra spaces. Keys for other proofgauge products won't work here.",
  network: "We couldn't reach the license server. Check your internet connection and try again. (Making charts works offline.)",
  busy: "The license server is busy. Wait a minute and try again.",
  server: "The license server had a problem. Try again in a few minutes.",
  revoked: "This key is no longer active. Open your Polar customer portal to check your order.",
  disabled: "This key has been disabled. Open your Polar customer portal to check your order.",
  expired: "This key has expired.",
  recheck_failed: "We couldn't re-check your key for over 30 days. Connect to the internet once and enter the key again.",
};
