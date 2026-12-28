# Invite-Only Registration Requirements

## Overview
Gate `/register` behind a valid invite token. Only users with a valid invite link can create accounts.

## Requirements

### REQ 1: Token Validation
- REQ 1.1: Valid token returns invite data (email, role, propertyId, expiresAt)
- REQ 1.2: Unknown token returns InviteNotFoundError
- REQ 1.3: Expired token returns InviteExpiredError
- REQ 1.4: Already-used token returns InviteAlreadyUsedError

### REQ 2: Invite Creation
- REQ 2.1: Owner can create invite with email, role, and optional propertyId
- REQ 2.2: expiresAt is set to now + expiresInDays * 24h
- REQ 2.3: A UUID token is generated for each invite

### REQ 3: Token Redemption
- REQ 3.1: Redeeming a token marks it as used and returns invite data
- REQ 3.2: An invite can be redeemed only with the email it was issued for (case is ignored)
- REQ 3.3: If two sign-ups use the same invite at once, only one succeeds
- REQ 3.4: An invite claimed by a sign-up that then fails becomes usable again

### REQ 4: Invite Listing
- REQ 4.1: Owner can list all invites they created

### REQ 5: Invite Revocation
- REQ 5.1: Owner can revoke a pending invite they created
- REQ 5.2: Cannot revoke an invite created by another owner (ForbiddenError)
- REQ 5.3: Cannot revoke an already-used invite

### REQ 6: Server-Side Enforcement (#141)
- REQ 6.1: The sign-up endpoint rejects requests without an invite (403 `INVITE_REQUIRED`)
- REQ 6.2: It rejects an unknown, expired or used invite, or one for another email (403 `INVITE_INVALID`)
- REQ 6.3: Account creation and invite redemption happen in the same request
- REQ 6.4: If account creation fails, no partial account remains and the invite is released
- REQ 6.5: Server-side scripts (`seed-owner`, `seed-demo`) can create accounts without an invite

## Out of Scope
- A separate staff role for invites. Staff register with the same kind of invite; the property owner then adds them to a property by email.

## Definition of Done
- [ ] InviteService passes all unit tests
- [ ] API routes (create, list, validate, revoke) work correctly
- [ ] `/register` page requires a valid invite token
- [ ] Seed script creates the first owner without an invite
- [ ] i18n keys added for en + id
