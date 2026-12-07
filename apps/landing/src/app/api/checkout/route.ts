import { NextResponse } from "next/server";
import { z } from "zod";
import { env } from "@/env";

export const dynamic = "force-dynamic";

const Body = z.object({ tier: z.enum(["arb", "desk"]) });

/**
 * Stripe checkout stub. Off unless BILLING_ENABLED=true.
 * When enabling: install `stripe`, create a Checkout Session with STRIPE_PRICE_<TIER>, and record the
 * subscription in Supabase from the webhook (never from this route). See README "Billing".
 */
export async function POST(req: Request) {
  if (!env.BILLING_ENABLED) return NextResponse.json({ error: "Billing is not enabled yet. Join the waitlist instead." }, { status: 503 });
  const body = Body.safeParse(await req.json().catch(() => ({})));
  if (!body.success) return NextResponse.json({ error: "Unknown plan." }, { status: 400 });
  if (!env.STRIPE_SECRET_KEY) return NextResponse.json({ error: "Billing is enabled but STRIPE_SECRET_KEY is missing." }, { status: 500 });
  return NextResponse.json({ error: `Checkout for ${body.data.tier} is not implemented yet.` }, { status: 501 });
}
