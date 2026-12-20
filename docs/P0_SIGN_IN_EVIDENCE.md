# P0 sign-in: local evidence

Status: local, uncommitted patch on fix/p0-sign-in-routing. Not deployed; the reported authentication/API failure remains unresolved until reproduced and verified end to end.

## Baseline and observations
The local graph showed main and origin/main at d628a21 when the branch was created. Remote freshness and deployed SHA were not verified. The initial tracked worktree was clean; pre-existing untracked .agents content was left alone.

On 2026-12-19, an anonymous navigation to https://www.ifxtrades.com/sign-in returned HTTP 200 for the document, then rendered the client-side 404 LOST page. The header Sign in opened a modal over that page. Direct /login redirected to /login/ and displayed a sign-in form. No credentials were entered and no authentication was attempted. This demonstrates a route-level symptom, not the cause of an auth/API 404.

## Local changes
public/_routes.json includes /sb/* for Pages functions. App.tsx maps /sign-in and /signin to /login while preserving search, hash and navigation state. The shared proxy excludes auth/REST and credentialed requests from manual edge caching, returns private, no-store for those responses, and removes conflicting CDN, surrogate and expiry cache headers. Status, body, Location and Set-Cookie are preserved.

## Verification
Targeted mocked Vitest: 4 files, 12 tests passed. npm run lint (tsc --noEmit) passed after the final proxy change. Tests cover the actual route registration, Pages-handler POST forwarding, private response headers and public cache behavior. An offline Vite build and build:render passed before the final cache-header follow-up; prebuild generators were skipped.

## Remaining gates
Confirm the deployed SHA and routing configuration, reproduce the reported auth failure with an authorized test account and a sanitized network trace, and verify the patch in a non-production preview before release. Validate sign-in, session recovery, OAuth return and rollback without exposing credentials or customer data. No push, deployment, production data change or live authentication was performed in this work.

## Deployment observation (2026-12-19)
The Cloudflare Pages project ifxtrades lists www.ifxtrades.com and ifxtrades.pages.dev as production domains and shows a successful main deployment at d620a21. After fetching origin, the local branch base and origin/main matched that abbreviated commit. The separate kandhogaya Worker has no active routes and is not evidence of the site's hosting. Pages warns that the project is disconnected from its Git account, even though automatic deployments are enabled. The deployment identity observation supersedes the SHA-check item above; routing, authenticated reproduction, preview validation and release remain open.

An anonymous GET to https://www.ifxtrades.com/sb/auth/v1/health returned HTTP 200 with SPA HTML and rendered the client-side 404 page, rather than an API health response. The production build log reports compiling /functions and uploading _routes.json. Together with the source manifest, this is consistent with missing /sb routing, but does not prove the reported credentialed sign-in failure or validate the patch. No auth credentials were entered.

Read-only DNS inspection showed the apex and www records proxied to Pages, and the api subdomain proxied to the Render API origin. DNS configuration was not changed. This mapping alone does not establish API health.

Cache hardening follow-up: all /sb paths bypass the manual edge cache and upstream responses are marked private, no-store, including signed storage URLs with query tokens. Conflicting CDN cache headers are removed. The targeted mocked suite passed 13 tests across 4 files, and npm run lint (tsc --noEmit) passed after this change. Public /api cache behavior remains covered. Live authentication and deployed behavior remain unverified.