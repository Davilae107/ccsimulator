"use client";

import { useActionState, useEffect, useTransition } from "react";
import { toast } from "sonner";
import { Field } from "@/components/field";
import { SubmitButton } from "@/components/submit-button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createAcademyAction, setAcademyActiveAction, updateAcademyAction } from "./actions";

export function CreateAcademyForm() {
  const [state, action] = useActionState(createAcademyAction, null);
  const errors = state && !state.ok ? state.fieldErrors : undefined;
  useEffect(() => {
    if (state?.ok && state.message) toast.success(state.message);
  }, [state]);

  return (
    <form action={action} className="grid gap-3">
      {state && !state.ok && (
        <Alert variant="destructive">
          <AlertDescription>{state.error}</AlertDescription>
        </Alert>
      )}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Name" name="name" required placeholder="Academia Demo" errors={errors?.name} />
        <Field label="Slug" name="slug" required placeholder="academia-demo" errors={errors?.slug} />
        <Field label="Time zone" name="timezone" required defaultValue="America/Bogota" errors={errors?.timezone} />
        <Field
          label="Daily call limit"
          name="dailyCallLimit"
          type="number"
          min={1}
          max={100}
          defaultValue={10}
          required
          errors={errors?.dailyCallLimit}
        />
      </div>
      <SubmitButton pendingText="Creating…" className="w-fit">
        Create academy
      </SubmitButton>
    </form>
  );
}

export function AcademyRowForm({
  academy,
}: {
  academy: { id: string; name: string; timezone: string; dailyCallLimit: number };
}) {
  const [state, action] = useActionState(updateAcademyAction, null);
  useEffect(() => {
    if (!state) return;
    if (state.ok) toast.success(state.message ?? "Saved.");
    else toast.error(state.error);
  }, [state]);

  return (
    <form action={action} className="flex flex-wrap items-end gap-2">
      <input type="hidden" name="academyId" value={academy.id} />
      <Input name="name" defaultValue={academy.name} aria-label={`Rename ${academy.name}`} className="w-40" required />
      <Input
        name="timezone"
        defaultValue={academy.timezone}
        aria-label={`Zone of ${academy.name}`}
        className="w-40"
        required
      />
      <Input
        name="dailyCallLimit"
        type="number"
        min={1}
        max={100}
        defaultValue={academy.dailyCallLimit}
        aria-label={`Limit per student for ${academy.name}`}
        className="w-20"
        required
      />
      <SubmitButton size="sm" variant="outline" pendingText="Saving…">
        Save
      </SubmitButton>
    </form>
  );
}

export function AcademyActiveToggle({
  academyId,
  active,
  disabled,
}: {
  academyId: string;
  active: boolean;
  disabled?: boolean;
}) {
  const [pending, startTransition] = useTransition();
  return (
    <Button
      size="sm"
      variant={active ? "ghost" : "secondary"}
      disabled={pending || disabled}
      onClick={() =>
        startTransition(async () => {
          const result = await setAcademyActiveAction(academyId, !active);
          if (!result.ok) toast.error(result.error);
        })
      }
    >
      {active ? "Deactivate" : "Activate"}
    </Button>
  );
}
