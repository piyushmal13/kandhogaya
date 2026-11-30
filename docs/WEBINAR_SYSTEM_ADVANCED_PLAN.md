# IFXTrades Advanced Webinar & Autonomous Briefing Plan

## 1. Root-Cause Findings (Resolved)

1. **CRM Auth Gap (`401 Unauthorized` in Webinars & Emailer):**
   - `Admin.tsx` authenticates owner/staff sessions via Supabase JWT (`Authorization: Bearer <jwt>`), whereas `WebinarController.isAuthorizedAdmin()` previously checked only `x-admin-key` or `req.user.role` without running JWT middleware.
   - **Fixed:** `WebinarController.isAuthorizedAdmin()` now delegates to `resolveCrmPrincipal(req)` and `hasCrmPermission(principal, "webinars")`, unifying CRM RBAC across `x-admin-key`, owner Google/Supabase login, and `WEBINAR_MANAGER` staff seats.
2. **Stale Seeded Rows & Past-Date Rendering (`WebinarHub.tsx`):**
   - Supabase `webinar_events` held 2 seeded rows from Nov 26 and Nov 30, 2026 (`12:11 PM IST`), while the legacy `webinars` table had 0 rows.
   - `WebinarHub.tsx` rendered every row from `/api/webinars` with `"100% Free Pass"` and `"Register 1-Click"` even after `scheduled_at` had passed.
   - **Fixed:** `WebinarHub.tsx` now computes live/upcoming/past status from both `webinar.status` and `scheduled_at`, showing `"Live Now"` / `"Join Live"`, `"100% Free Pass"` / `"Register 1-Click"`, or `"Session Completed"` / `"Watch Replay"` / `"View Schedule"` accurately.

---

## 2. Advanced System Architecture Roadmap

### Phase A: CRM Command Center & Single Source of Truth
- **Deprecate legacy `webinars` direct-Supabase reads** in unused legacy modules (`WebinarManager.tsx`, `WebinarScheduler.tsx`) and route all CRUD exclusively through `/api/admin/ops/webinars` (`WebinarController`).
- **Command Center Integration:** Surface live webinar registration velocity, show-up rate, and sponsor-attributed lead conversion inside `CrmCommandCenter.tsx` alongside the unified CRM pipeline.
- **Tombstone Cleanup & Seed Hygiene:** Archive or update the two November 2026 rows in `webinar_events` directly from CRM `Webinars & Emailer` (now unlocked via unified RBAC).

### Phase B: Autonomous Recurring Sunday Desk & Reminder Crons
- **Auto-Rollover Cron (`/api/cron/webinars-rollover`):** Every Monday at 00:00 UTC, automatically mark completed `weekend` briefings as `past`, attach any uploaded replay URL, and clone the next Sunday 14:00 UTC template as a draft or published session.
- **24h / 1h Reminder Pipeline:** Trigger automated Resend/SMTP + Telegram/WhatsApp reminders (using `crm_webinar_registrations` and `notification_queue`) with personalized `.ics` calendar attachments and UTM-tagged join links.

### Phase C: Sponsor ROI & Live Attendance Telemetry
- **Sponsor Attribution Binding:** Link each webinar `sponsor_deal_id` directly to `sponsor_deals` in `CrmGrowthService` so every registrant and live attendee automatically updates sponsor CPL/CPA metrics.
- **1-Click Check-In & Replay Gate:** Track `attended = true` when registrants click the live join link or watch the replay, automatically boosting their CRM lead score (`+35 HIGH_INTENT`) and triggering post-webinar broker IB follow-up sequences.
