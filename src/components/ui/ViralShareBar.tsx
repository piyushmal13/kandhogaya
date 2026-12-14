import React, { useMemo, useState } from "react";
import { Check, Copy, MessageCircle, Send, Share2, Users } from "lucide-react";
import { BRANDING } from "../../constants/branding";
import { tracker } from "../../core/tracker";
import { getAttribution } from "../../lib/attribution";
import { trackConversion, type ConversionEventName } from "../../lib/tracking";

export interface ViralShareBarProps {
  title: string;
  summary?: string;
  path: string;
  badgeLabel?: string;
  compact?: boolean;
  className?: string;
}

function buildAttributedShareUrl(path: string): { shareUrl: string; refCode: string | null } {
  const fallbackOrigin = "https://www.ifxtrades.com";
  const origin =
    typeof window !== "undefined" && window.location?.origin
      ? window.location.origin
      : fallbackOrigin;

  let refCode: string | null = null;
  try {
    const attrRef = getAttribution().ref?.trim();
    const storedRef =
      typeof window !== "undefined" ? window.localStorage.getItem("ifx_referral_code")?.trim() : "";
    refCode = attrRef || storedRef || null;
  } catch {
    refCode = null;
  }

  try {
    const normalizedPath = /^https?:\/\//i.test(path)
      ? path
      : path.startsWith("/")
      ? path
      : `/${path}`;
    const url = new URL(normalizedPath, origin);
    if (refCode && !url.searchParams.get("ref")) {
      url.searchParams.set("ref", refCode);
    }
    return { shareUrl: url.toString(), refCode };
  } catch {
    const cleanPath = path.startsWith("/") ? path : `/${path}`;
    const sep = cleanPath.includes("?") ? "&" : "?";
    const shareUrl = refCode
      ? `${origin}${cleanPath}${sep}ref=${encodeURIComponent(refCode)}`
      : `${origin}${cleanPath}`;
    return { shareUrl, refCode };
  }
}

const LinkedInIcon: React.FC<{ className?: string }> = ({ className = "h-3.5 w-3.5" }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
    <path d="M19 3A2 2 0 0 1 21 5V19A2 2 0 0 1 19 21H5A2 2 0 0 1 3 19V5A2 2 0 0 1 5 3H19M18.5 18.5V13.2A3.26 3.26 0 0 0 15.24 9.94C14.39 9.94 13.4 10.46 12.92 11.24V10.13H10.13V18.5H12.92V13.57C12.92 12.8 13.54 12.17 14.31 12.17A1.4 1.4 0 0 1 15.71 13.57V18.5H18.5M6.88 8.56A1.68 1.68 0 0 0 8.56 6.88C8.56 5.95 7.81 5.19 6.88 5.19A1.69 1.69 0 0 0 5.19 6.88C5.19 7.81 5.95 8.56 6.88 8.56M8.27 18.5V10.13H5.5V18.5H8.27Z" />
  </svg>
);

const XIcon: React.FC<{ className?: string }> = ({ className = "h-3.5 w-3.5" }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
  </svg>
);

export const ViralShareBar: React.FC<ViralShareBarProps> = ({
  title,
  summary = "",
  path,
  badgeLabel = "Share & Refer",
  compact = false,
  className = "",
}) => {
  const [copied, setCopied] = useState(false);

  const { shareUrl, refCode } = useMemo(() => buildAttributedShareUrl(path), [path]);

  const trimmedSummary = useMemo(() => {
    const clean = summary.replace(/\s+/g, " ").trim();
    if (!clean) return "";
    return clean.length > 140 ? `${clean.slice(0, 137)}...` : clean;
  }, [summary]);

  const shareText = useMemo(
    () => (trimmedSummary ? `${title} — ${trimmedSummary}` : title),
    [title, trimmedSummary]
  );

  const whatsappHref = useMemo(
    () => `https://wa.me/?text=${encodeURIComponent(`${shareText} ${shareUrl}`)}`,
    [shareText, shareUrl]
  );

  const telegramHref = useMemo(
    () =>
      `https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(shareText)}`,
    [shareText, shareUrl]
  );

  const linkedInHref = useMemo(
    () => `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(shareUrl)}`,
    [shareUrl]
  );

  const xHref = useMemo(
    () =>
      `https://twitter.com/intent/tweet?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(title)}`,
    [shareUrl, title]
  );

  const emitTelemetry = (channel: string, destinationUrl?: string) => {
    try {
      void tracker.track("cta_click", {
        cta_label: `viral_share_${channel}`,
        share_channel: channel,
        share_title: title,
        share_path: path,
        share_url: shareUrl,
        destination_url: destinationUrl,
        has_ref: Boolean(refCode),
      });
    } catch {
      // Non-fatal analytics guard
    }

    try {
      trackConversion("Share" as ConversionEventName, {
        label: `viral_share_${channel}`,
        category: "viral_share",
        contentType: channel,
        metadata: {
          path,
          share_url: shareUrl,
          has_ref: Boolean(refCode),
        },
      });
    } catch {
      // Non-fatal conversion tracking guard
    }
  };

  const handleCopyLink = async () => {
    emitTelemetry("copy_link");
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
      } else if (typeof document !== "undefined") {
        const input = document.createElement("textarea");
        input.value = shareUrl;
        input.setAttribute("readonly", "");
        input.style.position = "absolute";
        input.style.left = "-9999px";
        document.body.appendChild(input);
        input.select();
        document.execCommand("copy");
        document.body.removeChild(input);
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked in restricted contexts
    }
  };

  const btnBase =
    "inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border font-mono font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37]";

  const shareTriggerClass = compact
    ? `${btnBase} min-h-[32px] border-white/[0.12] bg-[#0B101B] px-2.5 py-1 text-[11px] text-[#E2E8F0] hover:border-[#D4AF37]/50 hover:text-[#F8FAFC] [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-800 [[data-theme=pearl]_&]:hover:border-[#9A6F0C] [[data-theme=pearl]_&]:hover:text-slate-950`
    : `${btnBase} min-h-[36px] border-white/[0.12] bg-[#05070B] px-3 py-1.5 text-xs text-[#E2E8F0] hover:border-[#D4AF37]/50 hover:text-[#F8FAFC] [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-slate-50 [[data-theme=pearl]_&]:text-slate-800 [[data-theme=pearl]_&]:hover:border-[#9A6F0C] [[data-theme=pearl]_&]:hover:bg-white [[data-theme=pearl]_&]:hover:text-slate-950`;

  if (compact) {
    return (
      <div
        role="region"
        aria-label={badgeLabel}
        className={`flex flex-col gap-2 rounded-xl border border-white/[0.08] bg-[#05070B]/90 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50 ${className}`}
      >
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#D4AF37]/35 bg-[#D4AF37]/10 px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#D4AF37] [[data-theme=pearl]_&]:border-amber-300 [[data-theme=pearl]_&]:bg-amber-50 [[data-theme=pearl]_&]:text-[#7C5806]">
            <Share2 className="h-3 w-3" aria-hidden="true" />
            <span>{badgeLabel}</span>
          </span>
          <span className="truncate text-xs font-medium text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">
            {title}
          </span>
          {refCode && (
            <span className="shrink-0 rounded border border-[#10B981]/30 bg-[#10B981]/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#10B981] [[data-theme=pearl]_&]:border-emerald-300 [[data-theme=pearl]_&]:bg-emerald-50 [[data-theme=pearl]_&]:text-emerald-800">
              ?ref={refCode}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          <a
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => emitTelemetry("whatsapp", whatsappHref)}
            aria-label="Share on WhatsApp"
            className={`${shareTriggerClass} hover:border-[#10B981]/50 hover:text-[#10B981] [[data-theme=pearl]_&]:hover:border-emerald-500 [[data-theme=pearl]_&]:hover:text-emerald-700`}
          >
            <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
            <span>WhatsApp</span>
          </a>
          <a
            href={telegramHref}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => emitTelemetry("telegram", telegramHref)}
            aria-label="Share on Telegram"
            className={`${shareTriggerClass} hover:border-[#38BDF8]/50 hover:text-[#38BDF8] [[data-theme=pearl]_&]:hover:border-sky-500 [[data-theme=pearl]_&]:hover:text-sky-700`}
          >
            <Send className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Telegram</span>
          </a>
          <a
            href={linkedInHref}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => emitTelemetry("linkedin", linkedInHref)}
            aria-label="Share on LinkedIn"
            className={`${shareTriggerClass} hover:border-[#38BDF8]/50 hover:text-[#38BDF8] [[data-theme=pearl]_&]:hover:border-sky-500 [[data-theme=pearl]_&]:hover:text-sky-700`}
          >
            <LinkedInIcon className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">LinkedIn</span>
          </a>
          <a
            href={xHref}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => emitTelemetry("x", xHref)}
            aria-label="Share on X"
            className={shareTriggerClass}
          >
            <XIcon className="h-3.5 w-3.5" />
            <span className="sr-only sm:not-sr-only">X</span>
          </a>
          <button
            type="button"
            onClick={() => void handleCopyLink()}
            aria-label={refCode ? "Copy referral share link" : "Copy share link"}
            className={`${btnBase} min-h-[32px] px-2.5 py-1 text-[11px] ${
              copied
                ? "border-[#10B981]/50 bg-[#10B981]/15 text-[#10B981] [[data-theme=pearl]_&]:border-emerald-400 [[data-theme=pearl]_&]:bg-emerald-50 [[data-theme=pearl]_&]:text-emerald-800"
                : "border-[#D4AF37]/40 bg-[#D4AF37]/10 text-[#E6C86E] hover:bg-[#D4AF37] hover:text-[#05070B] [[data-theme=pearl]_&]:border-amber-300 [[data-theme=pearl]_&]:bg-amber-50 [[data-theme=pearl]_&]:text-[#7C5806] [[data-theme=pearl]_&]:hover:bg-[#D4AF37] [[data-theme=pearl]_&]:hover:text-[#05070B]"
            }`}
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Copied!</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{refCode ? "Copy ?ref= Link" : "Copy Link"}</span>
              </>
            )}
          </button>
        </div>
      </div>
    );
  }

  return (
    <section
      aria-label={badgeLabel}
      className={`space-y-3.5 rounded-2xl border border-white/[0.08] bg-[#0B101B] p-4 sm:p-5 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:shadow-sm ${className}`}
    >
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D4AF37]/30 bg-[#D4AF37]/10 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#D4AF37] [[data-theme=pearl]_&]:border-amber-300 [[data-theme=pearl]_&]:bg-amber-50 [[data-theme=pearl]_&]:text-[#7C5806]">
              <Share2 className="h-3 w-3" aria-hidden="true" />
              <span>{badgeLabel}</span>
            </span>
            {refCode && (
              <span className="inline-flex items-center rounded-full border border-[#10B981]/30 bg-[#10B981]/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#10B981] [[data-theme=pearl]_&]:border-emerald-300 [[data-theme=pearl]_&]:bg-emerald-50 [[data-theme=pearl]_&]:text-emerald-800">
                Attributed ?ref={refCode}
              </span>
            )}
          </div>
          <h3 className="text-sm font-bold leading-snug text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
            {title}
          </h3>
          {trimmedSummary && (
            <p className="text-xs leading-relaxed text-[#CBD5E1] [[data-theme=pearl]_&]:text-slate-600">
              {trimmedSummary}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <a
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => emitTelemetry("whatsapp", whatsappHref)}
            aria-label="Share on WhatsApp"
            className={`${shareTriggerClass} hover:border-[#10B981]/50 hover:text-[#10B981] [[data-theme=pearl]_&]:hover:border-emerald-500 [[data-theme=pearl]_&]:hover:text-emerald-700`}
          >
            <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
            <span>WhatsApp</span>
          </a>

          <a
            href={telegramHref}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => emitTelemetry("telegram", telegramHref)}
            aria-label="Share on Telegram"
            className={`${shareTriggerClass} hover:border-[#38BDF8]/50 hover:text-[#38BDF8] [[data-theme=pearl]_&]:hover:border-sky-500 [[data-theme=pearl]_&]:hover:text-sky-700`}
          >
            <Send className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Telegram</span>
          </a>

          <a
            href={linkedInHref}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => emitTelemetry("linkedin", linkedInHref)}
            aria-label="Share on LinkedIn"
            className={`${shareTriggerClass} hover:border-[#38BDF8]/50 hover:text-[#38BDF8] [[data-theme=pearl]_&]:hover:border-sky-500 [[data-theme=pearl]_&]:hover:text-sky-700`}
          >
            <LinkedInIcon className="h-3.5 w-3.5" />
            <span>LinkedIn</span>
          </a>

          <a
            href={xHref}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => emitTelemetry("x", xHref)}
            aria-label="Share on X"
            className={shareTriggerClass}
          >
            <XIcon className="h-3.5 w-3.5" />
            <span>X</span>
          </a>

          <button
            type="button"
            onClick={() => void handleCopyLink()}
            aria-label={refCode ? "Copy attributed share link" : "Copy share link"}
            className={`${btnBase} min-h-[36px] px-3 py-1.5 text-xs ${
              copied
                ? "border-[#10B981]/50 bg-[#10B981]/15 text-[#10B981] [[data-theme=pearl]_&]:border-emerald-400 [[data-theme=pearl]_&]:bg-emerald-50 [[data-theme=pearl]_&]:text-emerald-800"
                : "border-[#D4AF37]/40 bg-[#D4AF37]/12 text-[#E6C86E] hover:bg-[#D4AF37] hover:text-[#05070B] [[data-theme=pearl]_&]:border-amber-300 [[data-theme=pearl]_&]:bg-amber-50 [[data-theme=pearl]_&]:text-[#7C5806] [[data-theme=pearl]_&]:hover:bg-[#D4AF37] [[data-theme=pearl]_&]:hover:text-[#05070B]"
            }`}
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Copied!</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{refCode ? "Copy ?ref= Link" : "Copy Link"}</span>
              </>
            )}
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.08] pt-3 [[data-theme=pearl]_&]:border-slate-200">
        <span className="font-mono text-[11px] text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">
          Join the live market desk:
        </span>
        <div className="flex flex-wrap items-center gap-2">
          <a
            href={BRANDING.telegramChannelUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => emitTelemetry("join_telegram_desk", BRANDING.telegramChannelUrl)}
            className="inline-flex min-h-[30px] items-center gap-1.5 rounded-full border border-[#38BDF8]/30 bg-[#38BDF8]/10 px-3 py-1 font-mono text-[11px] font-semibold text-[#38BDF8] transition-colors hover:border-[#38BDF8]/60 hover:bg-[#38BDF8]/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38BDF8] [[data-theme=pearl]_&]:border-sky-300 [[data-theme=pearl]_&]:bg-sky-50 [[data-theme=pearl]_&]:text-sky-700 [[data-theme=pearl]_&]:hover:bg-sky-100"
          >
            <Send className="h-3 w-3" aria-hidden="true" />
            <span>Join Telegram Desk</span>
          </a>
          <a
            href={BRANDING.whatsappCommunityUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => emitTelemetry("join_whatsapp_community", BRANDING.whatsappCommunityUrl)}
            className="inline-flex min-h-[30px] items-center gap-1.5 rounded-full border border-[#10B981]/30 bg-[#10B981]/10 px-3 py-1 font-mono text-[11px] font-semibold text-[#10B981] transition-colors hover:border-[#10B981]/60 hover:bg-[#10B981]/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#10B981] [[data-theme=pearl]_&]:border-emerald-300 [[data-theme=pearl]_&]:bg-emerald-50 [[data-theme=pearl]_&]:text-emerald-700 [[data-theme=pearl]_&]:hover:bg-emerald-100"
          >
            <Users className="h-3 w-3" aria-hidden="true" />
            <span>WhatsApp Community</span>
          </a>
        </div>
      </div>
    </section>
  );
};

export default ViralShareBar;
