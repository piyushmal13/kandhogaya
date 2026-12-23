import { createHash } from "node:crypto";

type Release = { title: string; currency: string; impact: string; scheduled_at: string };

function escapeText(text: string) {
  return text.replace(/\\/g, "\\\\").replace(/\r\n?|\n/g, "\\n").replace(/[;,]/g, "\\$&");
}
function fold(line: string) {
  let bytes = 0, output = "";
  for (const char of line) {
    const length = Buffer.byteLength(char);
    if (bytes + length > 75) { output += "\r\n "; bytes = 1; }
    output += char;
    bytes += length;
  }
  return output;
}
function utc(ms: number) {
  return new Date(ms).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

export function highImpactCalendar(events: Release[], now = Date.now()) {
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//IFXTrades//Macro//EN",
    "X-WR-CALNAME:IFXTrades high-impact releases", "CALSCALE:GREGORIAN"];
  const seen = new Set<string>();
  for (const event of events) {
    const start = Date.parse(event.scheduled_at);
    if (!["high", "extreme"].includes(event.impact) || !Number.isFinite(start) ||
        !event.title?.trim() || !/^[A-Z]{3}$/.test(event.currency)) continue;
    const title = event.currency + " · " + event.title.trim();
    const uid = createHash("sha256").update(title + "|" + start).digest("hex").slice(0,32);
    if (seen.has(uid)) continue;
    seen.add(uid);
    lines.push("BEGIN:VEVENT", "UID:" + uid + "@ifxtrades.com", "DTSTAMP:" + utc(now),
      "DTSTART:" + utc(start), "DTEND:" + utc(start + 1800000),
      "SUMMARY:" + escapeText(title), "TRANSP:TRANSPARENT", "END:VEVENT");
  }
  return [...lines, "END:VCALENDAR"].map(fold).join("\r\n") + "\r\n";
}
