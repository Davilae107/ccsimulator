"use client";

import { useActionState } from "react";
import { SubmitButton } from "@/components/submit-button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createInviteCodeAction } from "./actions";

export function InviteCodeForm({ academyId, allowTeacherRole }: { academyId: string; allowTeacherRole: boolean }) {
  const [state, action] = useActionState(createInviteCodeAction, null);
  return (
    <form action={action} className="grid gap-3">
      <input type="hidden" name="academyId" value={academyId} />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {allowTeacherRole && (
          <div className="grid gap-1.5">
            <Label htmlFor="invite-role">Role</Label>
            <select
              id="invite-role"
              name="role"
              defaultValue="student"
              className="h-8 rounded-lg border border-input bg-transparent px-2 text-sm"
            >
              <option value="student">Student</option>
              <option value="teacher">Teacher</option>
            </select>
          </div>
        )}
        <div className="grid gap-1.5">
          <Label htmlFor="invite-uses">Max uses</Label>
          <Input id="invite-uses" name="maxUses" type="number" min={1} max={500} defaultValue={30} required />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="invite-days">Valid for (days)</Label>
          <Input id="invite-days" name="expiresInDays" type="number" min={1} max={365} defaultValue={30} required />
        </div>
      </div>
      <SubmitButton pendingText="Generating…" className="w-fit">
        Generate code
      </SubmitButton>
      {state?.ok && state.data && (
        <Alert>
          <AlertDescription>
            <span>
              New code:{" "}
              <code className="rounded bg-muted px-1.5 py-0.5 font-mono font-semibold" data-testid="new-invite-code">
                {state.data.code}
              </code>
            </span>
          </AlertDescription>
        </Alert>
      )}
      {state && !state.ok && (
        <Alert variant="destructive">
          <AlertDescription>{state.error}</AlertDescription>
        </Alert>
      )}
    </form>
  );
}
