# Invite-Only Registration Design

## Domain Layer
- `src/domain/schemas/invite.ts` — Zod schemas for InviteToken, CreateInviteInput
- `src/domain/interfaces/invite-repository.ts` — IInviteRepository interface

## Service Layer
- `src/lib/invite-service.ts` — InviteService with create/validate/redeem/release/list/revoke
- `src/lib/invite-sign-up-gate.ts` — Better Auth hooks that call InviteService during sign-up

## Repository Layer
- `src/lib/repositories/prisma/prisma-invite-repository.ts` — STUB (schema migration pending)

## API Routes
- `POST /api/invites` — create invite (authenticated)
- `GET /api/invites` — list invites for current user (authenticated)
- `GET /api/invites/validate?token=xxx` — validate token (public)
- `POST /api/auth/sign-up/email` — takes `inviteToken` next to the Better Auth fields; checks and redeems the invite
- `DELETE /api/invites/[id]` — revoke invite (authenticated)

## Sign-Up Flow
1. `hooks.before` checks the invite and its email before Better Auth looks up the account, so callers without an invite cannot find out which emails are registered.
2. `databaseHooks.user.create.before` redeems the invite with a conditional update. It runs for every account created over HTTP, so a sign-up method added later is rejected until it supports invites.
3. User, account and session are written in one transaction (`transaction: true`).
4. If the response is not successful, the auth route releases the invite it claimed. If the server stops between steps 2 and 4, the invite stays used and has to be issued again.

E2E accounts register the same way: `e2e/helpers/sign-up.ts` writes the invite to the test database. The app has no bypass.

## UI Components
- `src/app/(auth)/register/page.tsx` — reads `?token` from URL
- `src/components/auth/registration-form.tsx` — validates invite, pre-fills email
- `src/components/settings/InviteSection.tsx` — owner invite management UI

## i18n Keys
- `auth.register.inviteRequired`
- `auth.register.inviteInvalid`
- `auth.register.inviteLoading`
- `auth.register.emailPreFilled`
- `settings.invites.*`

## Correctness Properties
- Token is a UUID (unforgeable)
- Expired tokens are rejected (time-bounded)
- Used tokens cannot be reused (one-time use)
- Only creator can revoke their invites
