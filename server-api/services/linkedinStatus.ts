// Never put API bodies, author identifiers or webhook URLs in public Actions logs.
export function linkedInStatus(input: unknown) {
  if (!input || typeof input !== "object") return "no_result";
  const item = input as Record<string,unknown>;
  if (item.sent === true) return "sent";
  const reason = String(item.reason ?? item.error ?? "");
  if (["already_published_today", "before_second_window", "broadcast_paused", "auto_publish_disabled",
    "personal_profile_blocked", "linkedin_company_unconfigured", "draft_too_short"].includes(reason)) return reason;
  const status = reason.match(/UGC \((\d{3})\)/i)?.[1] ?? reason.match(/(?:REST \(|API \(|HTTP )(\d{3})/i)?.[1];
  return status ? "http_" + status : "delivery_unconfirmed";
}

// Only allow fixed categories through to monitoring. Provider messages may echo user data.
export function rejectionKind(raw:string) {
  if (/expired|EXPIRED_ACCESS_TOKEN/i.test(raw)) return "expired";
  if (/invalid access token|INVALID_ACCESS_TOKEN|oauth|authenticat/i.test(raw)) return "authentication";
  if (/version|NONEXISTENT_VERSION/i.test(raw)) return "version";
  if (/permission|access.denied|not.authorized|forbidden/i.test(raw)) return "permission";
  if (/duplicate|already exists/i.test(raw)) return "duplicate";
  if (/author|organization/i.test(raw)) return "author";
  if (/commentary|little.?text|syntax|character|parse|deserialize/i.test(raw)) return "syntax";
  if (/article|thumbnail|media|source.url/i.test(raw)) return "article";
  if (/length|too long|maximum/i.test(raw)) return "length";
  return "unknown";
}
