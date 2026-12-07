import { z } from "zod";

const bool = z.preprocess((v) => v === "true" || v === "1", z.boolean());
const Env = z.object({
  LIVE_DATA_ENABLED: bool, // fetch DefiLlama + venue funding server-side (else labelled demo numbers)
});
const parsed = Env.safeParse(process.env);
if (!parsed.success) throw new Error(`Invalid environment: ${parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ")}`);
export const env = parsed.data;
