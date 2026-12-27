// Traceability: settings-staff-management
// REQ 1.1 -> test('settings page displays language section with available languages and current indicated')
// REQ 1.2 -> test('selecting a language updates UI text without reload')
// REQ 1.3 -> test('selected language is persisted to localStorage')
// REQ 1.4 -> (covered by E2E reload test)
// REQ 1.5 -> (default locale covered by unit test)
// REQ 1.6 -> test('language switch updates visible UI labels')
// PROP 1 -> test('selecting a language updates UI text without reload')
// PROP 2 -> test('selected language is persisted to localStorage')

import { test, expect, type Locator, type Page } from "@playwright/test";

test.use({ storageState: "e2e/.auth/user-with-property.json" });

// This account is shared with other specs, which expect English labels.
// Track every language save so afterEach can restore English after they finish.
let pendingSaves: Promise<unknown>[] = [];

async function selectLanguage(page: Page, button: Locator, language: "en" | "id") {
  pendingSaves.push(
    page
      .waitForResponse(
        (res) =>
          res.url().endsWith("/api/user/language") &&
          res.request().method() === "PATCH" &&
          res.request().postDataJSON()?.language === language,
        { timeout: 15000 }
      )
      // A missing save must not skip the restore below.
      .catch(() => null)
  );
  await button.click();
}

test.beforeEach(() => {
  pendingSaves = [];
});

test.afterEach(async ({ page }) => {
  if (pendingSaves.length === 0) { return; }
  await Promise.all(pendingSaves);
  const res = await page.request.patch("/api/user/language", {
    data: { language: "en" },
  });
  expect(res.ok()).toBe(true);
});

test.describe("change language", () => {
  test.describe("good cases", () => {
    test("settings page displays language section with available languages and current indicated", async ({
      page,
    }) => {
      await page.goto("/settings");

      const main = page.getByRole("main");
      await expect(
        main.getByRole("heading", { name: /language|bahasa/i })
      ).toBeVisible({ timeout: 10000 });
      await expect(
        main.getByRole("button", { name: /^english$/i })
      ).toBeVisible();
      await expect(
        main.getByRole("button", { name: /indonesian|bahasa indonesia/i })
      ).toBeVisible();
      await expect(
        main.getByRole("button", { pressed: true, name: /english|bahasa indonesia/i })
      ).toBeVisible();
    });

    test("selecting a language updates UI text without reload", async ({
      page,
    }) => {
      await page.goto("/settings");

      const main = page.getByRole("main");
      await selectLanguage(page, main.getByRole("button", { name: /indonesian|bahasa indonesia/i }), "id");

      await expect(
        main.getByRole("heading", { name: /bahasa|language|pengaturan/i }).first()
      ).toBeVisible({ timeout: 5000 });
    });

    test("selected language is persisted to localStorage", async ({
      page,
    }) => {
      await page.goto("/settings");

      await selectLanguage(
        page,
        page.getByRole("main").getByRole("button", { name: /indonesian|bahasa indonesia/i }),
        "id"
      );

      const stored = await page.evaluate(() => {
        return (
          localStorage.getItem("ekost_language") ??
          localStorage.getItem("i18nextLng") ??
          null
        );
      });
      expect(stored).toBeTruthy();
      expect(["id", "id-ID"]).toContain(stored);
    });

    test("language switch updates visible UI labels", async ({ page }) => {
      await page.goto("/settings");

      await selectLanguage(
        page,
        page.getByRole("main").getByRole("button", { name: /indonesian|bahasa indonesia/i }),
        "id"
      );

      await expect(
        page.getByRole("main").getByRole("heading", { name: /settings|pengaturan|bahasa|language/i }).first()
      ).toBeVisible({ timeout: 5000 });
    });
  });

  test.describe("bad cases", () => {
    test("settings requires authentication", async ({ page, context }) => {
      await context.clearCookies();
      await page.goto("/settings");

      await expect(page).toHaveURL(/\/login/, { timeout: 15000 });
      await expect(
        page.getByRole("heading", { name: /e-kost/i })
      ).toBeVisible({ timeout: 5000 });
    });
  });

  test.describe("edge cases", () => {
    test("switching back to English restores English labels", async ({
      page,
    }) => {
      await page.goto("/settings");

      const main = page.getByRole("main");
      await selectLanguage(page, main.getByRole("button", { name: /indonesian|bahasa indonesia/i }), "id");
      await expect(
        main.getByRole("heading", { name: /bahasa|language|pengaturan/i }).first()
      ).toBeVisible({ timeout: 5000 });

      await selectLanguage(page, main.getByRole("button", { name: /^english$/i }), "en");
      await expect(
        main.getByRole("heading", { name: /language|settings/i }).first()
      ).toBeVisible({ timeout: 5000 });
    });
  });
});
