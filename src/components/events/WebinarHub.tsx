import React, { useState, useEffect } from "react";
import { Calendar, Clock, Video, CheckCircle2, ShieldCheck, Building2, User, ArrowRight, X } from "lucide-react";
import { getAttribution } from "../../lib/attribution";
import { fetchPublicWebinarsShared } from "../../lib/siteConfigCache";

export interface WebinarItem {
  id: string;
  title: string;
  slug: string;
  summary: string;
  speaker_name: string;
  sponsor_broker_name: string;
  scheduled_at: string;
  status?: "upcoming" | "live" | "past";
  stream_or_join_url?: string;
  recording_url?: string | null;
  is_published?: boolean;
}

interface WebinarHubProps {
  className?: string;
  compact?: boolean;
}

export const WebinarHub: React.FC<WebinarHubProps> = ({ className = "", compact = false }) => {
  const [webinars, setWebinars] = useState<WebinarItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedWebinar, setSelectedWebinar] = useState<WebinarItem | null>(null);
  const [isRegistering, setIsRegistering] = useState(false);
  const [registeredSuccess, setRegisteredSuccess] = useState(false);
  const [regError, setRegError] = useState<string | null>(null);

  // Form fields
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [telegramHandle, setTelegramHandle] = useState("");
  const [tradingSegment, setTradingSegment] = useState<"forex" | "crypto" | "indices" | "algo" | "ib">("forex");

  useEffect(() => {
    let active = true;
    const fetchWebinars = async () => {
      try {
        const rows = await fetchPublicWebinarsShared();
        if (active && Array.isArray(rows)) {
          setWebinars(rows as WebinarItem[]);
        }
      } catch {
        // Fallback is handled inside controller
      } finally {
        if (active) setLoading(false);
      }
    };
    void fetchWebinars();
    return () => { active = false; };
  }, []);

  const openRegistrationModal = (item: WebinarItem) => {
    setSelectedWebinar(item);
    setRegisteredSuccess(false);
    setRegError(null);
  };

  const closeRegistrationModal = () => {
    setSelectedWebinar(null);
    setRegisteredSuccess(false);
    setRegError(null);
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedWebinar || !email.trim()) return;

    setIsRegistering(true);
    setRegError(null);

    const attribution = getAttribution();

    try {
      const res = await fetch(`/api/webinars/${selectedWebinar.id}/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: fullName.trim() || undefined,
          email: email.trim().toLowerCase(),
          telegram_handle: telegramHandle.trim() || undefined,
          trading_segment: tradingSegment,
          utm_source: attribution.ref,
          utm_campaign: attribution.campaign,
          utm_medium: attribution.channel,
          ref: attribution.ref
        })
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Unable to confirm registration");
      }

      setRegisteredSuccess(true);
    } catch (err: any) {
      setRegError(err.message || "Failed to submit registration");
    } finally {
      setIsRegistering(false);
    }
  };

  return (
    <div className={`space-y-6 ${className}`}>
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#D4AF37]/10 border border-[#D4AF37]/30 text-[#D4AF37] font-mono text-xs font-bold uppercase tracking-widest mb-2">
            <Video className="w-3.5 h-3.5 text-[#D4AF37]" />
            Broker-Sponsored Live Briefings
          </div>
          <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight uppercase">
            Institutional Webinars &amp; <span className="text-[#D4AF37] font-serif italic">Macro Desks</span>
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-1 max-w-2xl">
            Live sessions breakdown central bank policy shifts, order flow mechanics, and prop-firm compliance. 100% Free registration sponsored by vetted partner brokers.
          </p>
        </div>
      </div>

      {/* Webinar Cards Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {[1, 2].map(n => (
            <div key={n} className="h-64 rounded-2xl bg-[#0D121D] border border-white/[0.08] animate-pulse" />
          ))}
        </div>
      ) : webinars.length === 0 ? (
        <div className="rounded-2xl border border-white/[0.08] bg-[#0D121D] p-8 text-center">
          <p className="font-mono text-xs uppercase tracking-widest text-[#D4AF37]">
            Desk Schedule Pending
          </p>
          <p className="mt-2 text-sm text-slate-300">
            No live broker-sponsored briefings are currently scheduled. New institutional sessions are published in the CRM schedule.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {webinars.map(webinar => {
            const date = new Date(webinar.scheduled_at);
            const ts = date.getTime();
            const isPast =
              webinar.status === "past" ||
              (Number.isFinite(ts) && ts < Date.now() - 3 * 3600 * 1000);
            const isLive = webinar.status === "live";
            const dateStr = Number.isFinite(ts)
              ? date.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" })
              : "Upcoming Sunday";
            const timeStr = Number.isFinite(ts)
              ? date.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", timeZoneName: "short" })
              : "14:00 UTC";

            return (
              <div
                key={webinar.id || webinar.slug}
                className="group relative rounded-2xl border border-white/[0.08] bg-[#0D121D] p-6 hover:border-[#D4AF37]/40 transition-all shadow-xl shadow-black/40 flex flex-col justify-between"
              >
                <div className="space-y-4">
                  {/* Sponsor Broker Badge */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white/[0.04] border border-white/[0.08] text-[10px] font-mono font-bold text-slate-300">
                      <Building2 className="w-3 h-3 text-[#D4AF37]" />
                      Sponsor: {webinar.sponsor_broker_name || "Tier-1 Partner Desk"}
                    </span>
                    {isLive ? (
                      <span className="text-[10px] font-mono text-emerald-400 font-bold px-2 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/30 uppercase">
                        Live Now
                      </span>
                    ) : isPast ? (
                      <span className="text-[10px] font-mono text-slate-400 font-bold px-2 py-0.5 rounded bg-white/[0.04] border border-white/10 uppercase">
                        Session Completed
                      </span>
                    ) : (
                      <span className="text-[10px] font-mono text-[#D4AF37] font-bold px-2 py-0.5 rounded bg-[#D4AF37]/10 border border-[#D4AF37]/20 uppercase">
                        100% Free Pass
                      </span>
                    )}
                  </div>

                  {/* Title */}
                  <h3 className="text-base sm:text-lg font-bold text-white group-hover:text-[#D4AF37] transition-colors leading-snug">
                    {webinar.title}
                  </h3>

                  {/* Summary */}
                  <p className="text-xs text-slate-400 leading-relaxed line-clamp-3">
                    {webinar.summary}
                  </p>

                  {/* Date & Speaker info */}
                  <div className="grid grid-cols-2 gap-3 pt-3 border-t border-white/[0.06] text-xs font-mono">
                    <div className="flex items-center gap-2 text-slate-300">
                      <Calendar className="w-3.5 h-3.5 text-[#D4AF37]" />
                      <span>{dateStr}</span>
                    </div>
                    <div className="flex items-center gap-2 text-slate-300">
                      <Clock className="w-3.5 h-3.5 text-[#D4AF37]" />
                      <span>{timeStr}</span>
                    </div>
                    <div className="flex items-center gap-2 text-slate-400 col-span-2">
                      <User className="w-3.5 h-3.5 text-slate-500" />
                      <span>Speaker: {webinar.speaker_name}</span>
                    </div>
                  </div>
                </div>

                {/* CTA */}
                <div className="mt-6 pt-4 border-t border-white/[0.06] flex items-center justify-between">
                  {isPast ? (
                    <>
                      <span className="text-[11px] font-mono text-slate-400 flex items-center gap-1">
                        Archived Briefing
                      </span>
                      {webinar.recording_url ? (
                        <a
                          href={webinar.recording_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[#D4AF37]/40 bg-[#D4AF37]/10 text-[#D4AF37] font-bold text-xs uppercase tracking-wider hover:bg-[#D4AF37] hover:text-[#06080D] transition-all"
                        >
                          Watch Replay
                          <ArrowRight className="w-3.5 h-3.5" />
                        </a>
                      ) : (
                        <a
                          href="/webinars"
                          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-white/10 bg-white/[0.04] text-slate-300 font-bold text-xs uppercase tracking-wider hover:border-[#D4AF37]/40 hover:text-white transition-all"
                        >
                          View Schedule
                          <ArrowRight className="w-3.5 h-3.5" />
                        </a>
                      )}
                    </>
                  ) : (
                    <>
                      <span className="text-[11px] font-mono text-emerald-400 flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Direct Calendar Invite
                      </span>
                      <button
                        type="button"
                        onClick={() => openRegistrationModal(webinar)}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#D4AF37] text-[#06080D] font-bold text-xs uppercase tracking-wider hover:bg-[#e6c86e] transition-all shadow-md shadow-[#D4AF37]/10 cursor-pointer"
                      >
                        {isLive ? "Join Live" : "Register 1-Click"}
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 1-Click Registration Modal */}
      {selectedWebinar && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="webinar-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-lg rounded-2xl border border-[#D4AF37]/40 bg-[#0D121D] p-6 sm:p-8 shadow-2xl space-y-6 relative">
            <button
              type="button"
              onClick={closeRegistrationModal}
              className="absolute top-5 right-5 text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            {registeredSuccess ? (
              <div className="text-center py-6 space-y-4">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400">
                  <CheckCircle2 className="w-8 h-8" />
                </div>
                <h3 className="text-xl font-bold text-white uppercase">
                  Seat Reserved Successfully
                </h3>
                <p className="text-xs text-slate-300 leading-relaxed max-w-md mx-auto">
                  You are confirmed for <strong className="text-white font-semibold">{selectedWebinar.title}</strong>. A calendar invite and direct stream access link have been attributed to <strong className="text-[#D4AF37]">{email}</strong>.
                </p>
                <div className="p-3 rounded-xl bg-white/[0.02] border border-white/[0.06] text-[11px] font-mono text-slate-400">
                  Sponsor Broker: <span className="text-white">{selectedWebinar.sponsor_broker_name}</span> | Raw 0.0 Pip ECN Desk
                </div>
                <button
                  type="button"
                  onClick={closeRegistrationModal}
                  className="w-full py-2.5 rounded-xl bg-[#D4AF37] text-[#06080D] font-bold text-xs uppercase tracking-widest hover:bg-[#e6c86e] transition-colors cursor-pointer"
                >
                  Done
                </button>
              </div>
            ) : (
              <>
                <div>
                  <div className="text-[10px] uppercase font-mono font-bold tracking-widest text-[#D4AF37] mb-1">
                    Free Sponsored Registration
                  </div>
                  <h3 id="webinar-modal-title" className="text-lg sm:text-xl font-bold text-white leading-snug">
                    {selectedWebinar.title}
                  </h3>
                  <p className="text-xs text-slate-400 mt-1.5">
                    Sponsored by <span className="text-white font-semibold">{selectedWebinar.sponsor_broker_name}</span>. Enter your details to receive the stream link and recording.
                  </p>
                </div>

                {regError && (
                  <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300 font-mono">
                    {regError}
                  </div>
                )}

                <form onSubmit={handleRegisterSubmit} className="space-y-4">
                  <div>
                    <label className="block text-xs font-mono text-slate-300 mb-1">
                      Full Name
                    </label>
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={e => setFullName(e.target.value)}
                      placeholder="e.g. Alex Vance"
                      className="w-full rounded-xl border border-white/[0.12] bg-[#06080D] px-3.5 py-2 text-xs text-white focus:border-[#D4AF37] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-mono text-slate-300 mb-1">
                      Work / Trading Email
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={e => setEmail(e.target.value)}
                      placeholder="e.g. trader@desk.com"
                      className="w-full rounded-xl border border-white/[0.12] bg-[#06080D] px-3.5 py-2 text-xs text-white focus:border-[#D4AF37] focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-mono text-slate-300 mb-1">
                        Telegram Handle (optional)
                      </label>
                      <input
                        type="text"
                        value={telegramHandle}
                        onChange={e => setTelegramHandle(e.target.value)}
                        placeholder="@username"
                        className="w-full rounded-xl border border-white/[0.12] bg-[#06080D] px-3.5 py-2 text-xs text-white focus:border-[#D4AF37] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-mono text-slate-300 mb-1">
                        Primary Asset Track
                      </label>
                      <select
                        value={tradingSegment}
                        onChange={e => setTradingSegment(e.target.value as any)}
                        className="w-full rounded-xl border border-white/[0.12] bg-[#06080D] px-3 py-2 text-xs text-white focus:border-[#D4AF37] focus:outline-none"
                      >
                        <option value="forex">Forex Majors &amp; Minors</option>
                        <option value="crypto">Crypto &amp; On-Chain</option>
                        <option value="indices">Equity Indices (US30, NAS100)</option>
                        <option value="algo">Algorithmic MQL5 / Python</option>
                        <option value="ib">Introducing Broker (IB)</option>
                      </select>
                    </div>
                  </div>

                  <div className="pt-2">
                    <button
                      type="submit"
                      disabled={isRegistering || !email.trim()}
                      className="w-full py-3 rounded-xl bg-[#D4AF37] text-[#06080D] font-bold text-xs uppercase tracking-widest hover:bg-[#e6c86e] disabled:opacity-50 transition-all shadow-lg shadow-[#D4AF37]/20 cursor-pointer"
                    >
                      {isRegistering ? "Securing Seat & Attributing Sponsor..." : "Confirm Free Registration"}
                    </button>
                  </div>

                  <div className="flex items-center justify-center gap-2 text-[10px] text-slate-500 font-mono">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                    Zero spam. Direct calendar invite + sponsor ECN rebate pass included.
                  </div>
                </form>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
