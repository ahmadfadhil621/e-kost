import { AsyncLocalStorage } from "node:async_hooks";
import { APIError, createAuthMiddleware } from "better-auth/api";
import {
  InviteAlreadyUsedError,
  InviteEmailMismatchError,
  InviteExpiredError,
  InviteNotFoundError,
  type InviteService,
} from "./invite-service";

type GateContext = { request?: Request; body?: unknown } | null;

const SIGN_UP_PATH = "/sign-up/email";

function readField(body: unknown, field: string): string {
  const value = (body as Record<string, unknown> | null | undefined)?.[field];
  return typeof value === "string" ? value : "";
}

/** Runs an invite check and turns its errors into the 403 responses the register page understands. */
async function checkInvite<T>(token: string, check: () => Promise<T>): Promise<T> {
  if (!token) {
    throw new APIError("FORBIDDEN", {
      code: "INVITE_REQUIRED",
      message: "Registration requires a valid invite",
    });
  }
  try {
    return await check();
  } catch (err) {
    if (
      err instanceof InviteNotFoundError ||
      err instanceof InviteExpiredError ||
      err instanceof InviteAlreadyUsedError ||
      err instanceof InviteEmailMismatchError
    ) {
      throw new APIError("FORBIDDEN", {
        code: "INVITE_INVALID",
        message: "Invite is invalid or has expired",
      });
    }
    throw err;
  }
}

/**
 * Better Auth hooks that allow an account to be created over HTTP only with a valid invite.
 * Direct `auth.api` calls carry no request: those are our own scripts (seed-owner, seed-demo).
 */
export function createInviteSignUpGate(
  service: Pick<InviteService, "validateForEmail" | "redeemToken" | "releaseInvite">
) {
  const claims = new AsyncLocalStorage<{ inviteId?: string }>();

  return {
    hooks: {
      // Checked before Better Auth looks up the email, so that a caller without
      // an invite cannot find out which emails are registered.
      before: createAuthMiddleware(async (ctx) => {
        if (ctx.path !== SIGN_UP_PATH || !ctx.request) {return;}
        const token = readField(ctx.body, "inviteToken");
        await checkInvite(token, () => service.validateForEmail(token, readField(ctx.body, "email")));
      }),
    },
    databaseHooks: {
      user: {
        create: {
          before: async (user: { email: string }, ctx: GateContext) => {
            if (ctx && !ctx.request) {return;}
            const token = readField(ctx?.body, "inviteToken");
            const invite = await checkInvite(token, () => service.redeemToken(token, user.email));
            const claim = claims.getStore();
            if (claim) {claim.inviteId = invite.id;}
          },
        },
      },
    },
    /** Wraps the auth handler: an invite claimed by a request that then fails becomes usable again. */
    releaseInviteOnFailure(handle: () => Promise<Response>): Promise<Response> {
      const claim: { inviteId?: string } = {};
      return claims.run(claim, async () => {
        let succeeded = false;
        try {
          const response = await handle();
          succeeded = response.ok;
          return response;
        } finally {
          if (!succeeded && claim.inviteId) {
            await service.releaseInvite(claim.inviteId).catch((err) => {
              console.error("Could not release invite after failed sign-up", err);
            });
          }
        }
      });
    },
  };
}
