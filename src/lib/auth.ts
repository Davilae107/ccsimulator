import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { APIError } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { username } from "better-auth/plugins/username";
import { prisma } from "./db";

// Better Auth with username + password (RF-04). Public sign-up is disabled: accounts
// are created by the invitation-code flow in lib/services/registration.ts.

function resolveBaseUrl(): string {
  if (process.env.BETTER_AUTH_URL) return process.env.BETTER_AUTH_URL;
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;
  return "http://localhost:3000";
}

const trustedOrigins = [process.env.VERCEL_URL, process.env.VERCEL_BRANCH_URL]
  .filter((host): host is string => !!host)
  .map((host) => `https://${host}`);

export const LOGIN_RATE_LIMIT = { window: 60, max: 5 };

export const auth = betterAuth({
  appName: "CC Simulator",
  secret: process.env.BETTER_AUTH_SECRET,
  baseURL: resolveBaseUrl(),
  trustedOrigins,
  database: prismaAdapter(prisma, { provider: "postgresql" }),
  emailAndPassword: {
    enabled: true,
    disableSignUp: true,
    minPasswordLength: 8,
    maxPasswordLength: 128,
  },
  user: {
    modelName: "user",
    fields: { name: "displayName" },
  },
  session: {
    expiresIn: 60 * 60 * 24 * 7,
    updateAge: 60 * 60 * 24,
  },
  rateLimit: {
    enabled: process.env.AUTH_RATE_LIMIT !== "false",
    storage: "database",
    modelName: "rateLimit",
    window: 60,
    max: 100,
    customRules: {
      "/sign-in/username": LOGIN_RATE_LIMIT,
    },
  },
  // Everything except username sign-in, sign-out and session reads is handled by the app.
  disabledPaths: [
    "/sign-up/email",
    "/sign-in/email",
    "/update-user",
    "/change-email",
    "/change-password",
    "/set-password",
    "/delete-user",
    "/request-password-reset",
    "/reset-password",
    "/send-verification-email",
    "/verify-email",
    "/is-username-available",
  ],
  plugins: [username({ displayUsername: false }), nextCookies()],
  databaseHooks: {
    session: {
      create: {
        before: async (session) => {
          const user = await prisma.user.findUnique({
            where: { id: session.userId },
            select: { active: true, academy: { select: { active: true } } },
          });
          if (!user || !user.active || !user.academy.active) {
            throw new APIError("FORBIDDEN", {
              message: "This account is disabled. Ask your teacher or the administrator.",
            });
          }
          return { data: session };
        },
      },
    },
  },
});

export type AuthSession = typeof auth.$Infer.Session;
