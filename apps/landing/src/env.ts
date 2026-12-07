import { z } from "zod";

/** Every var is optional: the site runs with zero env vars. Empty strings count as unset. */
const opt = <T extends z.ZodTypeAny>(s: T) => z.preprocess((v) => (v === "" ? undefined : v), s.optional());
const bool = z.preprocess((v) => v === "true" || v === "1", z.boolean());

const Env = z.object({
  SUPABASE_URL: opt(z.string().url()),
  SUPABASE_SERVICE_ROLE_KEY: opt(z.string().min(20)), // server only; never NEXT_PUBLIC_
  BILLING_ENABLED: bool, // default false
  STRIPE_SECRET_KEY: opt(z.string().startsWith("sk_")),
  STRIPE_PRICE_ARB: opt(z.string()),
  STRIPE_PRICE_DESK: opt(z.string()),
});

const parsed = Env.safeParse(process.env);
if (!parsed.success) {
  throw new Error(`Invalid environment: ${parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ")}`);
}
export const env = parsed.data;
export const supabaseConfigured = Boolean(env.SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY);
