"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { toActionError, type ActionResult } from "@/lib/errors";
import { createInviteCodeFor, resetUserPassword, setInviteCodeActive, setUserActive } from "@/lib/services/management";
import { requireRole } from "@/lib/session";
import { fieldErrors, idSchema, inviteCodeSchema } from "@/lib/validation";

export async function createInviteCodeAction(
  _prev: ActionResult<{ code: string }> | null,
  formData: FormData,
): Promise<ActionResult<{ code: string }>> {
  const actor = await requireRole("teacher", "super_admin");
  const parsed = inviteCodeSchema.safeParse({
    academyId: formData.get("academyId"),
    role: formData.get("role") ?? "student",
    maxUses: formData.get("maxUses"),
    expiresInDays: formData.get("expiresInDays"),
  });
  if (!parsed.success) return { ok: false, error: "Check the values.", fieldErrors: fieldErrors(parsed.error) };
  try {
    const code = await createInviteCodeFor(actor, parsed.data);
    revalidatePath("/teacher");
    return { ok: true, data: { code: code.code } };
  } catch (error) {
    return toActionError(error);
  }
}

export async function setInviteCodeActiveAction(codeId: string, active: boolean): Promise<ActionResult> {
  const actor = await requireRole("teacher", "super_admin");
  const id = idSchema.safeParse(codeId);
  if (!id.success) return { ok: false, error: "Invalid code." };
  try {
    await setInviteCodeActive(actor, id.data, z.boolean().parse(active));
    revalidatePath("/teacher");
    return { ok: true };
  } catch (error) {
    return toActionError(error);
  }
}

export async function setUserActiveAction(userId: string, active: boolean): Promise<ActionResult> {
  const actor = await requireRole("teacher", "super_admin");
  const id = idSchema.safeParse(userId);
  if (!id.success) return { ok: false, error: "Invalid user." };
  try {
    await setUserActive(actor, id.data, z.boolean().parse(active));
    revalidatePath("/teacher");
    return { ok: true };
  } catch (error) {
    return toActionError(error);
  }
}

export async function resetPasswordAction(userId: string): Promise<ActionResult<{ temporaryPassword: string }>> {
  const actor = await requireRole("teacher", "super_admin");
  const id = idSchema.safeParse(userId);
  if (!id.success) return { ok: false, error: "Invalid user." };
  try {
    const temporaryPassword = await resetUserPassword(actor, id.data);
    revalidatePath("/teacher");
    return { ok: true, data: { temporaryPassword } };
  } catch (error) {
    return toActionError(error);
  }
}
