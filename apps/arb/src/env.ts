import { z } from "zod";

/** Every var is optional; flags default to false. Empty strings count as unset. */
const opt = <T extends z.ZodTypeAny>(s: T) => z.preprocess((v) => (v === "" ? undefined : v), s.optional());
const bool = z.preprocess((v) => v === "true" || v === "1", z.boolean());

const Env = z.object({
  LIVE_DATA_ENABLED: bool, // fetch public venue APIs server-side (else demo data)
  PRO_ENABLED: bool, // unlock paid features for this deployment (no per-user auth yet)
  ALERTS_ENABLED: bool, // alert delivery (not implemented; settings UI only)
  EXECUTION_ENABLED: bool, // order execution (not implemented; route refuses)
  SUPABASE_URL: opt(z.string().url()),
  SUPABASE_SERVICE_ROLE_KEY: opt(z.string().min(20)),
  CRON_SECRET: opt(z.string().min(16)),
});

const parsed = Env.safeParse(process.env);
if (!parsed.success) throw new Error(`Invalid environment: ${parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ")}`);
export const env = parsed.data;
export const store = { url: env.SUPABASE_URL, serviceKey: env.SUPABASE_SERVICE_ROLE_KEY };
