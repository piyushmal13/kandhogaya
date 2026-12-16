import React, { useEffect, useMemo, useState } from "react";
import { Check, Copy, Share2 } from "lucide-react";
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

const WhatsAppIcon: React.FC<{ className?: string }> = ({ className = "h-4 w-4" }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
    <path d="M12.04 2a9.9 9.9 0 0 0-8.46 15.05L2.5 21.5l4.57-1.05A9.9 9.9 0 1 0 12.04 2Zm5.78 14.07c-.24.68-1.42 1.3-1.95 1.38-.51.07-1.15.1-1.86-.12-.44-.14-1-.33-1.71-.64-3-1.3-4.96-4.32-5.11-4.52-.15-.2-1.22-1.62-1.22-3.1 0-1.47.77-2.2 1.05-2.5.27-.3.6-.37.8-.37h.58c.18 0 .43-.07.67.51.24.59.84 2.04.91 2.19.08.15.13.33.03.53-.1.2-.15.32-.3.5-.15.17-.31.38-.45.51-.15.15-.3.31-.13.61.18.3.78 1.29 1.67 2.08 1.15 1.03 2.12 1.35 2.42 1.5.3.15.48.12.66-.07.17-.2.75-.87.95-1.17.2-.3.4-.25.67-.15.27.1 1.74.82 2.04.97.3.15.5.22.57.35.08.12.08.72-.16 1.4Z" />
  </svg>
);

const TelegramIcon: React.FC<{ className?: string }> = ({ className = "h-4 w-4" }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
    <path d="M21.2 4.6a1.1 1.1 0 0 0-1.12-.17L3.36 11.08a1.05 1.05 0 0 0 .06 1.98l4.18 1.36 1.62 5.04a.9.9 0 0 0 1.51.35l2.33-2.37 4.46 3.26a1.1 1.1 0 0 0 1.72-.67l2.54-14.2a1.1 1.1 0 0 0-.58-1.23ZM9.46 14.37l-.34 3.22-1.08-3.36 9.8-6.18-8.38 6.32Z" />
  </svg>
);

const LinkedInIcon: React.FC<{ className?: string }> = ({ className = "h-4 w-4" }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
    <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z" />
  </svg>
);

const XIcon: React.FC<{ className?: string }> = ({ className = "h-4 w-4" }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
  </svg>
);

export const ViralShareBar: React.FC<ViralShareBarProps> = ({
  title,
  summary = "",
  path,
  badgeLabel = "Share",
  compact = false,
  className = "",
}) => {
  const [copied, setCopied] = useState(false);
  const [canNativeShare, setCanNativeShare] = useState(false);

  useEffect(() => {
    setCanNativeShare(typeof navigator !== "undefined" && typeof navigator.share === "function");
  }, []);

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

  const handleNativeShare = async () => {
    emitTelemetry("native_share", shareUrl);
    try {
      if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
        await navigator.share({
          title,
          text: shareText,
          url: shareUrl,
        });
      }
    } catch {
      // User dismissed or native share unsupported
    }
  };

  const sizeClass = compact ? "h-8 w-8" : "h-9 w-9";
  const iconButtonClass = `inline-flex ${sizeClass} shrink-0 cursor-pointer items-center justify-center rounded-full border border-white/[0.12] bg-[#05070B] text-[#CBD5E1] transition-colors duration-150 hover:border-[#D4AF37]/60 hover:text-[#F8FAFC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-700 [[data-theme=pearl]_&]:hover:border-[#9A6F0C] [[data-theme=pearl]_&]:hover:text-slate-950 [[data-theme=pearl]_&]:focus-visible:outline-[#9A6F0C]`;

  return (
    <div
      role="region"
      aria-label={badgeLabel}
      className={`flex flex-wrap items-center justify-between gap-2 print:hidden ${
        compact
          ? "py-1"
          : "border-y border-white/[0.08] py-3 [[data-theme=pearl]_&]:border-slate-200"
      } ${className}`}
    >
      <div className="flex items-center gap-2">
        <span className="text-xs font-medium text-[#94A3B8] [[data-theme=pearl]_&]:text-slate-600">
          Share
        </span>
        {refCode && (
          <span className="rounded border border-[#10B981]/30 bg-[#10B981]/10 px-1.5 py-0.5 font-mono text-[10px] font-medium text-[#10B981] [[data-theme=pearl]_&]:border-emerald-300 [[data-theme=pearl]_&]:bg-emerald-50 [[data-theme=pearl]_&]:text-emerald-800">
            ?ref={refCode}
          </span>
        )}
      </div>

      <div className="flex items-center gap-1.5">
        <a
          href={whatsappHref}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => emitTelemetry("whatsapp", whatsappHref)}
          aria-label="Share on WhatsApp"
          title="Share on WhatsApp"
          className={`${iconButtonClass} hover:border-[#10B981]/55 hover:text-[#10B981] [[data-theme=pearl]_&]:hover:border-emerald-500 [[data-theme=pearl]_&]:hover:text-emerald-700`}
        >
          <WhatsAppIcon className="h-4 w-4" />
        </a>

        <a
          href={telegramHref}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => emitTelemetry("telegram", telegramHref)}
          aria-label="Share on Telegram"
          title="Share on Telegram"
          className={`${iconButtonClass} hover:border-[#38BDF8]/55 hover:text-[#38BDF8] [[data-theme=pearl]_&]:hover:border-sky-500 [[data-theme=pearl]_&]:hover:text-sky-700`}
        >
          <TelegramIcon className="h-4 w-4" />
        </a>

        <a
          href={linkedInHref}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => emitTelemetry("linkedin", linkedInHref)}
          aria-label="Share on LinkedIn"
          title="Share on LinkedIn"
          className={`${iconButtonClass} hover:border-[#38BDF8]/55 hover:text-[#38BDF8] [[data-theme=pearl]_&]:hover:border-sky-500 [[data-theme=pearl]_&]:hover:text-sky-700`}
        >
          <LinkedInIcon className="h-4 w-4" />
        </a>

        <a
          href={xHref}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => emitTelemetry("x", xHref)}
          aria-label="Share on X"
          title="Share on X"
          className={iconButtonClass}
        >
          <XIcon className="h-3.5 w-3.5" />
        </a>

        <button
          type="button"
          onClick={() => void handleCopyLink()}
          aria-label={copied ? "Link copied" : refCode ? "Copy attributed share link" : "Copy share link"}
          title={copied ? "Link copied" : "Copy link"}
          className={`inline-flex ${sizeClass} shrink-0 cursor-pointer items-center justify-center rounded-full border transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:focus-visible:outline-[#9A6F0C] ${
            copied
              ? "border-[#10B981]/50 bg-[#10B981]/15 text-[#10B981] [[data-theme=pearl]_&]:border-emerald-400 [[data-theme=pearl]_&]:bg-emerald-50 [[data-theme=pearl]_&]:text-emerald-800"
              : "border-white/[0.12] bg-[#05070B] text-[#CBD5E1] hover:border-[#D4AF37]/60 hover:text-[#F8FAFC] [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-700 [[data-theme=pearl]_&]:hover:border-[#9A6F0C] [[data-theme=pearl]_&]:hover:text-slate-950"
          }`}
        >
          {copied ? (
            <Check className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          ) : (
            <Copy className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
          )}
        </button>

        {canNativeShare && (
          <button
            type="button"
            onClick={() => void handleNativeShare()}
            aria-label="Share"
            title="Share"
            className={iconButtonClass}
          >
            <Share2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
          </button>
        )}
      </div>
      {summary ? <span className="sr-only">{summary}</span> : null}
    </div>
  );
};

export default ViralShareBar;
