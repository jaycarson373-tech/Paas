import { appendFile, mkdir, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { z } from "zod";
import { env, supabaseConfigured } from "@/env";

export const WaitlistInput = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address."),
  interests: z.array(z.enum(["directory", "arb", "mm"])).default([]),
  handle: z.string().trim().max(40).optional(),
});
export type WaitlistInput = z.infer<typeof WaitlistInput>;

export type SaveResult = { ok: true; store: "supabase" | "local"; duplicate: boolean } | { ok: false; error: string };

/** Supabase (PostgREST, upsert on email) if configured; otherwise a local JSONL file (dev / demo only). */
export async function saveWaitlist(input: WaitlistInput, source = "landing"): Promise<SaveResult> {
  if (supabaseConfigured) {
    const res = await fetch(`${env.SUPABASE_URL}/rest/v1/waitlist?on_conflict=email`, {
      method: "POST",
      headers: {
        apikey: env.SUPABASE_SERVICE_ROLE_KEY!,
        authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
        "content-type": "application/json",
        prefer: "resolution=ignore-duplicates,return=minimal",
      },
      body: JSON.stringify({ email: input.email, interests: input.interests, handle: input.handle ?? null, source }),
      cache: "no-store",
    });
    if (!res.ok) return { ok: false, error: `Could not save right now (HTTP ${res.status}). Try again in a minute.` };
    return { ok: true, store: "supabase", duplicate: false };
  }
  // Local fallback. On Vercel the filesystem is ephemeral, so configure Supabase before launch.
  const dir = process.env.VERCEL ? tmpdir() : join(process.cwd(), ".data");
  const file = join(dir, "waitlist.jsonl");
  await mkdir(dir, { recursive: true });
  const existing = await readFile(file, "utf8").catch(() => "");
  if (existing.split("\n").some((l) => l && JSON.parse(l).email === input.email)) return { ok: true, store: "local", duplicate: true };
  await appendFile(file, JSON.stringify({ ...input, source, created_at: new Date().toISOString() }) + "\n");
  return { ok: true, store: "local", duplicate: false };
}
