import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { motion } from "motion/react";
import { X, Check, ArrowRight, Calendar, ShieldCheck } from "lucide-react";
import { useAuth } from "../../contexts/AuthContext";
import { tracker } from "../../core/tracker";
import { BRANDING } from "../../constants/branding";
import { getAttribution, withAttribution } from "../../lib/attribution";
import { trackConversion } from "../../lib/tracking";
import { Webinar } from "../../types";

interface RegistrationModalProps {
  webinar: Webinar;
  onClose: () => void;
  onSuccess?: () => void;
}

export const RegistrationModal: React.FC<RegistrationModalProps> = ({
  webinar,
  onClose,
  onSuccess,
}) => {
  const { user, userProfile } = useAuth();
  const [isConfirmed, setIsConfirmed] = useState(false);
  const [confirmationId, setConfirmationId] = useState<string>("");
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    country: "",
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (user) {
      setFormData((prev) => ({
        ...prev,
        name: prev.name || userProfile?.full_name || "",
        email: prev.email || user.email || "",
      }));
    }
  }, [user, userProfile]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  const seatsRemaining =
    typeof webinar.max_attendees === "number" && webinar.max_attendees > 0
      ? Math.max(0, webinar.max_attendees - (webinar.registration_count || 0))
      : null;

  const isPaidSession = Boolean(webinar.is_paid && webinar.price > 0);
  const webinarDate = new Date(webinar.date_time);
  const hasValidDate = Number.isFinite(webinarDate.getTime());

  const handleSubmit = async (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    const cleanEmail = formData.email.trim().toLowerCase();
    const cleanName = formData.name.trim();
    if (!cleanName || !cleanEmail) {
      setError("Please enter your full name and email address.");
      return;
    }

    setLoading(true);
    setError("");

    const attribution = getAttribution();

    try {
      const response = await fetch(
        `/api/webinars/${encodeURIComponent(webinar.id)}/register`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify(
            withAttribution({
              full_name: cleanName,
              email: cleanEmail,
              phone: formData.phone.trim() || undefined,
              telegram_handle: formData.phone.trim() || undefined,
              country: formData.country.trim() || undefined,
              trading_segment: "forex",
              utm_source: attribution.ref,
              utm_campaign: attribution.campaign,
              utm_medium: attribution.channel,
              ref: attribution.ref,
              sponsor: attribution.sponsor,
            })
          ),
        }
      );

      const json = (await response.json().catch(() => null)) as
        | { success?: boolean; error?: string; data?: { registration_id?: string } }
        | null;

      if (!response.ok || (json && json.success === false)) {
        throw new Error(json?.error || `Registration failed (${response.status}). Please try again.`);
      }

      const regId = json?.data?.registration_id || `IFX-${Date.now().toString(36).toUpperCase()}`;
      setConfirmationId(regId);

      try {
        void tracker.identify(user?.id || cleanEmail, cleanEmail);
        void tracker.track("webinar_register", {
          webinar_id: webinar.id,
          title: webinar.title,
          registration_id: regId,
          ...attribution,
        });
        trackConversion("CompleteRegistration", {
          label: webinar.title,
          category: "webinar_registration",
          valueUsd: isPaidSession ? webinar.price : undefined,
          metadata: {
            webinar_id: webinar.id,
            registration_id: regId,
            ref: attribution.ref,
            campaign: attribution.campaign,
            channel: attribution.channel,
            sponsor: attribution.sponsor,
          },
        });
      } catch {
        // Non-blocking telemetry
      }

      setIsConfirmed(true);
    } catch (err: unknown) {
      setError(
        err instanceof Error && err.message
          ? err.message
          : "Unable to complete registration. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  const gCalDates = hasValidDate
    ? `${webinarDate.toISOString().replaceAll(/-|:|\.\d+/g, "")}/${new Date(
        webinarDate.getTime() + 60 * 60 * 1000
      )
        .toISOString()
        .replaceAll(/-|:|\.\d+/g, "")}`
    : "";

  const modalNode = (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4 overflow-y-auto"
    >
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-labelledby="webinar-registration-modal-title"
        initial={{ scale: 0.96, y: 16 }}
        animate={{ scale: 1, y: 0 }}
        exit={{ scale: 0.96, y: 16 }}
        onClick={(e) => e.stopPropagation()}
        className="relative my-auto w-full max-w-lg overflow-hidden rounded-2xl border border-[#D4AF37]/30 bg-[#0B101B] text-[#F8FAFC] shadow-2xl [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close registration modal"
          className="absolute top-4 right-4 z-10 rounded-full border border-white/[0.12] bg-[#05070B]/80 p-2 text-[#E2E8F0] transition-colors hover:bg-white/10 hover:text-white cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-slate-100 [[data-theme=pearl]_&]:text-slate-700 [[data-theme=pearl]_&]:hover:bg-slate-200 [[data-theme=pearl]_&]:hover:text-slate-900"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>

        {!isConfirmed ? (
          <div className="p-6 sm:p-8">
            <div className="mb-5 pr-8">
              <div className="mb-1.5 font-mono text-[10px] font-bold uppercase tracking-widest text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]">
                Sponsored Institutional Briefing
              </div>
              <h2
                id="webinar-registration-modal-title"
                className="text-2xl font-bold text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900"
              >
                Reserve Your Seat
              </h2>
              <p className="mt-1 text-sm text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">
                Session:{" "}
                <span className="font-semibold text-[#10B981] [[data-theme=pearl]_&]:text-emerald-700">
                  {webinar.title}
                </span>
              </p>
            </div>

            {seatsRemaining !== null && (
              <div className="mb-5 flex items-center justify-between rounded-xl border border-[#D4AF37]/30 bg-[#D4AF37]/10 px-4 py-3 [[data-theme=pearl]_&]:border-amber-300 [[data-theme=pearl]_&]:bg-amber-50">
                <span className="font-mono text-xs font-bold uppercase tracking-wider text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]">
                  Live Cohort Capacity
                </span>
                <span className="font-mono text-xs font-bold tabular-nums text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                  {seatsRemaining} seats remaining
                </span>
              </div>
            )}

            <div className="mb-5 rounded-xl border border-white/[0.08] bg-[#05070B] p-4 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50">
              <div className="flex items-center gap-3.5 pb-3 border-b border-white/[0.08] [[data-theme=pearl]_&]:border-slate-200">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#10B981]/30 bg-[#10B981]/10 text-[#10B981] [[data-theme=pearl]_&]:border-emerald-300 [[data-theme=pearl]_&]:bg-emerald-50 [[data-theme=pearl]_&]:text-emerald-700">
                  <Calendar className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <div className="text-sm font-bold text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                    {hasValidDate
                      ? webinarDate.toLocaleDateString("en-US", {
                          weekday: "long",
                          month: "long",
                          day: "numeric",
                        })
                      : "Upcoming Sunday Desk"}
                  </div>
                  <div className="text-xs font-mono tabular-nums text-[#CBD5E1] [[data-theme=pearl]_&]:text-slate-600">
                    {hasValidDate
                      ? webinarDate.toLocaleTimeString("en-US", {
                          hour: "2-digit",
                          minute: "2-digit",
                          timeZoneName: "short",
                        })
                      : "20:00 UTC"}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between pt-3">
                <span className="font-mono text-xs uppercase tracking-wider text-[#CBD5E1] [[data-theme=pearl]_&]:text-slate-700">
                  Access Tier
                </span>
                <span className="font-mono text-sm font-bold tabular-nums text-[#10B981] [[data-theme=pearl]_&]:text-emerald-700">
                  {isPaidSession ? `$${webinar.price} USD` : "Free (Sponsored)"}
                </span>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div>
                <label
                  htmlFor="webinar-reg-name"
                  className="mb-1 block text-xs font-semibold text-[#CBD5E1] [[data-theme=pearl]_&]:text-slate-700"
                >
                  Full Name *
                </label>
                <input
                  id="webinar-reg-name"
                  required
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="Alex Mercer"
                  className="w-full min-h-[42px] rounded-lg border border-white/[0.14] bg-[#05070B] px-3.5 py-2.5 text-sm text-[#F8FAFC] placeholder:text-[#9CA3AF] focus:border-[#D4AF37] focus:ring-2 focus:ring-[#D4AF37]/25 focus:outline-none [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-slate-50 [[data-theme=pearl]_&]:text-slate-900 [[data-theme=pearl]_&]:placeholder:text-slate-500"
                />
              </div>

              <div>
                <label
                  htmlFor="webinar-reg-email"
                  className="mb-1 block text-xs font-semibold text-[#CBD5E1] [[data-theme=pearl]_&]:text-slate-700"
                >
                  Email Address *
                </label>
                <input
                  id="webinar-reg-email"
                  required
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  placeholder="trader@domain.com"
                  className="w-full min-h-[42px] rounded-lg border border-white/[0.14] bg-[#05070B] px-3.5 py-2.5 text-sm text-[#F8FAFC] placeholder:text-[#9CA3AF] focus:border-[#D4AF37] focus:ring-2 focus:ring-[#D4AF37]/25 focus:outline-none [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-slate-50 [[data-theme=pearl]_&]:text-slate-900 [[data-theme=pearl]_&]:placeholder:text-slate-500"
                />
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="webinar-reg-phone"
                    className="mb-1 block text-xs font-semibold text-[#CBD5E1] [[data-theme=pearl]_&]:text-slate-700"
                  >
                    Telegram or Phone
                  </label>
                  <input
                    id="webinar-reg-phone"
                    type="text"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    placeholder="@handle or +971..."
                    className="w-full min-h-[42px] rounded-lg border border-white/[0.14] bg-[#05070B] px-3.5 py-2.5 text-sm text-[#F8FAFC] placeholder:text-[#9CA3AF] focus:border-[#D4AF37] focus:ring-2 focus:ring-[#D4AF37]/25 focus:outline-none [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-slate-50 [[data-theme=pearl]_&]:text-slate-900 [[data-theme=pearl]_&]:placeholder:text-slate-500"
                  />
                </div>
                <div>
                  <label
                    htmlFor="webinar-reg-country"
                    className="mb-1 block text-xs font-semibold text-[#CBD5E1] [[data-theme=pearl]_&]:text-slate-700"
                  >
                    Country
                  </label>
                  <input
                    id="webinar-reg-country"
                    type="text"
                    value={formData.country}
                    onChange={(e) => setFormData({ ...formData, country: e.target.value })}
                    placeholder="e.g. United Arab Emirates"
                    className="w-full min-h-[42px] rounded-lg border border-white/[0.14] bg-[#05070B] px-3.5 py-2.5 text-sm text-[#F8FAFC] placeholder:text-[#9CA3AF] focus:border-[#D4AF37] focus:ring-2 focus:ring-[#D4AF37]/25 focus:outline-none [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-slate-50 [[data-theme=pearl]_&]:text-slate-900 [[data-theme=pearl]_&]:placeholder:text-slate-500"
                  />
                </div>
              </div>

              {error && (
                <div
                  role="alert"
                  className="rounded-lg border border-rose-500/35 bg-rose-500/10 p-3 text-xs text-rose-200 [[data-theme=pearl]_&]:border-rose-300 [[data-theme=pearl]_&]:bg-rose-50 [[data-theme=pearl]_&]:text-rose-800"
                >
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full min-h-[44px] cursor-pointer rounded-xl bg-[#D4AF37] px-5 py-3 font-mono text-xs font-bold uppercase tracking-wider text-[#05070B] transition-colors hover:bg-[#E6C25A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] disabled:cursor-not-allowed disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {loading ? (
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#05070B] border-t-transparent" />
                ) : (
                  <>
                    <span>{isPaidSession ? "Request Seat & Invoice" : "Confirm Free Webinar Seat"}</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </>
                )}
              </button>
            </form>

            <div className="mt-4 flex items-start gap-2 text-[11px] leading-relaxed text-[#CBD5E1] [[data-theme=pearl]_&]:text-slate-600">
              <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]" aria-hidden="true" />
              <p>
                By registering, you agree to receive session reminders and our{" "}
                <a href="/terms" target="_blank" rel="noopener noreferrer" className="underline hover:text-[#F8FAFC] [[data-theme=pearl]_&]:hover:text-slate-900">
                  Terms
                </a>
                ,{" "}
                <a href="/privacy" target="_blank" rel="noopener noreferrer" className="underline hover:text-[#F8FAFC] [[data-theme=pearl]_&]:hover:text-slate-900">
                  Privacy
                </a>
                , and{" "}
                <a href="/risk" target="_blank" rel="noopener noreferrer" className="underline hover:text-[#F8FAFC] [[data-theme=pearl]_&]:hover:text-slate-900">
                  Risk Disclosures
                </a>
                . Educational research only; not investment advice.
              </p>
            </div>
          </div>
        ) : (
          <div className="p-6 sm:p-8 text-center">
            <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-full border border-[#10B981]/35 bg-[#10B981]/10 text-[#10B981] [[data-theme=pearl]_&]:border-emerald-300 [[data-theme=pearl]_&]:bg-emerald-50 [[data-theme=pearl]_&]:text-emerald-700">
              <Check className="h-7 w-7" aria-hidden="true" />
            </div>
            <h3 className="text-2xl font-bold text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
              Seat Confirmed
            </h3>
            <p className="mt-2 text-sm text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">
              You are registered for <strong className="text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">{webinar.title}</strong>. Confirmation sent to{" "}
              <span className="font-mono">{formData.email}</span>
              {confirmationId ? ` (${confirmationId})` : ""}.
            </p>

            <div className="my-6 rounded-xl border border-white/[0.08] bg-[#05070B] p-4 text-left [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50">
              <div className="mb-3 font-mono text-[11px] font-bold uppercase tracking-wider text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]">
                Next Steps
              </div>
              <ul className="space-y-3 text-xs text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">
                <li className="flex flex-col gap-2">
                  <div className="flex items-center gap-2">
                    <Check className="h-4 w-4 text-[#10B981] [[data-theme=pearl]_&]:text-emerald-700" aria-hidden="true" />
                    <span className="font-semibold text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                      Add session to your calendar
                    </span>
                  </div>
                  {hasValidDate && (
                    <div className="flex flex-col sm:flex-row gap-2 pl-6">
                      <a
                        href={`https://calendar.google.com/calendar/r/eventedit?text=${encodeURIComponent(
                          webinar.title
                        )}&dates=${gCalDates}&details=${encodeURIComponent(
                          webinar.description || "Institutional Market Briefing"
                        )}&location=Online`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="rounded-lg border border-[#10B981]/35 bg-[#10B981]/10 px-3.5 py-2 text-center font-mono text-[11px] font-bold uppercase tracking-wider text-[#10B981] transition-colors hover:bg-[#10B981] hover:text-[#05070B] [[data-theme=pearl]_&]:border-emerald-300 [[data-theme=pearl]_&]:bg-emerald-50 [[data-theme=pearl]_&]:text-emerald-800 [[data-theme=pearl]_&]:hover:bg-emerald-700 [[data-theme=pearl]_&]:hover:text-white"
                      >
                        Google Calendar
                      </a>
                      <a
                        href={`data:text/calendar;charset=utf-8,${encodeURIComponent(
                          [
                            "BEGIN:VCALENDAR",
                            "VERSION:2.0",
                            "BEGIN:VEVENT",
                            `DTSTART:${webinarDate.toISOString().replaceAll(/-|:|\.\d+/g, "")}`,
                            `DTEND:${new Date(webinarDate.getTime() + 60 * 60 * 1000)
                              .toISOString()
                              .replaceAll(/-|:|\.\d+/g, "")}`,
                            `SUMMARY:${webinar.title}`,
                            `DESCRIPTION:${webinar.description || "Institutional Market Briefing"}`,
                            "LOCATION:Online",
                            "END:VEVENT",
                            "END:VCALENDAR",
                          ].join("\n")
                        )}`}
                        download={`${webinar.title.replaceAll(/[^a-z0-9]/gi, "_")}.ics`}
                        className="rounded-lg border border-[#38BDF8]/35 bg-[#38BDF8]/10 px-3.5 py-2 text-center font-mono text-[11px] font-bold uppercase tracking-wider text-[#38BDF8] transition-colors hover:bg-[#38BDF8] hover:text-[#05070B] [[data-theme=pearl]_&]:border-sky-300 [[data-theme=pearl]_&]:bg-sky-50 [[data-theme=pearl]_&]:text-sky-800 [[data-theme=pearl]_&]:hover:bg-sky-700 [[data-theme=pearl]_&]:hover:text-white"
                      >
                        Apple / Outlook (.ics)
                      </a>
                    </div>
                  )}
                </li>
                <li className="flex items-center gap-2">
                  <Check className="h-4 w-4 text-[#10B981] [[data-theme=pearl]_&]:text-emerald-700" aria-hidden="true" />
                  <span>Join 10 minutes early for audio verification</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="h-4 w-4 text-[#10B981] [[data-theme=pearl]_&]:text-emerald-700" aria-hidden="true" />
                  <span>Prepare macro and risk-sizing questions for live Q&amp;A</span>
                </li>
              </ul>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={() => {
                  onSuccess?.();
                  onClose();
                }}
                className="flex-1 min-h-[44px] cursor-pointer rounded-xl border border-white/[0.14] bg-white/[0.06] px-4 py-3 text-xs font-bold uppercase tracking-wider text-[#F8FAFC] transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-slate-100 [[data-theme=pearl]_&]:text-slate-900 [[data-theme=pearl]_&]:hover:bg-slate-200"
              >
                Done
              </button>
              <a
                href={BRANDING.whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 min-h-[44px] rounded-xl bg-[#10B981] px-4 py-3 text-xs font-bold uppercase tracking-wider text-[#05070B] transition-colors hover:bg-[#34D399] flex items-center justify-center gap-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#10B981]"
              >
                <span>Join Trader Desk</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </a>
            </div>
          </div>
        )}
      </motion.div>
    </motion.div>
  );

  if (typeof document !== "undefined" && document.body) {
    return createPortal(modalNode, document.body);
  }
  return modalNode;
};
