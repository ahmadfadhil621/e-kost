import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { inviteService } from "./invite-service-instance";
import { createInviteSignUpGate } from "./invite-sign-up-gate";
import { prisma } from "./prisma";

export const inviteSignUpGate = createInviteSignUpGate(inviteService);

export const auth = betterAuth({
  database: prismaAdapter(prisma, {
    provider: "postgresql",
    // Sign-up writes user, account and session; a failure must not leave a partial account.
    transaction: true,
  }),
  emailAndPassword: { enabled: true },
  hooks: inviteSignUpGate.hooks,
  databaseHooks: inviteSignUpGate.databaseHooks,
  user: {
    additionalFields: {
      timezone: {
        type: "string",
        required: false,
        input: false,
      },
    },
  },
  // Trust the current Vercel deployment origin (covers preview deployments)
  ...(process.env.VERCEL_URL && {
    trustedOrigins: [`https://${process.env.VERCEL_URL}`],
  }),
  // CI: disable rate limit so E2E (same IP) don't hit "Too many requests"
  ...(process.env.CI && { rateLimit: { enabled: false } }),
  session: {
    expiresIn: 60 * 60 * 24 * 30, // 30 days
    cookieCache: {
      enabled: true,
      maxAge: 5 * 60, // 5 minutes
    },
  },
});
