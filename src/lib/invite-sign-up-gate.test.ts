// @vitest-environment node
// Traceability: invite-registration
// REQ 6.1 -> it('rejects sign-up without an invite')
// REQ 6.2 -> it('rejects an unusable invite')
// REQ 6.3 -> it('creates the account and uses up the invite')
// REQ 6.4 -> it('releases the invite when account creation fails')
// REQ 6.5 -> it('lets server-side scripts create accounts without an invite')
//
// Runs the real Better Auth handler on an in-memory database.

import { describe, it, expect, vi } from "vitest";
import { betterAuth } from "better-auth";
import { memoryAdapter } from "better-auth/adapters/memory";
import type { IInviteRepository } from "@/domain/interfaces/invite-repository";
import type { InviteToken } from "@/domain/schemas/invite";
import { createInviteToken } from "@/test/fixtures/invite";
import { InviteService } from "./invite-service";
import { createInviteSignUpGate } from "./invite-sign-up-gate";

const BASE_URL = "http://localhost:3000";
const EMAIL = "invited@example.com";

function createInviteRepo(invites: InviteToken[]): IInviteRepository {
  return {
    create: vi.fn(),
    findByToken: async (token) => {
      const invite = invites.find((i) => i.token === token);
      return invite ? { ...invite } : null;
    },
    findByCreator: vi.fn(),
    markAsUsed: async (id) => {
      const invite = invites.find((i) => i.id === id);
      if (!invite || invite.usedAt) {return false;}
      invite.usedAt = new Date();
      return true;
    },
    markAsUnused: async (id) => {
      const invite = invites.find((i) => i.id === id);
      if (invite) {invite.usedAt = null;}
    },
    delete: vi.fn(),
  };
}

function setup(invites: InviteToken[], options: { failAccountCreation?: boolean } = {}) {
  const db: Record<string, { email?: string }[]> = {
    user: [],
    account: [],
    session: [],
    verification: [],
  };
  const gate = createInviteSignUpGate(new InviteService(createInviteRepo(invites)));
  const auth = betterAuth({
    baseURL: BASE_URL,
    secret: "test-secret-that-is-at-least-32-characters",
    database: memoryAdapter(db),
    emailAndPassword: { enabled: true },
    rateLimit: { enabled: false },
    logger: { disabled: true },
    hooks: gate.hooks,
    databaseHooks: {
      ...gate.databaseHooks,
      ...(options.failAccountCreation && {
        account: {
          create: {
            before: async () => {
              throw new Error("database unavailable");
            },
          },
        },
      }),
    },
  });
  const signUp = (body: Record<string, unknown>) =>
    gate.releaseInviteOnFailure(() =>
      auth.handler(
        new Request(`${BASE_URL}/api/auth/sign-up/email`, {
          method: "POST",
          headers: { "Content-Type": "application/json", origin: BASE_URL },
          body: JSON.stringify({ name: "New User", email: EMAIL, password: "SecurePass123!", ...body }),
        })
      )
    );
  return { auth, db, signUp };
}

describe("invite sign-up gate", () => {
  describe("good cases", () => {
    it("creates the account and uses up the invite", async () => {
      const invite = createInviteToken({ email: EMAIL });
      const { db, signUp } = setup([invite]);

      const res = await signUp({ inviteToken: invite.token });

      expect(res.status).toBe(200);
      expect(db.user).toHaveLength(1);
      expect(invite.usedAt).toBeInstanceOf(Date);
    });

    it("lets server-side scripts create accounts without an invite", async () => {
      const { auth, db } = setup([]);

      await auth.api.signUpEmail({
        body: { name: "First Owner", email: "owner@example.com", password: "SecurePass123!" },
      });

      expect(db.user).toHaveLength(1);
    });
  });

  describe("bad cases", () => {
    it.each([undefined, null, "", 42, { a: 1 }])(
      "rejects sign-up without an invite (inviteToken: %j)",
      async (inviteToken) => {
        const { db, signUp } = setup([]);

        const res = await signUp({ inviteToken });

        expect(res.status).toBe(403);
        expect((await res.json()).code).toBe("INVITE_REQUIRED");
        expect(db.user).toHaveLength(0);
      }
    );

    it.each([
      ["unknown", { token: "another-token" }],
      ["expired", { expiresAt: new Date(Date.now() - 1000) }],
      ["used", { usedAt: new Date() }],
      ["for another email", { email: "someone-else@example.com" }],
    ])("rejects an unusable invite (%s)", async (_label, overrides) => {
      const invite = createInviteToken({ email: EMAIL, token: "the-token", ...overrides });
      const usedAtBefore = invite.usedAt;
      const { db, signUp } = setup([invite]);

      const res = await signUp({ inviteToken: "the-token" });

      expect(res.status).toBe(403);
      expect((await res.json()).code).toBe("INVITE_INVALID");
      expect(db.user).toHaveLength(0);
      expect(invite.usedAt).toBe(usedAtBefore);
    });

    it("gives the same answer for registered and unregistered emails without an invite", async () => {
      const invite = createInviteToken({ email: EMAIL });
      const { signUp } = setup([invite]);
      await signUp({ inviteToken: invite.token });

      const registered = await signUp({});
      const unregistered = await signUp({ email: "nobody@example.com" });

      expect(registered.status).toBe(403);
      expect(await registered.json()).toEqual(await unregistered.json());
    });

    it("releases the invite when account creation fails", async () => {
      const invite = createInviteToken({ email: EMAIL });
      const { signUp } = setup([invite], { failAccountCreation: true });

      const res = await signUp({ inviteToken: invite.token });

      expect(res.ok).toBe(false);
      expect(invite.usedAt).toBeNull();
    });

    it("keeps the invite unused when the password is too short", async () => {
      const invite = createInviteToken({ email: EMAIL });
      const { db, signUp } = setup([invite]);

      const res = await signUp({ inviteToken: invite.token, password: "short" });

      expect(res.status).toBe(400);
      expect(db.user).toHaveLength(0);
      expect(invite.usedAt).toBeNull();
    });
  });

  describe("edge cases", () => {
    it("creates one account when the same invite is used twice at once", async () => {
      const invite = createInviteToken({ email: EMAIL });
      const { db, signUp } = setup([invite]);

      const results = await Promise.all([
        signUp({ inviteToken: invite.token }),
        signUp({ inviteToken: invite.token }),
      ]);

      expect(results.filter((r) => r.ok)).toHaveLength(1);
      expect(db.user).toHaveLength(1);
      expect(invite.usedAt).toBeInstanceOf(Date);
    });

    it("accepts the invited email in a different case", async () => {
      const invite = createInviteToken({ email: "Invited@Example.com" });
      const { signUp } = setup([invite]);

      const res = await signUp({ inviteToken: invite.token });

      expect(res.status).toBe(200);
    });

    it("does not affect signing in", async () => {
      const invite = createInviteToken({ email: EMAIL });
      const { auth, signUp } = setup([invite]);
      await signUp({ inviteToken: invite.token });

      const res = await auth.handler(
        new Request(`${BASE_URL}/api/auth/sign-in/email`, {
          method: "POST",
          headers: { "Content-Type": "application/json", origin: BASE_URL },
          body: JSON.stringify({ email: EMAIL, password: "SecurePass123!" }),
        })
      );

      expect(res.status).toBe(200);
    });
  });
});
