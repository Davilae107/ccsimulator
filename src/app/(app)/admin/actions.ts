"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { toActionError, type ActionResult } from "@/lib/errors";
import { createAcademy, setAcademyActive, updateAcademy } from "@/lib/services/management";
import { requireRole } from "@/lib/session";
import { academySchema, academyUpdateSchema, fieldErrors, idSchema } from "@/lib/validation";

export async function createAcademyAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const actor = await requireRole("super_admin");
  const parsed = academySchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, error: "Check the values.", fieldErrors: fieldErrors(parsed.error) };
  try {
    await createAcademy(actor, parsed.data);
    revalidatePath("/admin");
    return { ok: true, message: `Academy "${parsed.data.name}" created.` };
  } catch (error) {
    return toActionError(error);
  }
}

export async function updateAcademyAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const actor = await requireRole("super_admin");
  const parsed = academyUpdateSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, error: "Check the values.", fieldErrors: fieldErrors(parsed.error) };
  try {
    await updateAcademy(actor, parsed.data);
    revalidatePath("/admin");
    return { ok: true, message: "Saved." };
  } catch (error) {
    return toActionError(error);
  }
}

export async function setAcademyActiveAction(academyId: string, active: boolean): Promise<ActionResult> {
  const actor = await requireRole("super_admin");
  const id = idSchema.safeParse(academyId);
  if (!id.success) return { ok: false, error: "Invalid academy." };
  try {
    await setAcademyActive(actor, id.data, z.boolean().parse(active));
    revalidatePath("/admin");
    return { ok: true };
  } catch (error) {
    return toActionError(error);
  }
}
