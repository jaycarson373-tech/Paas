"use server";
import { saveWaitlist, WaitlistInput } from "@/lib/waitlist";

export interface WaitlistState { status: "idle" | "ok" | "error"; message: string }

export async function joinWaitlist(_prev: WaitlistState, form: FormData): Promise<WaitlistState> {
  const parsed = WaitlistInput.safeParse({
    email: form.get("email"),
    interests: form.getAll("interests"),
    handle: form.get("handle") || undefined,
  });
  if (!parsed.success) return { status: "error", message: parsed.error.issues[0]?.message ?? "Check the form and try again." };
  try {
    const r = await saveWaitlist(parsed.data);
    if (!r.ok) return { status: "error", message: r.error };
    if (r.duplicate) return { status: "ok", message: "You're already on the list. We'll email you at launch." };
    return { status: "ok", message: r.store === "local" ? "Added (saved locally: Supabase isn't configured on this deployment)." : "Added. We'll email you when your tools open." };
  } catch {
    return { status: "error", message: "Could not save right now. Try again in a minute." };
  }
}
