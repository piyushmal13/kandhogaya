# Engineering References — what we adopt and where it lands

The requests asked for these repositories to be "installed". They are **not dependencies**:
they are reading lists, design primers and one separate observability platform. Vendoring
them into this repository would add hundreds of thousands of files to a Vercel build and
change no runtime behaviour, so they stay references. Each one below is mapped to the
concrete CRM work it informs.

| Reference | What it is | What we take from it | Where it lands |
|---|---|---|---|
| [ErdemOzgen/Advanced-Software-Engineering](https://github.com/ErdemOzgen/Advanced-Software-Engineering) | Course notes on advanced SE practice | Layered architecture, interface boundaries, testing discipline | `server-api/services/*` as the single write path; controller → service → store layering used by `leadIntakeService` |
| [ossu/computer-science](https://github.com/ossu/computer-science) | Self-taught CS curriculum | Onboarding path for a new desk engineer/employee | Team onboarding checklist when seats are hired (Phase 3) |
| [karanpratapsingh/system-design](https://github.com/karanpratapsingh/system-design) | System design handbook | Idempotency, queues, caching strategy, consistency trade-offs | Event spine and server-side workers (Phase 1–2) |
| [donnemartin/system-design-primer](https://github.com/donnemartin/system-design-primer) | Classic system design primer | Back-of-envelope capacity planning, read/write separation | Pagination + indexes at 50k contacts (Phase 1 exit criteria) |
| [ripienaar/free-for-dev](https://github.com/ripienaar/free-for-dev) | Free-tier service catalogue | Provider shortlist before paying for infrastructure | Notification provider and scheduler decisions (Q16/Q17) |
| [grafana/grafana](https://github.com/grafana/grafana) | Observability platform | Dashboards on top of metrics/logs, alert rules | Deploy separately when the desk needs uptime/error dashboards; not embedded in this app |
| [binhnguyennus/awesome-scalability](https://github.com/binhnguyennus/awesome-scalability) | Scalability patterns index | SLA timers, backpressure, dead-letter queues, graceful degradation | Notification queue honesty + webhook retry/dead-letter (Phase 0/2) |
| [mfornos/awesome-microservices](https://github.com/mfornos/awesome-microservices) | Microservice patterns index | Contract-first APIs, versioned endpoints | `/api/v2/intake` versioning and future public API v2 |

## How this changes the current code

1. **One write path per concern.** Public capture now goes through
   `server-api/services/leadIntakeService.ts`; both `server.ts` and `api/_index.ts`
   delegate to it, so Express and Vercel cannot drift.
2. **Fail loudly, degrade gracefully.** Missing storage returns `503` with a typed code
   (`INTAKE_PERSIST_FAILED`) instead of a fake `200`. Webhook/sponsor relays stay
   best-effort because they are downstream of the durable write.
3. **Authorization is a service, not a boolean.** `server-api/utils/crmAccess.ts` resolves
   one principal (owner, invited seat, or break-glass key) and exposes
   `requireCrmPermission(module)` so an employee reaches only the surfaces the owner granted.
4. **Observability (Grafana) is a separate deployment.** When the desk wants uptime and
   error dashboards, run Grafana against the platform logs/metrics and keep this app free of
   the extra 300 MB of frontend assets.

## Useful reading order for a new seat

1. `AGENTS.md` — brand, compliance and architecture guardrails.
2. `docs/CRM_V2_MASTER_PLAN.md` — current state, findings and phased roadmap.
3. `docs/IFX_BUSINESS_OS_CRM.md` — route matrix and CRM data model.
4. `server-api/services/leadIntakeService.ts` — the canonical capture path.
5. `server-api/utils/crmAccess.ts` — who may see what.
