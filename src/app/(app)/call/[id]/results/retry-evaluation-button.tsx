"use client";

import { Loader2, RotateCw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { retryEvaluationAction } from "../../actions";

export function RetryEvaluationButton({ callId }: { callId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <Button
      onClick={() =>
        startTransition(async () => {
          const result = await retryEvaluationAction(callId);
          if (result.ok) router.refresh();
          else toast.error(result.error);
        })
      }
      disabled={pending}
    >
      {pending ? <Loader2 className="animate-spin" /> : <RotateCw />}
      {pending ? "Evaluating…" : "Retry evaluation"}
    </Button>
  );
}
