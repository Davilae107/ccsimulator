"use client";

import { Copy, KeyRound, Loader2 } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { resetPasswordAction, setInviteCodeActiveAction, setUserActiveAction } from "./actions";

export function UserActiveToggle({ userId, active, name }: { userId: string; active: boolean; name: string }) {
  const [pending, startTransition] = useTransition();
  return (
    <Button
      variant={active ? "outline" : "secondary"}
      size="sm"
      disabled={pending}
      aria-label={`${active ? "Deactivate" : "Activate"} ${name}`}
      onClick={() =>
        startTransition(async () => {
          const result = await setUserActiveAction(userId, !active);
          if (!result.ok) toast.error(result.error);
          else toast.success(active ? `${name} was deactivated.` : `${name} was activated.`);
        })
      }
    >
      {pending && <Loader2 className="animate-spin" />}
      {active ? "Deactivate" : "Activate"}
    </Button>
  );
}

export function ResetPasswordButton({ userId, name }: { userId: string; name: string }) {
  const [pending, startTransition] = useTransition();
  const [password, setPassword] = useState<string | null>(null);
  return (
    <>
      <Button
        variant="outline"
        size="sm"
        disabled={pending}
        aria-label={`Reset password for ${name}`}
        onClick={() =>
          startTransition(async () => {
            const result = await resetPasswordAction(userId);
            if (result.ok && result.data) setPassword(result.data.temporaryPassword);
            else if (!result.ok) toast.error(result.error);
          })
        }
      >
        {pending ? <Loader2 className="animate-spin" /> : <KeyRound />}
        Reset password
      </Button>
      <Dialog open={!!password} onOpenChange={(open) => !open && setPassword(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Temporary password for {name}</DialogTitle>
            <DialogDescription>
              Give this password to the student. They must change it when they log in. It won&apos;t be shown again.
            </DialogDescription>
          </DialogHeader>
          <code className="rounded-lg bg-muted p-3 text-center font-mono text-lg" data-testid="temporary-password">
            {password}
          </code>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                if (password) void navigator.clipboard.writeText(password);
                toast.success("Copied");
              }}
            >
              <Copy /> Copy
            </Button>
            <Button onClick={() => setPassword(null)}>Done</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function InviteCodeToggle({ codeId, active }: { codeId: string; active: boolean }) {
  const [pending, startTransition] = useTransition();
  return (
    <Button
      variant="ghost"
      size="sm"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          const result = await setInviteCodeActiveAction(codeId, !active);
          if (!result.ok) toast.error(result.error);
        })
      }
    >
      {active ? "Deactivate" : "Activate"}
    </Button>
  );
}
