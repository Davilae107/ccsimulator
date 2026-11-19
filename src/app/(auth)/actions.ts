"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { toActionError, type ActionResult } from "@/lib/errors";
import { changeOwnPassword, registerWithInviteCode } from "@/lib/services/registration";
import { requireUser } from "@/lib/session";
import { changePasswordSchema, fieldErrors, registerSchema } from "@/lib/validation";

export async function registerAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const raw = Object.fromEntries(formData);
  const values = {
    code: String(raw.code ?? ""),
    username: String(raw.username ?? ""),
    displayName: String(raw.displayName ?? ""),
  };
  const parsed = registerSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, error: "Please fix the highlighted fields.", fieldErrors: fieldErrors(parsed.error), values };
  }
  const { code, username, displayName, password } = parsed.data;
  try {
    await registerWithInviteCode({ code, username, displayName, password });
    await auth.api.signInUsername({ body: { username, password }, headers: await headers() });
  } catch (error) {
    return { ...toActionError(error), values };
  }
  redirect("/dashboard");
}

export async function changePasswordAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const user = await requireUser({ allowPasswordChange: true });
  const parsed = changePasswordSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { ok: false, error: "Please fix the highlighted fields.", fieldErrors: fieldErrors(parsed.error) };
  }
  try {
    await changeOwnPassword({
      userId: user.id,
      currentPassword: parsed.data.currentPassword,
      newPassword: parsed.data.newPassword,
    });
  } catch (error) {
    return toActionError(error);
  }
  redirect("/dashboard");
}
