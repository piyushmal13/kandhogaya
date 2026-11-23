export type CommunityModerationCode =
  | "empty_message"
  | "message_too_long"
  | "external_link"
  | "invite_spam"
  | "pump_and_dump"
  | "duplicate_message"
  | "cooldown"
  | "banned"
  | "muted";

export interface RecentCommunityMessage {
  user_id?: string | null;
  message_text?: string | null;
  created_at?: string | null;
}

export interface CommunityModerationInput {
  messageText: string;
  userId?: string | null;
  recentMessages?: RecentCommunityMessage[];
  now?: Date;
  isBanned?: boolean;
  mutedUntil?: string | null;
  cooldownMs?: number;
  duplicateWindowMs?: number;
}

export interface CommunityModerationDecision {
  allowed: boolean;
  code?: CommunityModerationCode;
  message?: string;
  retryAfterMs?: number;
}

const DEFAULT_COOLDOWN_MS = 15_000;
const DEFAULT_DUPLICATE_WINDOW_MS = 24 * 60 * 60 * 1000;

const EXTERNAL_LINK_PATTERN =
  /(?:https?:\/\/|ftp:\/\/|www\.)[^\s]+|(?:\b(?:t\.me|telegram\.me|wa\.me|chat\.whatsapp\.com)\/)[^\s]+|\b(?:[a-z0-9-]+\.)+(?:com|net|org|io|xyz|app|site|info|gg|me|co|in)(?:\/[^\s]*)?/i;

const INVITE_SPAM_PATTERN =
  /(?:\b(?:t\.me|telegram\.me|wa\.me|chat\.whatsapp\.com)\/)|\b(?:telegram|whatsapp)\b.{0,48}\b(?:invite|join|group|channel|dm|contact)\b|\b(?:invite|join)\b.{0,48}\b(?:telegram|whatsapp)\b/i;

const PUMP_AND_DUMP_PATTERN =
  /\bpump\s*(?:and|&|n)\s*dump\b|\b(?:pump|dump)(?:ing)?\s+group\b|\bguaranteed\s+(?:profit|profits|return|returns|income)\b|\brisk[\s-]?free\s+(?:profit|profits|trade|trading|return|returns)\b|\b100x\s+(?:gem|coin|token)\b|\bto\s+the\s+moon\b|\bbuy\s+now\s+before\s+(?:it|we)\s+(?:pump|launch)\b|\bdouble\s+your\s+(?:btc|crypto|money)\b/i;

export function normalizeCommunityMessage(value: string): string {
  return value
    .normalize("NFKC")
    .replace(/[\u200B-\u200D\uFEFF]/g, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .replace(/\s+/g, " ");
}

function reject(code: CommunityModerationCode, message: string, retryAfterMs?: number): CommunityModerationDecision {
  return { allowed: false, code, message, ...(retryAfterMs ? { retryAfterMs } : {}) };
}

export function evaluateCommunityMessage(input: CommunityModerationInput): CommunityModerationDecision {
  const now = input.now || new Date();
  const text = typeof input.messageText === "string" ? input.messageText.trim() : "";
  if (!text) return reject("empty_message", "Write a message before sending.");
  if (text.length > 1000) return reject("message_too_long", "Messages are limited to 1,000 characters.");
  if (input.isBanned) return reject("banned", "Your community posting access has been suspended.");
  if (input.mutedUntil) {
    const mutedUntilMs = Date.parse(input.mutedUntil);
    if (Number.isFinite(mutedUntilMs) && mutedUntilMs > now.getTime()) {
      return reject("muted", "Your account is muted until " + new Date(mutedUntilMs).toLocaleString() + ".");
    }
  }

  const normalized = normalizeCommunityMessage(text);
  const scanText = text.normalize("NFKC").replace(/[\u200B-\u200D\uFEFF]/g, "");
  if (INVITE_SPAM_PATTERN.test(scanText)) {
    return reject("invite_spam", "Telegram and WhatsApp group invitations are not permitted in community chat.");
  }
  if (EXTERNAL_LINK_PATTERN.test(scanText)) {
    return reject("external_link", "External links are blocked to reduce phishing and invite spam.");
  }
  if (PUMP_AND_DUMP_PATTERN.test(scanText)) {
    return reject("pump_and_dump", "Pump-and-dump promotion and guaranteed-return claims are not permitted.");
  }

  const recent = (input.recentMessages || []).filter((message) => {
    if (input.userId && message.user_id !== input.userId) return false;
    const createdAt = message.created_at ? Date.parse(message.created_at) : Number.NaN;
    return Number.isFinite(createdAt) && createdAt <= now.getTime();
  });
  const duplicateWindowMs = input.duplicateWindowMs ?? DEFAULT_DUPLICATE_WINDOW_MS;
  const duplicate = recent.some((message) => {
    const age = now.getTime() - Date.parse(String(message.created_at));
    return age <= duplicateWindowMs && normalizeCommunityMessage(String(message.message_text || "")) === normalized;
  });
  if (duplicate) return reject("duplicate_message", "This message was already posted recently.");

  const cooldownMs = input.cooldownMs ?? DEFAULT_COOLDOWN_MS;
  const latestMessage = recent
    .map((message) => Date.parse(String(message.created_at)))
    .filter((timestamp) => now.getTime() - timestamp < cooldownMs)
    .sort((left, right) => right - left)[0];
  if (latestMessage !== undefined) {
    const retryAfterMs = Math.max(1, cooldownMs - (now.getTime() - latestMessage));
    return reject("cooldown", "Please wait before sending another message.", retryAfterMs);
  }

  return { allowed: true };
}
