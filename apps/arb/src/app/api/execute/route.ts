import { NextResponse } from "next/server";
import { z } from "zod";
import { claimIdempotencyKey, writeAudit } from "@/shared/audit";
import { env, store } from "@/env";

export const dynamic = "force-dynamic";

const Body = z.object({
  symbol: z.string().min(1).max(20),
  shortVenue: z.string().min(1),
  longVenue: z.string().min(1),
  sizeUsd: z.number().positive().max(10_000_000),
  maxSlippageBps: z.number().min(0).max(200),
});

/**
 * Order execution entry point. Disabled unless EXECUTION_ENABLED=true, and even then the router is not implemented.
 * Order of operations is fixed: flag check -> validate -> claim idempotency key -> audit -> (act). Nothing is ever sent from here today.
 */
export async function POST(req: Request) {
  if (!env.EXECUTION_ENABLED) return NextResponse.json({ error: "Execution is disabled on this deployment." }, { status: 403 });
  const key = req.headers.get("idempotency-key");
  if (!key) return NextResponse.json({ error: "Idempotency-Key header is required." }, { status: 400 });
  const body = Body.safeParse(await req.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "Invalid order request.", issues: body.error.issues }, { status: 400 });

  let fresh: boolean;
  try { fresh = await claimIdempotencyKey(store, key, "arb.execute"); } catch (e) { return NextResponse.json({ error: (e as Error).message }, { status: 400 }); }
  if (!fresh) return NextResponse.json({ error: "Duplicate request: this Idempotency-Key was already used. Nothing was sent." }, { status: 409 });

  try {
    await writeAudit(store, { actor: "anonymous", action: "arb.execute", idempotencyKey: key, payload: body.data, outcome: "rejected", reason: "router not implemented" });
  } catch {
    return NextResponse.json({ error: "Audit log unavailable; refusing to act." }, { status: 503 });
  }
  return NextResponse.json({ error: "Order routing is not implemented yet. The request was logged; nothing was sent." }, { status: 501 });
}
