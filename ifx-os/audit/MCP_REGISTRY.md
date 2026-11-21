# IFXTrades Master MCP Registry
*Free & Open-Source Model Context Protocol Server Ecosystem*

---

## 1. Production Configuration (`~/.gemini/antigravity/mcp_config.json`)

The following MCP servers are configured in the global Antigravity MCP orchestrator:

| Server Name | Package / Command | Primary Function | Auth Mechanism |
| :--- | :--- | :--- | :--- |
| **`filesystem`** | `@modelcontextprotocol/server-filesystem` | Scoped read/write access to repository files | Workspace directory path |
| **`github`** | `@modelcontextprotocol/server-github` | Autonomous branch, PR, and commit management | `gh auth token` / PAT |
| **`supabase`** | `@supabase/mcp-server-supabase` | PostgreSQL schema queries, RLS audits, and migration pushes | `SUPABASE_SERVICE_ROLE_KEY` |
| **`playwright`** | `@playwright/mcp` | Headless browser execution, visual diffs, and console verification | Headless Chromium daemon |
| **`context7`** | `@upstash/context7-mcp` | Up-to-date documentation retrieval for React, Tailwind, Vite | Upstash Context7 API |
| **`sequential-thinking`** | `@modelcontextprotocol/server-sequential-thinking` | Structured multi-step reasoning for free LLMs | Local stdio |
| **`n8n-mcp`** | `n8n-mcp` | Workflow execution and webhook triggering | `N8N_API_KEY` / Localhost port |

---

## 2. Free AI Model Routing Strategy

To achieve 100% operational autonomy without paid monthly subscriptions:
- **Architect & Planner:** Google AI Studio (`gemini-2.5-pro` via free API tier).
- **High-Speed Coding:** Groq Cloud (`llama-3.3-70b-versatile` via free API tier).
- **Deep Reasoning Fallback:** OpenRouter Free Tier (`deepseek/deepseek-r1:free`).
- **Local Offline Fallback:** Ollama running `qwen2.5-coder:7b` on Windows desktop.
