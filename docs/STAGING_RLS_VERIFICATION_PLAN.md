# Isolated Staging Database Verification Plan (P0-C / Supabase RLS)

**Scope:** Verify `supabase/migrations/20261220_infinity_v6_p0_security_hardening.sql` and existing journal/user RLS policies in an **isolated staging Supabase project** only. **Never run against production or touch real customer records.**

---

## 1. Synthetic Test Identities
Provision four isolated identities in staging:
- **User A:** synthetic `authenticated` JWT (`sub = <USER_A_UUID>`, `role = 'user'`)
- **User B:** synthetic `authenticated` JWT (`sub = <USER_B_UUID>`, `role = 'user'`)
- **Anon:** Supabase `anon` key (no user JWT)
- **Service Role:** Supabase `service_role` key (server-side only)

---

## 2. Pre-Migration Baseline Snapshot
Capture current effective privileges before applying `20261220_infinity_v6_p0_security_hardening.sql`:
```sql
SELECT routine_schema, routine_name, grantee, privilege_type
FROM information_schema.routine_privileges
WHERE routine_schema = 'public'
  AND routine_name IN ('get_trader_quant_edge', 'redeem_crm_coupon');
```

---

## 3. Post-Migration Acceptance Matrix

| Check | Actor | Action | Expected Result |
|---|---|---|---|
| `C1` | `anon` | `POST /rest/v1/rpc/get_trader_quant_edge` with `p_user_id = <USER_A_UUID>` | **401 / 403 Permission Denied** (`EXECUTE` revoked from `PUBLIC`, `anon`, `authenticated`) |
| `C2` | `User A` | `POST /rest/v1/rpc/get_trader_quant_edge` with `p_user_id = <USER_B_UUID>` | **401 / 403 Permission Denied** (`EXECUTE` restricted to `service_role`) |
| `C3` | `User A` | `POST /rest/v1/rpc/get_trader_quant_edge` with `p_user_id = <USER_A_UUID>` | **401 / 403 Permission Denied** (server-only via `JournalSyncController`) |
| `C4` | `service_role` | `get_trader_quant_edge(<USER_A_UUID>, 90)` | **200 OK** (`JournalSyncController` preserved) |
| `C5` | `anon` / `User A` | `POST /rest/v1/rpc/redeem_crm_coupon` | **401 / 403 Permission Denied** (`EXECUTE` revoked from `anon` & `authenticated`) |
| `C6` | `service_role` | `redeem_crm_coupon(...)` with synthetic test coupon | **200 OK** (`SubscriptionController` preserved) |
| `C7` | `User A` | `PATCH /rest/v1/users?id=eq.<USER_A_UUID>` with `{"role":"admin"}` | **Error** (`Access Denied: Role changes require server administration`) |
| `C8` | `User A` | `POST /rest/v1/users` with `{"id":"<USER_A_UUID>","role":"admin"}` | **Error** (`Access Denied: Role assignment requires server administration`) |
| `C9` | `User A` | `PATCH /rest/v1/users?id=eq.<USER_A_UUID>` with `{"full_name":"Synthetic A"}` | **200 OK** (non-role profile update preserved) |
| `C10` | `User A` | `SELECT * FROM journal_trades` / `journal_accounts` | **Only User A rows** (zero User B rows) |

---

## 4. Rollback Drill
Confirm the migration rollback SQL cleanly restores prior grants if required, then re-apply and verify `C1`–`C10` pass before requesting owner approval.
