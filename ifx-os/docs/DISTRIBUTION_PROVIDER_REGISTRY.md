# iFXTrades OS — Distribution Provider Registry

**Document Version**: 1.0.0  
**Phase**: Phase 8 — Telegram + WhatsApp Distribution Engine (SHADOW MODE ONLY)  
**Location**: `/ifx-os/docs/DISTRIBUTION_PROVIDER_REGISTRY.md`  
**Status**: APPROVED PROVIDER REGISTRY (Shadow Mode Enforced)  

---

## 1. Provider Registry Overview

The Distribution Provider Registry catalogs all external transport providers considered, evaluated, and abstracted within the iFXTrades OS multi-channel broadcast layer.

> [!IMPORTANT]
> **PHASE 8 OPERATIONAL STATUS: SHADOW MODE ONLY**  
> All providers listed below are integrated behind normalized interfaces. In Phase 8, external network calls are **HARD-BLOCKED** by `DistributionSafetyGuard`. All operations execute via provider simulation.

---

## 2. Provider Specification Ledger

### 2.1 Telegram Bot API

| Attribute | Specification |
|---|---|
| **Channel** | `TELEGRAM` |
| **Provider** | Telegram Bot API |
| **API Version** | Bot API 7.0+ (HTTP REST / Webhook) |
| **Authentication Model** | HTTP Bot Token Bearer (`bot<token>/sendMessage`) |
| **Supported Message Types** | `TEXT` (HTML, MarkdownV2), `MEDIA` (Photo with caption), `DOCUMENT` |
| **Rate Limits** | ~30 messages/sec globally across all chats; 1 message/sec per individual chat/group; 20 messages/minute to the same group. |
| **Template Requirements** | None (Free-form formatted text with HTML tags: `<b>`, `<i>`, `<code>`, `<a href>`). |
| **Character Limits** | 4,096 characters per message (iFX policy restricts conservatively to 4,000 characters). |
| **Webhook Capabilities** | Supported (`setWebhook` with secret token verification). |
| **Delivery Status Model** | Immediate sync response (`ok: true, result: { message_id, date }`); no native read receipts in public channels. |
| **Retry Semantics** | Exponential backoff for HTTP 429 (`parameters.retry_after`) and HTTP 5xx. Permanent failure on 400 (bad entity/chat). |
| **Cost Model** | **$0.00** (Free standard bot API; no per-message fees). |
| **Account Requirements** | Registered Telegram Bot via `@BotFather`; channel administrator privileges for broadcast targets. |
| **Current Availability** | Abstracted, Integrated, and Tested in **SHADOW MODE ONLY**. |
| **Operational Environment** | `SHADOW_SIMULATION` |

---

### 2.2 WhatsApp Cloud API (Meta Graph)

| Attribute | Specification |
|---|---|
| **Channel** | `WHATSAPP` |
| **Provider** | Meta WhatsApp Business Cloud API |
| **API Version** | Graph API v20.0+ |
| **Authentication Model** | System User Permanent Access Token Bearer (`Authorization: Bearer <token>`) |
| **Supported Message Types** | `TEMPLATE` (Pre-approved utility/marketing), `SESSIONAL` (Customer-initiated 24h window), `TEXT`, `MEDIA` |
| **Rate Limits** | Tier 1: 1,000 business-initiated conversations/24h, ~10–80 msg/sec depending on tier and quality rating. |
| **Template Requirements** | Mandatory for outbound business-initiated broadcasts. Requires pre-approval via Meta Business Manager. |
| **Character Limits** | Body text: 1,024 characters; Header text: 60 characters; Button text: 20 characters. |
| **Webhook Capabilities** | Real-time delivery and read receipt webhooks with HMAC-SHA256 signature verification (`X-Hub-Signature-256`). |
| **Delivery Status Model** | Asynchronous webhook notifications: `sent` → `delivered` → `read` → `failed`. |
| **Retry Semantics** | Exponential backoff with jitter for HTTP 429 and 500. No retry on 131026 (message undeliverable), 131047 (spam rate limit), or opt-outs. |
| **Cost Model** | Usage-based: ~$0.045 to $0.055 per marketing conversation / utility broadcast in India/US/EU. |
| **Account Requirements** | Meta Business Account, Verified Business Profile, Registered Display Phone Number (WABA). |
| **Current Availability** | Abstracted, Integrated, and Tested in **SHADOW MODE ONLY**. |
| **Operational Environment** | `SHADOW_SIMULATION` |

---

## 3. Comparison & Architectural Matrix

| Parameter | Telegram Bot API | WhatsApp Cloud API |
|---|---|---|
| **Broadcast Reach** | One-to-Many Channels (Unlimited subscribers) | Direct 1:1 or Small Group Broadcasts |
| **Content Flexibility** | Dynamic HTML/Markdown, deep links | Strict pre-approved templates or 24h session |
| **Unit Cost** | Free ($0.00/msg) | Metered per conversation (~$0.045/conv) |
| **Delivery Telemetry** | Server receipt only (no read receipts) | Delivery receipt (`delivered`) + Read receipt (`read`) |
| **Regulatory Risk** | Low (Public channel broadcast) | High (Strict Meta anti-spam & opt-in policies) |
| **Phase 8 Mode** | `SHADOW_SIMULATION` | `SHADOW_SIMULATION` |
