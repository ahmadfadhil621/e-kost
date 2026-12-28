# Development Log

Short record of what happened, what was decided, and what comes next. Newest entry first.

This repo is public: do not include credentials, personal data, or details of unfixed security problems.

---

## 2026-12-28: #137 applied, #141 CI fix pushed

**Status:** the #137 database change is live. Its script and README note are in PR #153. A fix for the CI failure on #141 (PR #152) is pushed; both PRs wait for CI and merge.

### Done

- Added `scripts/enable-rls.sql`, tested it on a throwaway local Postgres, and the owner ran it in Supabase.
- Verified afterwards: all 17 tables are covered, and the live site can still query the database. Logged-in pages were not tested.
- README checklist item ticked, with a note to run the script again for new tables.
- PR #152: `src/test/setup.ts` now cleans the session store before jsdom goes away. No assertions changed. `nanostores` is a dev dependency for this.
- The login and registration form tests had a similar leftover one-second timer, now removed.

### Findings

- CI on PR #152 failed twice in the Vitest job with `target.removeEventListener is not a function`. All tests that ran passed (1,568), but E2E was skipped both times.
- The error comes from Better Auth's session store, which cleans up about a second after unmount. If the test file has finished, jsdom is already gone. It was reported in a different page test each time (rooms, then tenants).
- It is a race, so it can hit any branch. Four page tests use the real session hook. Reproduced locally by delaying the end of jsdom teardown by 1.5 seconds: 6 errors before the fix, none after.
- The 10,000-row export test can pass the 5-second limit when the machine is overloaded. It passes on its own.

### Next

1. Open a property on the live site while logged in and check that rooms and tenants load
2. Merge PR #153, which closes #137
3. PR #152: check that CI passes, including E2E, which has not run on it before. Merge it, then register once on the live site with a real invite. Expect a small conflict in this file
4. Decide on #143 before pilot users join

---

## 2026-12-28: #150 merged and live

**Status:** Dependabot PR #150 merged into `main` (`e0dc421`) and deployed to production.

### Done

- Updated `esbuild` to 0.28.2 and `tsx` to match. CI passed on the branch after it was brought up to date with `main`.
- `npm audit` no longer reports `esbuild`, so its entry is removed from `security-decisions.md`.

### Findings

- `npm audit` still reports `unzipper` and `uuid`, both through `exceljs` and both already accepted in `security-decisions.md`.
- Dependabot's own update runs for `uuid` can fail; the last one before the merge did. The cause was not confirmed.
- #143 got an outside comment with two useful points, checked against the code:
  - Seven API routes use a bare `catch {` and return a 500, and most other catches also return a 500 without logging. A shared helper that logs the error and returns the 500 would cover all of them. Report only 500s, not 400s or 403s.
  - An uptime check that runs a real database query can also serve as the keep-alive in #140. It does not replace backups.
- The comment also promotes the author's own error tracker. No tracker has been chosen.

### Next

1. Click the demo login button once on the live site
2. Run `npm install` locally to pick up the new `esbuild` and `tsx`
3. #141
4. Consider doing #143 before pilot users join, although it is marked medium

---

## 2026-12-27: #138 merged and live

**Status:** PR #151 merged into `main` (`b1b9671`) and deployed to production. #138 is done.

### Done

- CI on the PR passed: lint, Vitest and E2E (555 passed, 6 skipped).
- Finished the test account review.

### Next

1. Click the demo login button once on the live site; it was not tested, because it resets the demo data
2. Before running E2E locally, add `DEMO_PASSWORD`, `E2E_DEV_EMAIL` and `E2E_DEV_PASSWORD` to `.env`, and the dev email to `DEV_EMAILS`
3. Review #150
4. #141

---

## 2026-12-27: #138 E2E dev user setup

**Status:** PR #151 is open from branch `chore/e2e-dev-user-setup-138`. The CI result was not in yet when this was written.

### Done

- The dev user setup reuses the existing property and creates one only if there is none. Two consecutive runs left exactly one.
- The setup and `scripts/seed-demo.ts` read account passwords from the environment and stop with a clear message if one is missing. The variables are listed in `.env.example`.
- `ci.yml` generates the account passwords on each run (approved).
- Removed an unused test account.
- Lint and Vitest pass (1,544 passed, 1 skipped). The setup and the 8 currency specs pass against a temporary in-memory database. The full E2E suite runs in CI.

### Next

1. Check CI on #151, then merge
2. Finish the test account review; it needs access to the Vercel project
3. #141

---

## 2026-12-27: #136 merged and live

**Status:** PR #149 merged into `main` (`80b4d5c`) and deployed to production. #136 is closed.

### Done

- CI on the PR passed: lint, Vitest (1,536 passed, 1 skipped) and E2E (555 passed, 6 skipped).
- Checked the live site: the login and register pages load, signed-out visitors are sent to login, and a sign-in with a made-up account is rejected normally. A real sign-in was not tested.
- Turned on Dependabot alerts and security fixes. The monthly health check workflow is active.

### Findings

- Dependabot reports three open alerts: `unzipper` (high), `uuid` (moderate) and `esbuild` (low). All three are already accepted in `security-decisions.md`.
- Dependabot opened #150 to update `esbuild` and `tsx`. If it is merged, remove the `esbuild` entry from `security-decisions.md`.

### Next

1. Sign in once on the live site with a real account
2. Review #150
3. #138 and #141

---

## 2026-12-27: #136 step 4, `mysql2` override

**Status:** checked locally, committed and pushed on branch `chore/dependency-upgrade-136`. The PR is not open yet; E2E runs in CI once it is.

### Done

- Added an override for `mysql2` (`^3.27.0`). The Prisma CLI pins an older version with a high-severity advisory.
- Tried the same for `unzipper` 0.12.5 and dropped it: the production build fails because `@aws-sdk/client-s3` is not installed.
- `npm audit` is down to 4 findings: `unzipper` and its parent `exceljs` (high), `uuid` (moderate) and `esbuild` (low). All are recorded in `security-decisions.md`.
- Lint, the production build and Vitest pass (1,536 passed, 1 skipped). The built app passes the same check against a temporary database as in step 3.

### Findings

- One Vitest run printed `target.removeEventListener is not a function` while every test passed. It did not come back in three more runs. The likely source is `better-auth` 1.7 cleaning up after a test page has closed; this is not confirmed.

### Next

1. Open the PR and let CI run E2E
2. After the merge: enable Dependabot alerts and security fixes, and the monthly health check
3. #138 and #141

---

## 2026-12-27: #136 step 3, `npm audit fix`

**Status:** checked locally and committed on branch `chore/dependency-upgrade-136`. The PR is not open yet.

### Done

- Ran `npm audit fix` without `--force`. `npm audit` went from 38 findings to 6. The 4 high ones come from `mysql2` and `unzipper`. All direct dependencies stay on their current major version.
- Moved `@prisma/client` and `@prisma/adapter-pg` to 7.10.1, because the audit fix updated only the Prisma CLI.
- Limited the `effect` override to `^3.22.6`. The old `>=3.20.0` pulled in version 4.
- Lint and the production build pass. Vitest: 1,536 passed, 1 skipped, with the export tests run separately. E2E has not run on this version.
- Tested the built app against a temporary in-memory database: sign-up, sign-in, creating a property, room, tenant and expense, the dashboard and the expense XLSX export work.

### Findings

- The `effect` override is still needed: Prisma 7.10.1 pins 3.20.0, which has a high-severity advisory.

### Next

1. Overrides for `mysql2` and `unzipper`; then open the PR
2. #138 and #141

---

## 2026-12-27: #136 step 2, `better-auth` 1.7.32

**Status:** checked locally, committed (`18fa038`) and pushed on branch `chore/dependency-upgrade-136`. The PR is not open yet.

### Done

- Upgraded `better-auth` from 1.5.6 to 1.7.32. `zod` moved from 4.3.6 to 4.6.7 with it. No app code or schema change was needed.
- Lint and the production build pass. In the full Vitest run, 7 tests in 5 files timed out under load; those files pass when rerun with fewer workers (90 of 90).
- Tested login on the built app against a temporary in-memory database. Passwords and sessions created by 1.5.6 still work. Sign-up, sign-in, renaming and sign-out work. E2E has not run on this version.

### Next

1. `npm audit fix`, then the overrides, as separate commits; then open the PR
2. #138 and #141

---

## 2026-12-27: #136 step 1, `next` 16.5.3

**Status:** #146 is merged (`2f2175c`). The `next` upgrade is checked locally and committed (`4f22ee7`) on branch `chore/dependency-upgrade-136`, not pushed yet. `better-auth` has not been started.

### Done

- Upgraded `next` from 16.2.4 to 16.5.3.
- Added `tsconfig.build.json` and pointed `next.config.mjs` at it, because the first build on the new version failed.
- Lint is clean and the production build passes. Signed out, the built app serves the login and register pages and redirects protected pages. E2E has not run on this version; it runs in CI once there is a PR.
- Six export tests failed in the full Vitest run, with lint and the build running at the same time. Their four files pass when run alone (82 of 82).

### Findings

- Next 16.5 type-checks every file in the tsconfig, including tests. Test and spec files already contain 353 type errors; app code has none. The new config leaves out only `*.test.*` and `*.spec.*` files, as Next did before.

### Next

1. Upgrade `better-auth`, then `npm audit fix`, then the overrides, as separate commits; then open the PR
2. #138 and #141

---

## 2026-12-27: CI repair, PR #146

**Status:** #146 is merged. E2E: 555 passed, 0 failed, 6 skipped.

### Done

- Merged #130 and #132. CI on `main` is red, but not because of them: `ubuntu-latest` moved to Ubuntu 26.04, which Playwright 1.58.2 does not support, so no E2E tests ran.
- Opened #146: pins both `ci.yml` jobs to `ubuntu-26.04` and upgrades Playwright to 1.66.1. The browser installs and E2E runs again.
- Created #147: extend the monthly health check (Ubuntu runner, Playwright, Node end of support, overrides). Deferred until after go-live.
- Fixed the 33 E2E failures (commit `1347b4c`): language saves go out one at a time and can finish if the page closes; `change-language.spec.ts` sets the shared account back to English after each test. Lint is clean and Vitest passes (1,536 passed, 1 skipped).
- Created #148: make stuck E2E actions fail after 15 seconds. Deferred until after go-live.

### Findings

- The 33 failures share one cause: the shared E2E account was saved as Indonesian on the server, while the tests look for English labels. The failure traces confirm the saved value.
- `change-language.spec.ts` switches that account to Indonesian. Only its last test switches back, and it does not wait for the save. Whether that save was cut off or arrived out of order is not known.
- `LanguageSelector.tsx` had the same weakness for real users: a quick page close or double switch could store the wrong language. A second save still waiting its turn can still be lost if the page closes.
- The 81-minute E2E step came from the failures, not the suite size. Stuck clicks waited for the 90-second test limit, twice per test. The green run took 6.4 minutes, and all of CI took 11.

### Decisions

- Go-live comes first; E2E speed work waits.
- Do not split E2E across several runners while the suite takes about 6 minutes.

### Next

1. Approve and merge #146
2. Start #136 from the updated `main`, then #138 and #141
3. User: #137 (database checklist, in Supabase), #139 (production settings, in Vercel), #140 (Supabase plan and backups)
4. Move off Node 22 before its support ends on 2027-04-30

---

## 2026-12-27: #136 dependency upgrade, scoped and approved

**Status:** plan approved. No dependency has been upgraded yet.

### Done

- Tried the upgrade on a scratch copy of the lockfile. It works within current major versions, and `better-auth` 1.7 should need no schema change (from reading its code, not yet run).
- Baseline: lint clean, all Vitest tests pass. Three 10,000-row export tests time out if the machine is overloaded; they pass when run on their own.
- Merged #129. #130 and #132 are still open: the `gh` login lacks the `workflow` scope needed to merge them.

### Decisions

- Work on a branch and open a PR. E2E runs in CI only, using the existing tests. No feature spec folder.
- Update only what `npm audit --omit=dev` flags, within current majors. Prisma 8, ESLint 10, TypeScript 7 and Vitest 5 are out of scope.
- Use `overrides` for transitive packages the normal upgrade does not fix. If one breaks something, drop it and record it in `docs/security-decisions.md`.

### Next

1. Merge #130 and #132 after `gh auth refresh -h github.com -s workflow`
2. Branch from the updated `main`; upgrade `next`, then `better-auth`, then the rest, as separate commits
3. After the upgrade is merged: enable Dependabot alerts and security fixes, and the monthly health check

---

## 2026-12-27: Project check-in and pilot planning

**Goal:** open the live app to a small group of pilot landlords. Tracked in #145.

### Status

- Last feature work was on 2026-05-12 (finance XLSX exports, cashflow colors). `main` matches production.
- Vitest: 1,533 passed, 1 skipped. Lint clean. The E2E suite was not run.
- README phases 0–8 are complete. Many `specs/*/tasks.md` checklists were never ticked, so they do not show real progress.

### Done

- Restored the paused Supabase project. The live app can reach its database again; login was not tested.
- Deleted 172 empty properties left behind by local E2E runs. Demo and dev data were kept.
- Created issues #136–#145.

### Decisions

- No separate E2E database for now, because the database holds only demo and dev data. Fix the setup so it reuses its property (#138).
- Move local E2E runs to a local Postgres before real user data is stored.
- Recommended pilot size: 2–3 landlords, who keep their existing records in parallel for the first month.

### Next

1. #136: upgrade dependencies, starting with `next` and `better-auth`
2. #137–#141: remaining work before inviting anyone
3. #142–#144: early in the pilot

### Open questions

- Supabase Pro, or the free tier with a keep-alive query and manual exports? (#140)
- How should staff be invited? Invites only support the owner role today. (#141)
- Which email provider should password resets use? (#142)
- Can #28 (XLSX export) be closed?
