// Never put API bodies, author identifiers or webhook URLs in public Actions logs.
export function linkedInStatus(input: unknown) {
  if (!input || typeof input !== "object") return "no_result";
  const item = input as Record<string,unknown>;
  if (item.sent === true) return "sent";
  const reason = String(item.reason ?? item.error ?? "");
  if (["already_published_today", "before_second_window", "broadcast_paused", "auto_publish_disabled",
    "personal_profile_blocked", "linkedin_company_unconfigured", "draft_too_short"].includes(reason)) return reason;
  const status = reason.match(/(?:REST \(|API \(|HTTP )(\d{3})/i)?.[1];
  return status ? "http_" + status : "delivery_unconfirmed";
}
