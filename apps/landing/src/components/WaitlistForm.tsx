"use client";
import { useActionState } from "react";
import { joinWaitlist, type WaitlistState } from "@/app/actions";

const initial: WaitlistState = { status: "idle", message: "" };

export function WaitlistForm() {
  const [state, action, pending] = useActionState(joinWaitlist, initial);
  return (
    <form action={action} className="grid gap-4 max-w-xl" noValidate>
      <div>
        <label className="lbl" htmlFor="email">Email</label>
        <input id="email" name="email" type="email" required autoComplete="email" className="field" placeholder="you@example.com" />
      </div>
      <fieldset>
        <legend className="lbl">Which tools do you want first?</legend>
        <div className="flex flex-wrap gap-4 text-[14px]">
          {[["directory", "Directory"], ["arb", "Arb scanner"], ["mm", "MM planner"]].map(([v, l]) => (
            <label key={v} className="inline-flex items-center gap-2">
              <input type="checkbox" name="interests" value={v} defaultChecked={v === "arb"} className="accent-[var(--color-ultra)] size-4" />
              {l}
            </label>
          ))}
        </div>
      </fieldset>
      <div>
        <label className="lbl" htmlFor="handle">X handle (optional)</label>
        <input id="handle" name="handle" className="field" placeholder="@handle" maxLength={40} />
      </div>
      <div className="flex items-center gap-4">
        <button className="btn" disabled={pending}>{pending ? "Joining..." : "Join the waitlist"}</button>
        <p role="status" aria-live="polite" className={`text-[14px] ${state.status === "error" ? "pay" : "paid"}`}>{state.message}</p>
      </div>
    </form>
  );
}
