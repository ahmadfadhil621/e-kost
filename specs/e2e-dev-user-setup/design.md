# E2E dev user setup: design (issue #138)

`e2e/helpers/dev-user.ts` holds the logic so that Vitest can test it without a browser:

- `requireEnv(name)` returns the value or throws an error that names the variable
- `ensureDevProperty(request, baseURL)` calls `GET /api/properties`; if the list is empty, it calls `POST /api/properties`. Returns the property id.

| Variable | Used by |
|----------|---------|
| `E2E_DEV_EMAIL`, `E2E_DEV_PASSWORD` | `e2e/setup/auth-dev-user.setup.ts` |
| `DEMO_PASSWORD` | `e2e/setup/auth.setup.ts`, `scripts/seed-demo.ts`, demo login route |

If `DEV_EMAILS` is set, it must include `E2E_DEV_EMAIL`, or the currency specs fail. The email must not end in `@test.com`, because the teardown deletes those accounts.

CI uses a new database for each run, so it can generate the passwords at run time.
