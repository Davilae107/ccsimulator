"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { CallError, endCall, startCall } from "@/lib/calls/engine";
import { AppError, toActionError, type ActionResult } from "@/lib/errors";
import type { TranslationEs } from "@/lib/ai/translator";
import { evaluateCall, retryEvaluation, translateEvaluation } from "@/lib/services/evaluation";
import { requireRole, requireUser } from "@/lib/session";
import { idSchema } from "@/lib/validation";

export type StartCallState = (ActionResult & { activeCallId?: string }) | null;

export async function startCallAction(_prev: StartCallState, formData: FormData): Promise<StartCallState> {
  const user = await requireRole("student");
  const scenarioId = idSchema.safeParse(formData.get("scenarioId"));
  if (!scenarioId.success) return { ok: false, error: "Invalid scenario." };

  let callId: string;
  try {
    const call = await startCall({ userId: user.id, scenarioId: scenarioId.data });
    callId = call.id;
  } catch (error) {
    if (error instanceof CallError && error.reason === "call_in_progress") {
      return { ok: false, error: error.message, activeCallId: error.callId };
    }
    return toActionError(error);
  }
  redirect(`/call/${callId}`);
}

/** Ends the call and runs the evaluation, then opens the results page. */
export async function endCallAction(callId: string): Promise<ActionResult> {
  const user = await requireRole("student");
  const id = idSchema.safeParse(callId);
  if (!id.success) return { ok: false, error: "Invalid call." };

  try {
    const call = await endCall({ callId: id.data, userId: user.id });
    if (call.status === "eval_pending") {
      try {
        await evaluateCall({ callId: call.id });
      } catch (error) {
        // The call stays "eval_pending"; the results page offers a retry button.
        console.error("Evaluation failed", error);
      }
    }
  } catch (error) {
    return toActionError(error);
  }
  revalidatePath("/", "layout");
  redirect(`/call/${id.data}/results`);
}

export async function retryEvaluationAction(callId: string): Promise<ActionResult> {
  const user = await requireRole("student");
  const id = idSchema.safeParse(callId);
  if (!id.success) return { ok: false, error: "Invalid call." };
  try {
    const result = await retryEvaluation({ callId: id.data, userId: user.id });
    if (!result.ok) {
      return { ok: false, error: "The evaluation failed again. Please try again in a few minutes." };
    }
  } catch (error) {
    return toActionError(error);
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function translateAction(callId: string): Promise<ActionResult<TranslationEs>> {
  const user = await requireUser();
  const id = idSchema.safeParse(callId);
  if (!id.success) return { ok: false, error: "Invalid call." };
  try {
    const translation = await translateEvaluation({ callId: id.data, userId: user.id });
    return { ok: true, data: translation };
  } catch (error) {
    if (error instanceof AppError) return toActionError(error);
    console.error(error);
    return { ok: false, error: "No se pudo traducir ahora. Intenta de nuevo." };
  }
}
