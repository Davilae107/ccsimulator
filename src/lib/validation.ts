import { z } from "zod";
import { MAX_AGENT_MESSAGE_LENGTH } from "./game/constants";
import { isValidTimeZone } from "./game/dates";

// Shared zod schemas for forms, server actions and API routes (RNF-01).

export const usernameSchema = z
  .string()
  .trim()
  .min(3, "Use at least 3 characters.")
  .max(30, "Use 30 characters or fewer.")
  .regex(/^[a-zA-Z0-9_.]+$/, "Use only letters, numbers, dots and underscores.")
  .transform((v) => v.toLowerCase());

export const passwordSchema = z.string().min(8, "Use at least 8 characters.").max(128, "Use 128 characters or fewer.");

export const displayNameSchema = z
  .string()
  .trim()
  .min(2, "Use at least 2 characters.")
  .max(50, "Use 50 characters or fewer.");

export const registerSchema = z
  .object({
    code: z.string().trim().min(4, "Enter your invitation code.").max(40),
    username: usernameSchema,
    displayName: displayNameSchema,
    password: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: "The passwords do not match.",
    path: ["confirmPassword"],
  });

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Enter your current password."),
    newPassword: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    message: "The passwords do not match.",
    path: ["confirmPassword"],
  })
  .refine((d) => d.newPassword !== d.currentPassword, {
    message: "Choose a password different from the current one.",
    path: ["newPassword"],
  });

/** "voice": the agent spoke and the browser turned it into text (v1.2.0). */
export const inputModeSchema = z.enum(["text", "voice"]);

export const agentMessageSchema = z.object({
  content: z
    .string()
    .trim()
    .min(1, "Write a message.")
    .max(MAX_AGENT_MESSAGE_LENGTH, `Keep messages under ${MAX_AGENT_MESSAGE_LENGTH} characters.`),
  inputMode: inputModeSchema.default("text"),
});

export const idSchema = z.string().min(1).max(64);

export const timezoneSchema = z
  .string()
  .trim()
  .refine(isValidTimeZone, "Use an IANA time zone such as America/Bogota.");

export const academySchema = z.object({
  name: z.string().trim().min(2).max(80),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .min(2)
    .max(40)
    .regex(/^[a-z0-9-]+$/, "Use lowercase letters, numbers and dashes."),
  timezone: timezoneSchema,
  dailyCallLimit: z.coerce.number().int().min(1).max(100),
});

export const academyUpdateSchema = z.object({
  academyId: idSchema,
  name: z.string().trim().min(2).max(80),
  timezone: timezoneSchema,
  dailyCallLimit: z.coerce.number().int().min(1).max(100),
});

export const inviteCodeSchema = z.object({
  academyId: idSchema,
  role: z.enum(["teacher", "student"]),
  maxUses: z.coerce.number().int().min(1).max(500),
  expiresInDays: z.coerce.number().int().min(1).max(365),
});

export function fieldErrors(error: z.ZodError): Record<string, string[] | undefined> {
  return z.flattenError(error).fieldErrors as Record<string, string[] | undefined>;
}
