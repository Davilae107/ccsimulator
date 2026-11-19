"use client";

import { useActionState } from "react";
import { Field } from "@/components/field";
import { SubmitButton } from "@/components/submit-button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { registerAction } from "../actions";

export function RegisterForm({ defaultCode }: { defaultCode: string }) {
  const [state, action] = useActionState(registerAction, null);
  const errors = state && !state.ok ? state.fieldErrors : undefined;
  const values = state && !state.ok ? state.values : undefined;

  return (
    <form action={action} className="grid gap-4">
      {state && !state.ok && (
        <Alert variant="destructive">
          <AlertDescription>{state.error}</AlertDescription>
        </Alert>
      )}
      <Field
        label="Invitation code"
        name="code"
        defaultValue={values?.code ?? defaultCode}
        autoComplete="off"
        required
        errors={errors?.code}
      />
      <Field
        label="Username"
        name="username"
        defaultValue={values?.username}
        autoComplete="username"
        required
        hint="Letters, numbers, dots and underscores. You log in with it."
        errors={errors?.username}
      />
      <Field
        label="Display name"
        name="displayName"
        defaultValue={values?.displayName}
        autoComplete="name"
        required
        hint="The name you use as an agent on calls."
        errors={errors?.displayName}
      />
      <Field
        label="Password"
        name="password"
        type="password"
        autoComplete="new-password"
        required
        hint="At least 8 characters."
        errors={errors?.password}
      />
      <Field
        label="Confirm password"
        name="confirmPassword"
        type="password"
        autoComplete="new-password"
        required
        errors={errors?.confirmPassword}
      />
      <SubmitButton pendingText="Creating account…">Create account</SubmitButton>
    </form>
  );
}
