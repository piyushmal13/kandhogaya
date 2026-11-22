# Supabase Release Migration & RLS Verification

This checklist is a manual production gate. No migration in this repository has been pushed to a production Supabase project by this change.

## Versioned migrations

Apply in timestamp order:

1. `20261122_blog_comments.sql`
   - Creates/extends public blog comments and moderation audit columns.
   - Enables RLS; public reads are limited to approved comments.
   - Anonymous/authenticated visitors may only insert pending comments without moderation metadata.
   - Only users whose `public.users.role` is admin/editor/superadmin can read all comments or moderate.
2. `20261122_journal_trades.sql`
   - Creates journal accounts and trades.
   - Enforces authenticated owner isolation with `auth.uid() = user_id`.
   - Trade policies additionally verify that the referenced account belongs to the caller.
   - Unique ticket identity is `(user_id, account_id, ticket_number)`; null ticket numbers are allowed for manual trades without broker IDs.

## Apply to the intended project

```bash
npx supabase login
npx supabase link --project-ref <SUPABASE_PROJECT_REF>
npx supabase migration list
npx supabase db push
npx supabase migration list
```

Record the project ref, operator, timestamp, migration versions and CLI output in the release record. Do not paste service-role credentials into a terminal transcript or commit them.

## Verify RLS using two real test accounts

### Blog comments
- Anonymous visitor inserts a comment with status pending and no moderation fields.
- Anonymous visitor cannot insert status approved/rejected or supply moderated_at/moderated_by.
- Anonymous and ordinary authenticated readers can select approved comments only.
- Admin/editor/superadmin can select pending comments and update moderation status.
- Ordinary authenticated user cannot read pending comments or update moderation state.

### Journal
- User A can create/read/update/delete their own journal account and trades.
- User B cannot select User A's account/trades, update them, delete them, or insert a trade referencing User A's account.
- Anonymous users cannot select/insert/update/delete journal rows.
- Repeated MT5 imports with the same account ticket are idempotent.
- Same ticket number in a different account remains a distinct trade.
- Manual trades without a ticket remain insertable (ticket_number NULL).

## Operational cautions

- `journal_trades` has a foreign key to `journal_accounts`; deleting an account cascades its trades.
- The frontend uses the authenticated Supabase session and relies on RLS; never ship the service-role key to the browser.
- A successful `supabase db push` proves migration application only. It does not prove isolation; complete the account A/account B tests above.
- Keep production cutover blocked until the migration list and RLS tests are recorded as passed.
