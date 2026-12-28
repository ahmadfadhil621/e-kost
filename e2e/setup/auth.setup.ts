import { test as setup, expect, type Page } from "@playwright/test";
import { requireEnv } from "../helpers/dev-user";
import { ensureSignedUp, signUpWithInvite } from "../helpers/sign-up";

const authFile = "e2e/.auth/user.json";
const authLogoutFile = "e2e/.auth/user-logout.json";

const E2E_USER_NAME = "E2E Test User";
const E2E_USER_EMAIL = `e2e-setup-${Date.now()}@test.com`;
const E2E_USER_PASSWORD = "TestPass123!";

const E2E_LOGOUT_USER_NAME = "E2E Logout User";
const E2E_LOGOUT_USER_EMAIL = `e2e-logout-${Date.now()}@test.com`;
const E2E_LOGOUT_USER_PASSWORD = "TestPass123!";

async function createAndAuthUser(
  page: Page,
  baseURL: string,
  name: string,
  email: string,
  password: string
): Promise<void> {
  await signUpWithInvite(baseURL, { name, email, password });

  // Sign in to get a session cookie on this page context
  const signInRes = await page.request.post(`${baseURL}/api/auth/sign-in/email`, {
    headers: { origin: baseURL },
    data: { email, password, rememberMe: true },
  });

  expect(signInRes.ok(), `Sign-in failed for ${email}: ${await signInRes.text()}`).toBe(true);

  // Navigate to / to confirm session is active
  await page.goto("/");
  await page.waitForURL((url) => url.pathname === "/", { timeout: 30000 });
}

setup("authenticate", async ({ page, browser, baseURL }) => {
  setup.setTimeout(120000);
  const base = baseURL ?? "http://localhost:3000";

  // ── Step 1: Create and authenticate main E2E user ────────────────────────
  await createAndAuthUser(page, base, E2E_USER_NAME, E2E_USER_EMAIL, E2E_USER_PASSWORD);
  await page.context().storageState({ path: authFile });

  // ── Step 2: Create demo user (needed for demo-login E2E tests) ───────────
  const demoPassword = requireEnv("DEMO_PASSWORD");
  await ensureSignedUp(base, { name: "Demo User", email: "demo@ekost.app", password: demoPassword });

  // ── Step 3: Create dedicated logout user ─────────────────────────────────
  // A separate user means logout tests don't invalidate the main E2E session.
  const logoutCtx = await browser.newContext();
  const logoutPage = await logoutCtx.newPage();
  try {
    await createAndAuthUser(
      logoutPage, base,
      E2E_LOGOUT_USER_NAME, E2E_LOGOUT_USER_EMAIL, E2E_LOGOUT_USER_PASSWORD
    );
    await logoutCtx.storageState({ path: authLogoutFile });
  } finally {
    await logoutCtx.close();
  }
});
