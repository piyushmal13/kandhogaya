# iFXTrades OS — Phase 9 Human Approval Policy & Governance

## 1. Objective & Philosophy

The **Human Approval Gate** establishes an auditable checkpoint between content synthesis and distribution readiness.

During Phase 9:
- Every external candidate contemplated for Telegram or WhatsApp distribution **requires explicit human review**.
- Approval does **NOT** trigger external dispatch. It records verification that the generated message is accurate, sourced, policy-compliant, and eligible for future live activation when Phase 10 authorizes dispatch.

---

## 2. Review Invariants & Deterministic Triggers

Human review is deterministically mandatory when:
1. **Any External Channel Candidate**: All Telegram and WhatsApp broadcasts.
2. **Critical Impact Events**: Any canonical event with an impact score $\ge 8.5/10.0$.
3. **New Recipient / Audience**: Any distribution targeting a new chat ID or broadcast group.
4. **Regenerated Content**: Any candidate regenerated following an upstream edit or policy revision.

---

## 3. Approval State Machine

```text
       [ Candidate Generated ]
                  │
                  ▼
              [ PENDING ]
             /     │     \
            /      │      \
   (Approve)  (Reject)  (Request Changes)
          /        │        \
         ▼         ▼         ▼
    [APPROVED] [REJECTED] [CHANGES_REQUESTED]
         │
         │ (Lineage change / version bump / expiration)
         ▼
     [EXPIRED / INVALIDATED]
```

### 3.1 States
- `PENDING`: Candidate rendered, shadow-simulated, and queued for review.
- `APPROVED`: Explicitly authorized by an `EDITOR` or `ADMIN`. Stamped `APPROVED BUT SHADOW-LOCKED`.
- `REJECTED`: Rejected by an operator with a mandatory technical/editorial justification. Status transitions to `SUPPRESSED` with reason `CONTENT_NOT_APPROVED`.
- `CHANGES_REQUESTED`: Sent back for editorial revision or fact re-verification.
- `EXPIRED`: Candidate aged past maximum review TTL (default 24 hours).
- `CANCELLED`: Candidate cancelled due to upstream event retraction.

---

## 4. Lineage Immutability & Revalidation

### 4.1 Cryptographic Lineage Hash
Every approval record contains a SHA-256 fingerprint generated over:
```text
event_id :: event_key :: intelligence_id :: editorial_id :: editorial_key :: variant_id :: variant_key :: policy_version :: message_hash :: facts_hash
```

### 4.2 Auto-Invalidation Rules
If an operator reviews a candidate, and subsequently:
- Upstream economic facts are updated (e.g. revision in BLS print)
- AI intelligence thesis is re-synthesized
- Editorial copy is modified
- Output message formatting changes
- Distribution policy version is updated

Then the prior approval is **automatically invalidated**. The modified artifact receives a new `correlation_id` and enters the queue as a fresh `PENDING` request.

---

## 5. Pre-Approval Safety Checklist

Before the system permits an approval commit:
1. Target audience must be active (`is_active = true`).
2. Audience consent must be confirmed (`consent_state = 'OPTED_IN'`).
3. Message length must be within conservative channel limits (Telegram $\le 4000$ chars, WhatsApp $\le 1024$ chars).
4. Canonical source links must be verified and non-empty.
5. System execution mode must be verified as `SHADOW`.
6. Mandatory risk disclaimers must be intact.

---

## 6. Audit Stream & Operator Non-Repudiation

Every review decision generates an immutable entry in `ifx_operations_audit_log` capturing:
- `actor_id`: Authenticated user ID
- `actor_role`: Verified role (`EDITOR` or `ADMIN`)
- `action`: `APPROVAL_APPROVE`, `APPROVAL_REJECT`, or `APPROVAL_REQUEST_CHANGES`
- `before_state` & `after_state`: Snapshot diff of approval record
- `reason`: Mandatory justification string
- `correlation_id`: End-to-end trace ID linking source ingestion to approval
- `timestamp`: UTC ISO timestamp
