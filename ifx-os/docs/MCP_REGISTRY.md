# iFXTrades OS — MCP & Tool Registry

**Document Version**: 1.0.0  
**Status**: ACTIVE  
**Last Updated**: 2026-09-10  
**Location**: `/ifx-os/docs/MCP_REGISTRY.md`  

---

## 1. Discovery & Tooling Principles

Per the master build contract (Section 41.8), no MCP server or external tool is added to the iFXTrades operating system arbitrarily. Every integration must adhere to:
1. **Zero Package Hallucination**: Only verified, maintained tools and native Antigravity primitives are utilized.
2. **Capability Deduplication**: If an existing environment tool (such as powershell CLI or native file APIs) already fulfills the capability, no third-party MCP is introduced.
3. **Least Privilege**: Tools are granted only the minimum read/write permissions necessary for their approved use cases.

---

## 2. Priority Hierarchy & Integration Matrix

| Priority | Category | Tool / Protocol | Status | Installation State |
| :--- | :--- | :--- | :--- | :--- |
| **1** | Repository & Filesystem | Native Antigravity File System (`view_file`, `write_to_file`, etc.) | Primary | **Active & Verified** |
| **2** | Git & Version Control | Git CLI via PowerShell (`run_command`) | Primary | **Active & Verified** |
| **3** | Shell & Execution | PowerShell Execution Environment (`run_command`) | Primary | **Active & Verified** |
| **4** | Web Research & Intelligence | Native Antigravity Search (`read_url_content`, `search_web`) | Primary | **Active & Verified** |
| **5** | Database & Persistence | Supabase CLI / Postgres Node Driver (`pg`, `@supabase/supabase-js`) | Primary | **Active & Verified** |
| **6** | Browser Automation & QA | Antigravity `browser_subagent` / Playwright | Primary | **Active & Verified** |
| **7** | Deployment & Cloud | Vercel CLI / GitHub Actions CI (`.github/workflows/ci.yml`) | Primary | **Active & Verified** |
| **8** | Observability & Telemetry | Sentry (`@sentry/react`) & Pino Server Logger | Primary | **Active & Verified** |
| **9** | Visual Media Generation | Antigravity Native Image Generator (`generate_image`) | Primary | **Active & Verified** |
| **10** | Social Channel Ingress | Official Channel APIs (Telegram Bot API, Meta Graph API) | Queued | **Scheduled for Phase 8** |

---

## 3. Tool & MCP Registry Entries

### 3.1 Repository & Filesystem Engine
- **Name**: `antigravity-filesystem-core`
- **Capability**: Atomic file reads, writes, slice-based views, pattern searching, directory listings.
- **Provider**: Antigravity Native Engine
- **Purpose**: Manage codebase files, documentation ledgers, and isolated `/ifx-os/` modules safely without corruption.
- **Permissions**: Workspace read and write access (`c:\Users\Piyush\kandhogaya-1`).
- **Required Credentials**: Local OS session authorization.
- **Security Risk**: Low (Protected boundaries reject operations outside workspace and user config roots).
- **Maintenance Status**: Maintained natively by Google DeepMind / Antigravity.
- **Primary/Fallback Status**: Primary.
- **Approved Use Cases**: Editing source code, reading configuration files, producing markdown artifacts, inspecting logs.
- **Installation State**: Installed and active.

---

### 3.2 Shell & Runtime Execution Engine
- **Name**: `antigravity-terminal-powershell`
- **Capability**: Process spawning, synchronous/asynchronous task execution, process management (`manage_task`).
- **Provider**: Antigravity Native Engine / Windows PowerShell
- **Purpose**: Running unit test suites (`vitest`), typecheckers (`tsc`), linting scripts, migration runners, and local dev servers.
- **Permissions**: Command line execution within workspace directory.
- **Required Credentials**: None (Inherited system environment variables).
- **Security Risk**: Medium (Requires strict command verification; destructive commands like `rm -rf /` or blind production seeder scripts are strictly forbidden).
- **Maintenance Status**: Maintained natively.
- **Primary/Fallback Status**: Primary.
- **Approved Use Cases**: `npm run lint`, `npm run test`, `npm run build`, `git status`, `git diff`.
- **Installation State**: Installed and active.

---

### 3.3 Web Research & Data Ingress
- **Name**: `antigravity-research-suite` (`search_web`, `read_url_content`)
- **Capability**: Real-time web search, HTML-to-markdown fetching, macro release verification.
- **Provider**: Antigravity Native Web Connector
- **Purpose**: Fact-checking macroeconomic announcements, central-bank rate decisions, and financial news directly against primary sources.
- **Permissions**: Outbound HTTP/HTTPS requests.
- **Required Credentials**: Antigravity engine token.
- **Security Risk**: Low.
- **Maintenance Status**: Maintained natively.
- **Primary/Fallback Status**: Primary.
- **Approved Use Cases**: Ingesting Tier-1 central bank releases (Federal Reserve, ECB, Bank of England) and validating breaking events.
- **Installation State**: Installed and active.

---

### 3.4 Database & Persistence Layer
- **Name**: `supabase-postgres-connector`
- **Capability**: Schema migrations, RLS policy enforcement, table indexing, streaming WebSockets.
- **Provider**: `@supabase/supabase-js` / `pg` (Node Postgres Driver)
- **Purpose**: Persistent storage for normalized intelligence events, market data, CRM leads, and user authentication.
- **Permissions**: Postgres database connection with SSL encryption.
- **Required Credentials**: `DATABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `VITE_SUPABASE_ANON_KEY`.
- **Security Risk**: High (Unprotected access can alter production data; all writes must use parameterized queries and transactions).
- **Maintenance Status**: Maintained by Supabase / PostgreSQL community.
- **Primary/Fallback Status**: Primary.
- **Approved Use Cases**: Running verified schema migrations via `scripts/apply-migrations.js`, querying `content_posts`, reading `market_data`.
- **Installation State**: Installed and active.

---

### 3.5 Browser Testing & UI Automation
- **Name**: `antigravity-browser-subagent`
- **Capability**: Headless/visual browser control, DOM inspection, screenshot capture, recording session video.
- **Provider**: Antigravity Native Browser Subagent
- **Purpose**: End-to-end user journey verification, responsive layout audits, and visual regression testing.
- **Permissions**: Sandboxed browser launch and interaction.
- **Required Credentials**: None.
- **Security Risk**: Low.
- **Maintenance Status**: Maintained natively.
- **Primary/Fallback Status**: Primary.
- **Approved Use Cases**: Validating homepage renders, checking modal responsiveness, verifying checkout flows.
- **Installation State**: Installed and active.

---

### 3.6 Observability & Telemetry
- **Name**: `sentry-and-pino-observability`
- **Capability**: Unhandled exception capturing, request logging, performance tracing.
- **Provider**: `@sentry/react` & `pino`
- **Purpose**: Real-time monitoring of client and server faults, API latency tracking, and unhandled promise rejections.
- **Permissions**: Outbound reporting to Sentry DSN; local stdout formatting via `pino-pretty`.
- **Required Credentials**: `SENTRY_DSN`.
- **Security Risk**: Low (Sanitizes passwords and secrets before payload transmission).
- **Maintenance Status**: Maintained by Sentry & Fastify/Pino communities.
- **Primary/Fallback Status**: Primary.
- **Approved Use Cases**: Capturing failed API proxy requests and monitoring server health in `server.ts`.
- **Installation State**: Installed and active.

---

### 3.7 Visual Asset Generation
- **Name**: `antigravity-image-engine` (`generate_image`)
- **Capability**: High-resolution image generation from text prompts and aspect ratio configuration.
- **Provider**: Google DeepMind / Antigravity Native Image Model
- **Purpose**: Generating branded editorial graphics, research illustrations, and social media visuals without third-party stock photo watermarks.
- **Permissions**: Local artifact storage.
- **Required Credentials**: Antigravity engine token.
- **Security Risk**: Low.
- **Maintenance Status**: Maintained natively.
- **Primary/Fallback Status**: Primary.
- **Approved Use Cases**: Creating genuine research banner graphics for `content_posts` and social media assets.
- **Installation State**: Installed and active.

---

### 3.8 Social Channels Integration (Planned for Phase 8)
- **Telegram Bot API**: HTTPS direct bot messaging via official bot token (`https://api.telegram.org/bot<TOKEN>/sendMessage`).
- **WhatsApp Business API**: Cloud API via Meta Graph API using official templates (strictly no browser hacks or unapproved scrapers).
- **LinkedIn Marketing API**: OAuth 2.0 institutional company page publishing.
- **Instagram Content Publishing API**: Graph API container publishing.
- **Status**: Documented and queued for implementation in Phase 8 after the core event pipeline is operational.
