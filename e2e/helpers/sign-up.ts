import pg from "pg";

/** Creates the invites. It has no password, so nobody can log in as it. Removed by teardown (@test.com). */
const INVITER_EMAIL = "e2e-inviter@test.com";

interface NewUser {
  name: string;
  email: string;
  password: string;
}

/**
 * Writes an invite straight to the test database. The API needs a logged-in dev
 * account to create one, and the first E2E account has nobody to invite it.
 */
export async function seedInvite(email: string): Promise<string> {
  const token = crypto.randomUUID();
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    const inviter = await client.query<{ id: string }>(
      `INSERT INTO "user" (id, name, email, "updatedAt") VALUES ($1, 'E2E Inviter', $2, now())
       ON CONFLICT (email) DO UPDATE SET "updatedAt" = now() RETURNING id`,
      [crypto.randomUUID(), INVITER_EMAIL]
    );
    await client.query(
      `INSERT INTO "invite_token" (id, token, email, role, "expiresAt", "createdBy")
       VALUES ($1, $2, $3, 'owner', now() + interval '1 day', $4)`,
      [crypto.randomUUID(), token, email, inviter.rows[0].id]
    );
  } finally {
    await client.end();
  }
  return token;
}

/** Sends a sign-up request. Uses plain fetch, so the new session does not replace the test's cookies. */
export function postSignUp(
  baseURL: string,
  body: NewUser & { inviteToken?: string }
): Promise<Response> {
  return fetch(`${baseURL}/api/auth/sign-up/email`, {
    method: "POST",
    headers: { "Content-Type": "application/json", origin: baseURL },
    body: JSON.stringify(body),
  });
}

/** Invites the user and signs them up, like a real registration. */
export async function signUpWithInvite(baseURL: string | undefined, user: NewUser): Promise<void> {
  const res = await postSignUp(baseURL ?? "http://localhost:3000", {
    ...user,
    inviteToken: await seedInvite(user.email),
  });
  if (!res.ok) {
    throw new Error(`Sign-up failed for ${user.email}: ${res.status} ${await res.text()}`);
  }
}

/** Same as signUpWithInvite, for accounts that may be left over from an earlier run. */
export async function ensureSignedUp(baseURL: string | undefined, user: NewUser): Promise<void> {
  const res = await postSignUp(baseURL ?? "http://localhost:3000", {
    ...user,
    inviteToken: await seedInvite(user.email),
  });
  // 422 = already exists
  if (!res.ok && res.status !== 422) {
    throw new Error(`Sign-up failed for ${user.email}: ${res.status} ${await res.text()}`);
  }
}
