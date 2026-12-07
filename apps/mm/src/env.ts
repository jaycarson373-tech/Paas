import { z } from "zod";

const opt = <T extends z.ZodTypeAny>(s: T) => z.preprocess((v) => (v === "" ? undefined : v), s.optional());
const bool = z.preprocess((v) => v === "true" || v === "1", z.boolean());

const Env = z.object({
  LIVE_DATA_ENABLED: bool, // fetch live order books server-side for the paper simulation
  EXECUTION_ENABLED: bool, // live quoting (not implemented; routes refuse)
  SUPABASE_URL: opt(z.string().url()),
  SUPABASE_SERVICE_ROLE_KEY: opt(z.string().min(20)),
});
const parsed = Env.safeParse(process.env);
if (!parsed.success) throw new Error(`Invalid environment: ${parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ")}`);
export const env = parsed.data;
export const store = { url: env.SUPABASE_URL, serviceKey: env.SUPABASE_SERVICE_ROLE_KEY };
export const supabaseConfigured = Boolean(env.SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY);
