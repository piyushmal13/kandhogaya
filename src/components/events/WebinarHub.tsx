import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, CalendarDays, CheckCircle2, Clock, UserRound, Video, X } from "lucide-react";
import { getAttribution } from "../../lib/attribution";

interface WebinarItem {
  id: string;
  title: string;
  slug: string;
  summary?: string | null;
  speaker_name?: string | null;
  sponsor_broker_name?: string | null;
  co_brand_name?: string | null;
  co_brand_logo_url?: string | null;
  co_brand_banner_url?: string | null;
  cover_image_url?: string | null;
  speaker_role?: string | null;
  speaker_image_url?: string | null;
  duration_minutes?: number | null;
  agenda?: string[] | null;
  learning_points?: string[] | null;
  about_content?: string | null;
  event_status?: string | null;
  price_amount?: number | null;
  currency?: string | null;
  is_paid?: boolean;
  registration_open?: boolean;
  recording_url?: string | null;
  scheduled_at?: string | null;
  stream_or_join_url?: string | null;
  is_published?: boolean;
}

interface RegistrationResult {
  registration_id: string;
  webinar_title: string;
  scheduled_at?: string | null;
  stream_or_join_url?: string | null;
}

interface WebinarHubProps {
  className?: string;
  compact?: boolean;
}

const formatSchedule = (value?: string | null) => {
  if (!value) return { date: "Date to be confirmed", time: "Time to be confirmed" };
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return { date: "Date to be confirmed", time: "Time to be confirmed" };
  return {
    date: date.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric", year: "numeric" }),
    time: date.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit", timeZoneName: "short" })
  };
};

export const WebinarHub: React.FC<WebinarHubProps> = ({ className = "", compact = false }) => {
  const [webinars, setWebinars] = useState<WebinarItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [selectedWebinar, setSelectedWebinar] = useState<WebinarItem | null>(null);
  const [isRegistering, setIsRegistering] = useState(false);
  const [registration, setRegistration] = useState<RegistrationResult | null>(null);
  const [regError, setRegError] = useState("");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [telegramHandle, setTelegramHandle] = useState("");
  const [tradingSegment, setTradingSegment] = useState<"forex" | "crypto" | "indices" | "algo" | "ib">("forex");

  useEffect(() => {
    let active = true;
    const fetchWebinars = async () => {
      setLoading(true);
      setLoadError("");
      try {
        const response = await fetch("/api/webinars");
        const json = await response.json();
        if (!response.ok || !json.success || !Array.isArray(json.data)) {
          throw new Error(json.error || "The webinar schedule could not be loaded.");
        }
        if (active) setWebinars(json.data.filter((item: WebinarItem) => item && item.is_published !== false));
      } catch (error) {
        if (active) setLoadError(error instanceof Error ? error.message : "The webinar schedule could not be loaded.");
      } finally {
        if (active) setLoading(false);
      }
    };
    void fetchWebinars();
    return () => { active = false; };
  }, []);

  const closeRegistrationModal = () => {
    setSelectedWebinar(null);
    setRegistration(null);
    setRegError("");
  };

  const handleRegisterSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selectedWebinar || !email.trim()) return;

    setIsRegistering(true);
    setRegError("");
    const attribution = getAttribution();

    try {
      const response = await fetch(`/api/webinars/${encodeURIComponent(selectedWebinar.id)}/register`, {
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
      const json = await response.json();
      if (!response.ok || !json.success || !json.data?.registration_id) {
        throw new Error(json.error || "Your registration could not be saved.");
      }
      setRegistration(json.data as RegistrationResult);
    } catch (error) {
      setRegError(error instanceof Error ? error.message : "Your registration could not be saved. Please try again.");
    } finally {
      setIsRegistering(false);
    }
  };

  return (
    <section className={`space-y-6 ${className}`}>
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="inline-flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#D6B46A]">
            <Video className="h-3.5 w-3.5" /> IFXTrades events
          </div>
          <h2 className="mt-3 text-2xl font-semibold tracking-tight text-white sm:text-3xl">Webinars and live sessions</h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">Only events published in the IFXTrades event schedule appear here. Speaker, sponsor and joining details are shown when the organiser has supplied them.</p>
        </div>
      </div>

      {loading ? (
        <div className="grid gap-4 md:grid-cols-2">
          {[1, 2].map((item) => <div key={item} className="h-52 animate-pulse rounded-xl border border-white/10 bg-[#10151D]" />)}
        </div>
      ) : loadError ? (
        <div role="alert" className="rounded-xl border border-rose-400/20 bg-rose-400/[0.05] p-5 text-sm text-rose-200">{loadError}</div>
      ) : webinars.length === 0 ? (
        <div className="rounded-xl border border-white/10 bg-[#10151D] px-5 py-10 text-center sm:px-8">
          <CalendarDays className="mx-auto h-8 w-8 text-slate-500" />
          <h3 className="mt-4 text-lg font-semibold text-white">No sessions currently published</h3>
          <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-slate-400">There are no confirmed webinar dates to display right now. Check back when the event team publishes the next session.</p>
        </div>
      ) : (
        <div className={`grid gap-4 ${compact ? "md:grid-cols-2" : "md:grid-cols-2 xl:grid-cols-2"}`}>
          {webinars.map((webinar) => {
            const schedule = formatSchedule(webinar.scheduled_at);
            return (
              <article key={webinar.id} className="flex min-w-0 flex-col border border-white/10 bg-[#10151D] transition-colors hover:border-[#D6B46A]/30">
                {webinar.cover_image_url && <img src={webinar.cover_image_url} alt={webinar.title} loading="lazy" className="aspect-[16/9] w-full object-cover bg-[#151a20]" />}
                {webinar.co_brand_banner_url && <img src={webinar.co_brand_banner_url} alt={webinar.co_brand_name ? `${webinar.co_brand_name} partner banner` : "Event partner banner"} loading="lazy" className="max-h-20 w-full bg-white object-contain px-4 py-2" />}
                <div className="flex flex-1 flex-col p-5 sm:p-6">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-md border border-white/10 bg-white/[0.03] px-2.5 py-1 text-[10px] font-medium text-slate-300">{webinar.event_status === "live" ? "Live session" : webinar.event_status === "past" ? "Recording" : "Upcoming"}</span>
                  {(webinar.sponsor_broker_name || webinar.co_brand_name) && <span className="inline-flex items-center gap-2 rounded-md border border-[#D6B46A]/20 bg-[#D6B46A]/[0.06] px-2.5 py-1 text-[10px] font-medium text-[#D6B46A]">{webinar.co_brand_logo_url && <img src={webinar.co_brand_logo_url} alt="" loading="lazy" className="h-4 max-w-16 object-contain" />}{webinar.sponsor_broker_name || webinar.co_brand_name}</span>}
                </div>
                <h3 className="mt-4 text-lg font-semibold leading-snug text-white">{webinar.title}</h3>
                {webinar.summary && <p className="mt-2 line-clamp-3 text-sm leading-6 text-slate-400">{webinar.summary}</p>}

                <div className="mt-5 grid gap-3 border-t border-white/10 pt-4 text-xs text-slate-400 sm:grid-cols-2">
                  <div className="flex items-center gap-2"><CalendarDays className="h-3.5 w-3.5 text-[#D6B46A]" />{schedule.date}</div>
                  <div className="flex items-center gap-2"><Clock className="h-3.5 w-3.5 text-[#D6B46A]" />{schedule.time}</div>
                  {webinar.duration_minutes && <div className="flex items-center gap-2"><Video className="h-3.5 w-3.5 text-[#D6B46A]" />{webinar.duration_minutes} minutes</div>}
                  {webinar.speaker_name && <div className="flex items-center gap-2 sm:col-span-2">{webinar.speaker_image_url ? <img src={webinar.speaker_image_url} alt="" className="h-8 w-8 rounded-full object-cover" /> : <UserRound className="h-3.5 w-3.5 text-slate-500" />}<span>{webinar.speaker_name}{webinar.speaker_role ? <span className="block text-[11px] text-slate-500">{webinar.speaker_role}</span> : null}</span></div>}
                </div>

                {(webinar.learning_points?.length || webinar.agenda?.length) ? <div className="mt-4 space-y-2 border-t border-white/10 pt-4">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">{webinar.learning_points?.length ? "What you will learn" : "Session agenda"}</div>
                  <ul className="space-y-1.5 text-xs leading-5 text-slate-400">
                    {(webinar.learning_points?.length ? webinar.learning_points : webinar.agenda || []).slice(0, 3).map((point, index) => <li key={index} className="flex gap-2"><span className="text-[#D6B46A]">•</span><span>{point}</span></li>)}
                  </ul>
                </div> : null}
                <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-5 mt-5">
                  <span className="text-[11px] text-slate-500">{webinar.event_status === "past" ? "Past session" : webinar.registration_open === false ? "Registration closed" : webinar.is_paid ? `Paid · ${webinar.currency || "USD"} ${Number(webinar.price_amount || 0).toFixed(2)}` : "Free session"}</span>
                  {webinar.event_status === "past" && webinar.recording_url ? <a href={webinar.recording_url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-10 items-center gap-2 text-xs font-semibold text-[#D6B46A]">Watch recording <ArrowUpRight className="h-3.5 w-3.5" /></a> : webinar.is_paid ? <Link to={`/consultation?source=webinar&event=${encodeURIComponent(webinar.slug || webinar.id)}`} className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-[#D6B46A] px-4 py-2.5 text-xs font-semibold text-[#10151D] transition hover:bg-[#E6CA8B]">Enquire about access <ArrowUpRight className="h-3.5 w-3.5" /></Link> : webinar.registration_open !== false && webinar.event_status !== "past" ? <button type="button" onClick={() => { setSelectedWebinar(webinar); setRegistration(null); setRegError(""); }} className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-[#D6B46A] px-4 py-2.5 text-xs font-semibold text-[#10151D] transition hover:bg-[#E6CA8B]">Register <ArrowUpRight className="h-3.5 w-3.5" /></button> : null}
                </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {selectedWebinar && (
        <div role="dialog" aria-modal="true" aria-labelledby="webinar-modal-title" className="fixed inset-0 z-[70] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <div className="relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-white/10 bg-[#10151D] p-6 shadow-2xl sm:p-8">
            <button type="button" onClick={closeRegistrationModal} aria-label="Close registration" className="absolute right-5 top-5 rounded-lg p-1.5 text-slate-400 transition hover:bg-white/5 hover:text-white">
              <X className="h-5 w-5" />
            </button>

            {registration ? (
              <div className="py-4">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-400/10 text-emerald-300"><CheckCircle2 className="h-6 w-6" /></div>
                <h3 className="mt-5 text-xl font-semibold text-white">Registration details saved</h3>
                <p className="mt-3 text-sm leading-6 text-slate-400">Your registration for <strong className="text-white">{registration.webinar_title}</strong> has been saved for {email}. No calendar invitation or email has been sent automatically.</p>
                {registration.stream_or_join_url && (
                  <a href={registration.stream_or_join_url} target="_blank" rel="noopener noreferrer" className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-[#D6B46A] hover:text-white">
                    Open event link <ArrowUpRight className="h-4 w-4" />
                  </a>
                )}
                <p className="mt-5 text-[11px] text-slate-500">Reference: {registration.registration_id}</p>
                <button type="button" onClick={closeRegistrationModal} className="mt-6 w-full rounded-lg bg-[#D6B46A] px-5 py-3 text-sm font-semibold text-[#10151D] transition hover:bg-[#E6CA8B]">Done</button>
              </div>
            ) : (
              <>
                <div className="pr-8">
                  <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#D6B46A]">Event registration</div>
                  <h3 id="webinar-modal-title" className="mt-3 text-xl font-semibold leading-snug text-white">{selectedWebinar.title}</h3>
                  <p className="mt-2 text-xs leading-5 text-slate-400">Enter your details to save a registration. The event organiser will share any additional joining instructions separately.</p>
                </div>

                {regError && <div role="alert" className="mt-5 rounded-lg border border-rose-400/20 bg-rose-400/[0.05] p-3 text-xs text-rose-200">{regError}</div>}

                <form onSubmit={handleRegisterSubmit} className="mt-6 space-y-4">
                  <div>
                    <label htmlFor="webinar-full-name" className="mb-1.5 block text-xs font-medium text-slate-300">Full name</label>
                    <input id="webinar-full-name" type="text" value={fullName} onChange={(event) => setFullName(event.target.value)} autoComplete="name" className="w-full rounded-lg border border-white/10 bg-[#0B1017] px-3.5 py-3 text-sm text-white outline-none transition focus:border-[#D6B46A]/50" placeholder="Your name" />
                  </div>
                  <div>
                    <label htmlFor="webinar-email" className="mb-1.5 block text-xs font-medium text-slate-300">Email address</label>
                    <input id="webinar-email" type="email" required value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" className="w-full rounded-lg border border-white/10 bg-[#0B1017] px-3.5 py-3 text-sm text-white outline-none transition focus:border-[#D6B46A]/50" placeholder="name@example.com" />
                  </div>
                  <div>
                    <label htmlFor="webinar-telegram" className="mb-1.5 block text-xs font-medium text-slate-300">Telegram handle (optional)</label>
                    <input id="webinar-telegram" type="text" value={telegramHandle} onChange={(event) => setTelegramHandle(event.target.value)} className="w-full rounded-lg border border-white/10 bg-[#0B1017] px-3.5 py-3 text-sm text-white outline-none transition focus:border-[#D6B46A]/50" placeholder="@username" />
                  </div>
                  <div>
                    <label htmlFor="webinar-segment" className="mb-1.5 block text-xs font-medium text-slate-300">Area of interest</label>
                    <select id="webinar-segment" value={tradingSegment} onChange={(event) => setTradingSegment(event.target.value as typeof tradingSegment)} className="w-full rounded-lg border border-white/10 bg-[#0B1017] px-3.5 py-3 text-sm text-white outline-none focus:border-[#D6B46A]/50">
                      <option value="forex">Forex</option>
                      <option value="crypto">Crypto</option>
                      <option value="indices">Indices</option>
                      <option value="algo">Algorithmic trading</option>
                      <option value="ib">Introducing broker partnerships</option>
                    </select>
                  </div>
                  <button type="submit" disabled={isRegistering || !email.trim()} className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#D6B46A] px-5 py-3 text-sm font-semibold text-[#10151D] transition hover:bg-[#E6CA8B] disabled:cursor-wait disabled:opacity-50">
                    {isRegistering ? "Saving registration…" : "Save registration"}
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      )}
    </section>
  );
};

export default WebinarHub;
