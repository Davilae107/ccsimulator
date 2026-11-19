"use client";

import Link from "next/link";
import { useActionState } from "react";
import { PhoneCall } from "lucide-react";
import { SubmitButton } from "@/components/submit-button";
import { startCallAction } from "../call/actions";

export function StartCallButton({ scenarioId, disabled }: { scenarioId: string; disabled?: boolean }) {
  const [state, action] = useActionState(startCallAction, null);
  return (
    <form action={action} className="grid gap-2">
      <input type="hidden" name="scenarioId" value={scenarioId} />
      <SubmitButton disabled={disabled} pendingText="Connecting…" className="w-full">
        <PhoneCall />
        Start call
      </SubmitButton>
      {state && !state.ok && (
        <p className="text-sm text-destructive" role="alert">
          {state.error}{" "}
          {state.activeCallId && (
            <Link href={`/call/${state.activeCallId}`} className="font-medium underline">
              Resume it
            </Link>
          )}
        </p>
      )}
    </form>
  );
}
