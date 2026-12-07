import { BRAND, type ProductKey } from "./brand";

/** Server-side: product URLs from env (LANDING_URL, DIRECTORY_URL, ARB_URL, MM_URL), else localhost ports. */
export function productUrls(): Record<ProductKey, string> {
  const out = {} as Record<ProductKey, string>;
  for (const [key, p] of Object.entries(BRAND.products) as [ProductKey, (typeof BRAND.products)[ProductKey]][]) {
    out[key] = (process.env[p.urlEnv] || `http://localhost:${p.port}`).replace(/\/$/, "");
  }
  return out;
}

/** Zero-config flags: anything other than "true"/"1" is false. */
export const flag = (v: string | undefined) => v === "true" || v === "1";
