/**
 * Idempotency + audit for anything that could move funds or place orders.
 * Rule: claim the idempotency key, then write the audit row, THEN act. If either write fails, do not act.
 * Storage: Supabase (tables idempotency_keys, audit_log in supabase/schema.sql) when configured; otherwise an
 * in-process store that is fine for demos and useless for production (and execution is disabled anyway).
 */
export interface AuditEntry {
  actor: string; // user id or "anonymous"
  action: string; // e.g. "arb.execute", "mm.kill_switch"
  idempotencyKey: string;
  payload: unknown;
  outcome: "requested" | "rejected" | "accepted" | "failed";
  reason?: string;
}

interface Store { url?: string; serviceKey?: string }

const memKeys = new Set<string>();
const memAudit: (AuditEntry & { at: string })[] = [];

const headers = (s: Required<Store>) => ({ apikey: s.serviceKey, authorization: `Bearer ${s.serviceKey}`, "content-type": "application/json", prefer: "return=minimal" });
const configured = (s: Store): s is Required<Store> => Boolean(s.url && s.serviceKey);

/** Returns false if the key was already used (a retry/replay): the caller must not act again. */
export async function claimIdempotencyKey(store: Store, key: string, scope: string): Promise<boolean> {
  if (!/^[A-Za-z0-9_\-:.]{8,128}$/.test(key)) throw new Error("Idempotency-Key must be 8-128 chars of [A-Za-z0-9_-:.]");
  if (!configured(store)) {
    const k = `${scope}:${key}`;
    if (memKeys.has(k)) return false;
    memKeys.add(k);
    return true;
  }
  const res = await fetch(`${store.url}/rest/v1/idempotency_keys`, { method: "POST", headers: headers(store), body: JSON.stringify({ key, scope }), cache: "no-store" });
  if (res.status === 409) return false;
  if (!res.ok) throw new Error(`idempotency store error: HTTP ${res.status}`);
  return true;
}

export async function writeAudit(store: Store, e: AuditEntry): Promise<void> {
  const row = { ...e, at: new Date().toISOString() };
  if (!configured(store)) {
    memAudit.push(row);
    if (memAudit.length > 500) memAudit.shift();
    console.info("[audit]", JSON.stringify({ ...row, payload: "[redacted in log]" }));
    return;
  }
  const res = await fetch(`${store.url}/rest/v1/audit_log`, {
    method: "POST",
    headers: headers(store),
    body: JSON.stringify({ actor: e.actor, action: e.action, idempotency_key: e.idempotencyKey, payload: e.payload, outcome: e.outcome, reason: e.reason ?? null }),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`audit store error: HTTP ${res.status}`);
}

export const recentAudit = () => [...memAudit].reverse();
