# iFXTrades OS — Protected Surfaces

This document outlines the critical subsystems, boundaries, and data structures within the iFXTrades OS repository that are classified as **PROTECTED SURFACES**. 

Modification of these surfaces carries extreme risk to production stability, data integrity, user security, or compliance. They must not be altered during routine intelligence/distribution enhancements without explicit architectural review.

## 1. Core Data & Production Systems

### `content_posts` (Legacy Public Read Table)
- **Why it is protected:** This table drives the active, live production website. Modifying its schema or mutating its data via background OS tasks risks breaking the live user experience. The iFXTrades OS must strictly use additive tables (`ifx_*`) and treat `content_posts` as a legacy, read-compatible target only when explicitly bridging data.

### Production Supabase Tables (`leads`, `users`, `affiliate_codes`, etc.)
- **Why it is protected:** These tables contain live PII, authentication states, and financial tracking data. Intelligence and distribution systems have absolutely no legitimate reason to mutate core user profiles or affiliate mappings.

### Legacy News Seed Pipeline (decommissioned)
- **Why it was protected:** The former `scripts/seed-news-pipeline.ts` deleted every `content_posts` row with a null author, then generated hundreds of synthetic article variations with injected affiliate content.
- **Disposition:** The executable script has been deleted from the repository. The production `content_posts` table remains protected; no table data or schema was changed.

## 2. Business Logic & Security

### Payment Systems (`server-api/controllers/PaymentController.ts`, Stripe integrations)
- **Why it is protected:** Handles live financial transactions and subscription lifecycle events. Altering this logic risks revenue loss, failed webhook verification, or unauthorized access to premium institutional features.

### CRM & Revenue System (`src/services/crm/revenueSystem.ts`)
- **Why it is protected:** Responsible for business intelligence and partner payouts. Modifications could corrupt affiliate tracking and internal financial dashboards.

### Authentication (Supabase Auth, JWT verification)
- **Why it is protected:** Protects user sessions and admin operations. Bypassing or modifying token validation risks privilege escalation and unauthorized access to the Operations Command Center.

## 3. Operational Safety Controls

### `DistributionSafetyGuard` (`ifx-os/engine/distribution/safety/distributionSafetyGuard.ts`)
- **Why it is protected:** This is the absolute final gate preventing unauthorized external network dispatches. It enforces SHADOW mode. Bypassing this guard could result in the system spamming real users, leading to API bans and reputational damage.

### Global Kill Switch
- **Why it is protected:** The emergency stop mechanism must remain robust, testable, and immediately accessible. Any change that makes the kill switch conditional or asynchronous defeats its purpose.

### Provider Credentials & Production Environment Secrets (`.env`)
- **Why it is protected:** Hardcoding, logging, or exposing provider tokens (Telegram Bot APIs, WhatsApp Cloud APIs, Supabase Service Role Keys, Stripe Secrets) leads to immediate system compromise. They must remain strictly injected at runtime on the sovereign backend node.

## 4. API Boundaries

### Production Routes (`server-api/routes/*`)
- **Why it is protected:** These routes serve the live Next.js/Vite application. Breaking changes here will instantly take down public-facing marketing and user dashboards. All OS intelligence features must be exposed through new, additive `/api/v1/ifx/*` routes.
