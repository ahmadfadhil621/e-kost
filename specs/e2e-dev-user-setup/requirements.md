# E2E dev user setup: requirements (issue #138)

- **REQ 1.1** — The setup reuses the dev user's existing property and creates one only if there is none
- **REQ 1.2** — Two consecutive runs leave exactly one dev property
- **REQ 1.3** — The setup fails if properties cannot be listed or created
- **REQ 2.1** — Passwords of persistent accounts (dev user, demo user) come from environment variables, with no fallback in the code
- **REQ 2.2** — If a variable is missing or blank, the setup fails and names it
- **REQ 2.3** — `.env.example` lists the variables without values

Out of scope: accounts ending in `@test.com`. They are created per run and removed by the teardown.
