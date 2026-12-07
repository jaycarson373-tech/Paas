import { NextResponse } from "next/server";
import { z } from "zod";
import { claimIdempotencyKey, writeAudit } from "@/shared/audit";
import { env, store } from "@/env";

export const dynamic = "force-dynamic";

const Body = z.object({ scope: z.enum(["all"]).default("all"), reason: z.string().max(200).default("manual") });

/**
 * Kill switch. Always allowed (stopping reduces risk), always idempotent and audited before acting.
 * With execution disabled there is nothing to cancel, so it records the request and reports that.
 */
export async function POST(req: Request) {
  const key = req.headers.get("idempotency-key");
  if (!key) return NextResponse.json({ error: "Idempotency-Key header is required." }, { status: 400 });
  const body = Body.safeParse(await req.json().catch(() => ({})));
  if (!body.success) return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  let fresh: boolean;
  try { fresh = await claimIdempotencyKey(store, key, "mm.kill_switch"); } catch (e) { return NextResponse.json({ error: (e as Error).message }, { status: 400 }); }
  if (!fresh) return NextResponse.json({ message: "Already handled (duplicate request)." });
  try {
    await writeAudit(store, { actor: "anonymous", action: "mm.kill_switch", idempotencyKey: key, payload: body.data, outcome: "accepted", reason: env.EXECUTION_ENABLED ? "executor not implemented" : "execution disabled: nothing running" });
  } catch {
    // Audit failed: still report, because a kill switch must not be blocked by logging. The venue-side revoke is the backstop.
    return NextResponse.json({ message: "Stop recorded, but the audit log is unavailable. Revoke your key on the venue to be certain." }, { status: 202 });
  }
  return NextResponse.json({ message: env.EXECUTION_ENABLED ? "Stop recorded. The executor isn't implemented yet, so nothing was running." : "Stop recorded. Execution is off on this deployment, so nothing was running." });
}
