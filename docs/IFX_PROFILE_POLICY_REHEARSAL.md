# Profile policy rehearsal, 21 December 2026

Base: 1d4edf9616ae57efdb1f81687fa3cf809d9ff73b. No hosted database, customer records or hosted keys used.

In a disposable PGlite 0.6.3 database with synthetic auth.uid(), auth.role(), anon, authenticated and service_role and two generated test identities, we loaded the identity/users portion of 20261023, journal_accounts/trades from 20261122, 20261124 quant journal, coupon section from 20261204, and 20261220 security hardening. Minimal auth.users and crm_persons stubs supplied only foreign keys. Granted normal SELECT, INSERT and UPDATE on users to authenticated for this fixture.

Before: C1–C6, C8, C10 passed. C7 and C9 returned 42P17 because the admin policy queried users from its own SELECT policy. C7 must fail specifically on the role trigger, not on recursive policy expansion.

After: all ten SQL equivalents passed, with separate checks for admin visibility and ordinary user isolation. A transaction rollback restored the prior RPC grant in the disposable fixture.

Before promotion:
- Verify current policy definition, target role, function ownership, table ownership and schema permissions against isolated staging. Abort on drift. Do not expose ifx_private in PostgREST.
- Run docs/STAGING_RLS_VERIFICATION_PLAN.md with real staging Auth tokens (JWT role authenticated, profile role user). C8 must use an unused synthetic profile ID. Check the stored C9 value, not the HTTP code alone.
- Confirm admin read scope, non-admin read scope and service calls. No production migration authorized by this rehearsal.
- Rollback in staging using the pre-migration policy snapshot before dropping the helper. Do not restore a recursive policy in production. Do not drop a shared schema.
