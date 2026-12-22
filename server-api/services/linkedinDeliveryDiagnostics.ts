type DeliveryStatus =
  | "not_observed"
  | "not_due"
  | "paused"
  | "configuration_missing"
  | "auth_required"
  | "no_content"
  | "duplicate"
  | "rejected"
  | "retryable"
  | "unknown_delivery"
  | "confirmed";

interface DeliveryOutcome {
  status: DeliveryStatus;
  slot_key?: string;
  provider_status?: number;
  post_id?: string;
}

function asRecord(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

export function isLinkedInPostId(value: unknown): value is string {
  return typeof value === "string" && /^urn:li:(?:share|ugcPost):\d{1,30}$/.test(value);
}

export function describeLinkedInDelivery(value: unknown, slotKey: unknown = null): DeliveryOutcome {
  const record = asRecord(value);
  const evidence: Omit<DeliveryOutcome, "status"> = {};
  if (typeof slotKey === "string" && /^linkedin_daily_(?:blog|post):\d{4}-\d{2}-\d{2}$/.test(slotKey)) {
    evidence.slot_key = slotKey;
  }

  if (record.sent === true) {
    return isLinkedInPostId(record.post_id)
      ? { ...evidence, status: "confirmed", post_id: record.post_id }
      : { ...evidence, status: "unknown_delivery" };
  }

  const reason = record.reason ?? record.error;
  let status: DeliveryStatus;
  switch (reason) {
    case "before_second_window":
      status = "not_due";
      break;
    case "broadcast_paused":
    case "auto_publish_disabled":
      status = "paused";
      break;
    case "linkedin_company_unconfigured":
      status = "configuration_missing";
      break;
    case "personal_profile_blocked":
      status = "auth_required";
      break;
    case "draft_too_short":
      status = "no_content";
      break;
    case "already_published_today":
      status = "duplicate";
      break;
    default: {
      if (record.mode === "company_page_auth_required") {
        status = "auth_required";
        break;
      }
      // Provider responses sometimes include request details. Capture only a known numeric status.
      const providerMatch = typeof reason === "string"
        ? /^(?:Company Page (?:API|REST) \(([45]\d{2})\):|Company Page webhook HTTP ([45]\d{2})$)/.exec(reason)
        : null;
      const providerStatus = providerMatch ? Number(providerMatch[1] || providerMatch[2]) : null;
      if (providerStatus !== null) evidence.provider_status = providerStatus;
      if (providerStatus === 401 || providerStatus === 403) status = "auth_required";
      else if (providerStatus === 429) status = "retryable";
      else if (providerStatus !== null && providerStatus < 500) status = "rejected";
      else status = record.sent === false ? "unknown_delivery" : "not_observed";
    }
  }
  return { ...evidence, status };
}

export function summarizeLinkedInDelivery(data: Record<string, unknown>, now = new Date()) {
  const digest = asRecord(data.linkedin_daily);
  const paused = data.mode === "BLOCKED_BY_KILL_SWITCH" || data.linkedin_paused === true;
  const fallback = paused ? { reason: "broadcast_paused" } : undefined;
  const team = data.linkedin ? describeLinkedInDelivery(data.linkedin, data.dedup_key) : null;
  // A successful team-cycle dispatch skips the subsequent daily digest by design.
  const skippedDigest = team !== null && digest.reason === "dispatched_by_team_cycle";
  const blogRecord = asRecord(digest.blog ?? fallback);
  const postRecord = asRecord(digest.post ?? fallback);
  const blog = skippedDigest ? null : describeLinkedInDelivery(blogRecord, blogRecord.dedup_key);
  const post = skippedDigest ? null : describeLinkedInDelivery(postRecord, postRecord.dedup_key);
  const expectedStatuses: DeliveryStatus[] = ["not_due", "paused", "duplicate", "confirmed"];
  return {
    observed_at: now.toISOString(),
    blog,
    post,
    team,
    attention_required: [blog, post, team].some(
      outcome => outcome !== null && !expectedStatuses.includes(outcome.status)
    ),
  };
}
