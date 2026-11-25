import React, { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, ArrowUpRight, CalendarDays, CheckCircle2, Clock, UserRound, Video, BookOpen, Users } from "lucide-react";
import { PageMeta } from "../components/site/PageMeta";
import { useWebinar } from "../hooks/useWebinars";
import { Webinar } from "../types";
import { AdBanner } from "../components/ui/AdBanner";

const formatDate = (value?: string) => {
  if (!value) return "Date to be confirmed";
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric", year: "numeric" }) : "Date to be confirmed";
};
const formatTime = (value?: string) => {
  if (!value) return "Time to be confirmed";
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit", timeZoneName: "short" }) : "Time to be confirmed";
};

export const WebinarDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { data: webinar, isLoading, error } = useWebinar(id);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [telegramHandle, setTelegramHandle] = useState("");
  const [segment, setSegment] = useState<"forex" | "crypto" | "indices" | "algo" | "ib">("forex");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [registration, setRegistration] = useState<{ registration_id: string; stream_or_join_url?: string | null } | null>(null);
  const [submitError, setSubmitError] = useState("");

  const handleRegister = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!id || !email.trim() || !webinar || webinar.is_paid || webinar.registration_open === false || webinar.status === "past") return;
    setIsSubmitting(true);
    setSubmitError("");
    try {
      const response = await fetch(`/api/webinars/${encodeURIComponent(id)}/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ full_name: fullName.trim() || undefined, email: email.trim().toLowerCase(), telegram_handle: telegramHandle.trim() || undefined, trading_segment: segment })
      });
      const result = await response.json();
      if (!response.ok || !result.success || !result.data?.registration_id) throw new Error(result.error || "Your registration could not be saved.");
      setRegistration(result.data);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Your registration could not be saved. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) return <main className="flex min-h-[60vh] items-center justify-center bg-[#080B10] px-5 pt-8 text-sm text-slate-400" role="status">Loading published event…</main>;
  if (error || !webinar) return <main className="flex min-h-[60vh] flex-col items-center justify-center bg-[#080B10] px-5 pt-8 text-center"><h1 className="text-2xl font-semibold text-white">Event not found</h1><p className="mt-2 max-w-md text-sm leading-6 text-slate-400">This event may have been unpublished or the link may be incorrect.</p><Link to="/webinars" className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-[#D6B46A] hover:text-white"><ArrowLeft className="h-4 w-4" /> Back to event schedule</Link></main>;

  const event = webinar as Webinar;
  const sponsorName = event.metadata?.partner_name || event.metadata?.co_brand_name;
  const learningPoints = event.metadata?.learning_points || [];
  const agenda = event.metadata?.agenda || [];
  const registrationClosed = event.registration_open === false || event.status === "past";
  const paidEvent = event.is_paid === true;

  return (
    <>
      <PageMeta title={`${event.title} | IFXTrades Events`} description={event.description || "Published IFXTrades event details and registration."} path={`/webinars/${event.id}`} />
      <main className="min-h-screen bg-[#080B10] px-5 pb-16 pt-8 text-white sm:px-8 sm:pb-20 sm:pt-12">
        <div className="mx-auto max-w-[1180px]">
          <Link to="/webinars" className="inline-flex items-center gap-2 text-sm font-medium text-slate-300 transition hover:text-[#D6B46A]"><ArrowLeft className="h-4 w-4" /> Event schedule</Link>
          <div className="mt-6"><AdBanner placement="webinar" /></div>

          <section className="mt-7 overflow-hidden rounded-2xl border border-white/10 bg-[#10151D]">
            {event.webinar_image_url && <img src={event.webinar_image_url} alt={event.title} className="aspect-[21/8] w-full bg-[#0B1017] object-cover" />}
            {event.metadata?.co_brand_banner_url && <img src={event.metadata.co_brand_banner_url} alt={sponsorName ? `${sponsorName} event partner` : "Event partner"} className="max-h-24 w-full bg-white object-contain px-5 py-3" />}
            <div className="p-6 sm:p-9">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-md border border-white/10 bg-white/[0.03] px-2.5 py-1 text-[10px] font-medium text-slate-300">{event.status === "past" ? "Recorded event" : event.status === "live" ? "Live event" : "Published event"}</span>
                {sponsorName && <span className="rounded-md border border-[#D6B46A]/20 bg-[#D6B46A]/[0.06] px-2.5 py-1 text-[10px] text-[#D6B46A]">In partnership with {sponsorName}</span>}
                {paidEvent && <span className="rounded-md border border-[#D6B46A]/20 px-2.5 py-1 text-[10px] text-[#D6B46A]">{event.currency || "USD"} {event.price.toFixed(2)}</span>}
              </div>
              <h1 className="mt-5 max-w-4xl text-3xl font-semibold leading-tight tracking-tight sm:text-5xl">{event.title}</h1>
              {event.description && <p className="mt-5 max-w-3xl text-sm leading-7 text-slate-300 sm:text-base">{event.description}</p>}
              <div className="mt-7 grid gap-4 border-t border-white/10 pt-6 sm:grid-cols-2 xl:grid-cols-4">
                <div className="flex items-start gap-3 text-sm text-slate-300"><CalendarDays className="mt-0.5 h-4 w-4 shrink-0 text-[#D6B46A]" /><div><div className="font-medium text-white">{formatDate(event.date_time)}</div><div className="mt-1 text-xs text-slate-500">Event date</div></div></div>
                <div className="flex items-start gap-3 text-sm text-slate-300"><Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#D6B46A]" /><div><div className="font-medium text-white">{formatTime(event.date_time)}</div><div className="mt-1 text-xs text-slate-500">Published timezone</div></div></div>
                {event.duration_minutes ? <div className="flex items-start gap-3 text-sm text-slate-300"><Video className="mt-0.5 h-4 w-4 shrink-0 text-[#D6B46A]" /><div><div className="font-medium text-white">{event.duration_minutes} minutes</div><div className="mt-1 text-xs text-slate-500">Session duration</div></div></div> : null}
                {event.speaker_name && <div className="flex items-start gap-3 text-sm text-slate-300">{event.speaker_profile_url ? <img src={event.speaker_profile_url} alt="" className="h-9 w-9 rounded-full object-cover" /> : <UserRound className="mt-0.5 h-4 w-4 shrink-0 text-[#D6B46A]" />}<div><div className="font-medium text-white">{event.speaker_name}</div><div className="mt-1 text-xs text-slate-500">{event.speaker_role || "Speaker"}</div></div></div>}
              </div>
            </div>
          </section>

          <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
            <div className="space-y-6">
              {event.about_content && <section className="rounded-xl border border-white/10 bg-[#10151D] p-6 sm:p-7"><div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#D6B46A]">About this session</div><h2 className="mt-3 text-xl font-semibold text-white">What the session covers</h2><p className="mt-3 whitespace-pre-line text-sm leading-7 text-slate-400">{event.about_content}</p></section>}
              {learningPoints.length > 0 && <section className="rounded-xl border border-white/10 bg-[#10151D] p-6 sm:p-7"><div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#D6B46A]"><BookOpen className="h-4 w-4" /> Learning outcomes</div><ul className="mt-5 grid gap-3 sm:grid-cols-2">{learningPoints.map((point, index) => <li key={index} className="flex gap-3 text-sm leading-6 text-slate-300"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#D6B46A]" />{point}</li>)}</ul></section>}
              {agenda.length > 0 && <section className="rounded-xl border border-white/10 bg-[#10151D] p-6 sm:p-7"><div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#D6B46A]">Session agenda</div><ol className="mt-5 space-y-3">{agenda.map((item, index) => <li key={index} className="flex gap-3 text-sm leading-6 text-slate-300"><span className="font-mono text-xs text-[#D6B46A]">{String(index + 1).padStart(2, "0")}</span>{item}</li>)}</ol></section>}
              <section className="rounded-xl border border-white/10 bg-[#10151D] p-6 sm:p-7">
                <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#D6B46A]"><Video className="h-4 w-4" /> Event access</div>
                <h2 className="mt-3 text-xl font-semibold text-white">Joining information</h2>
                <p className="mt-3 text-sm leading-6 text-slate-400">Joining instructions are displayed only when the organiser has supplied an event link.</p>
                {event.streaming_url && <a href={event.streaming_url} target="_blank" rel="noopener noreferrer" className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-[#D6B46A] hover:text-white">Open event link <ArrowUpRight className="h-4 w-4" /></a>}
                {event.status === "past" && event.recording_url && <a href={event.recording_url} target="_blank" rel="noopener noreferrer" className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-[#D6B46A] hover:text-white">Watch recording <ArrowUpRight className="h-4 w-4" /></a>}
              </section>
            </div>

            <aside className="h-fit rounded-xl border border-white/10 bg-[#10151D] p-6">
              {registration ? <>
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-400/10 text-emerald-300"><CheckCircle2 className="h-5 w-5" /></div>
                <h2 className="mt-4 text-lg font-semibold text-white">Registration details saved</h2>
                <p className="mt-2 text-sm leading-6 text-slate-400">Your registration has been recorded. No calendar invite or confirmation email is sent automatically.</p>
                {registration.stream_or_join_url && <a href={registration.stream_or_join_url} target="_blank" rel="noopener noreferrer" className="mt-4 inline-flex items-center gap-2 text-xs font-semibold text-[#D6B46A]">Open event link <ArrowUpRight className="h-3.5 w-3.5" /></a>}
                <p className="mt-4 break-all text-[10px] text-slate-500">Reference: {registration.registration_id}</p>
              </> : registrationClosed ? <>
                <h2 className="text-lg font-semibold text-white">Registration closed</h2>
                <p className="mt-2 text-sm leading-6 text-slate-400">{event.status === "past" ? "This session has ended. Check the recording link if one is available." : "The organiser has closed registration for this event."}</p>
              </> : paidEvent ? <>
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#D6B46A]/10 text-[#D6B46A]"><Users className="h-5 w-5" /></div>
                <h2 className="mt-4 text-lg font-semibold text-white">Paid event access</h2>
                <p className="mt-2 text-sm leading-6 text-slate-400">This session is listed as a paid event. Contact the IFXTrades team for current payment instructions and availability; registration is not marked complete here.</p>
                <Link to={`/consultation?source=webinar&event=${encodeURIComponent(event.id)}`} className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#D6B46A] px-4 py-3 text-sm font-semibold text-[#10151D]">Enquire about access <ArrowRight className="h-4 w-4" /></Link>
              </> : <>
                <h2 className="text-lg font-semibold text-white">Register for this event</h2>
                <p className="mt-2 text-xs leading-5 text-slate-400">Submit your details to save a registration. Further event instructions are provided by the organiser.</p>
                {submitError && <p role="alert" className="mt-4 rounded-lg border border-rose-400/20 bg-rose-400/[0.05] p-3 text-xs text-rose-200">{submitError}</p>}
                <form onSubmit={handleRegister} className="mt-5 space-y-3">
                  <div><label htmlFor="event-name" className="mb-1.5 block text-xs text-slate-300">Full name</label><input id="event-name" value={fullName} onChange={e => setFullName(e.target.value)} autoComplete="name" className="w-full rounded-lg border border-white/10 bg-[#0B1017] px-3 py-2.5 text-sm text-white outline-none focus:border-[#D6B46A]/50" placeholder="Your name" /></div>
                  <div><label htmlFor="event-email" className="mb-1.5 block text-xs text-slate-300">Email address</label><input id="event-email" type="email" required value={email} onChange={e => setEmail(e.target.value)} autoComplete="email" className="w-full rounded-lg border border-white/10 bg-[#0B1017] px-3 py-2.5 text-sm text-white outline-none focus:border-[#D6B46A]/50" placeholder="name@example.com" /></div>
                  <div><label htmlFor="event-telegram" className="mb-1.5 block text-xs text-slate-300">Telegram handle (optional)</label><input id="event-telegram" value={telegramHandle} onChange={e => setTelegramHandle(e.target.value)} className="w-full rounded-lg border border-white/10 bg-[#0B1017] px-3 py-2.5 text-sm text-white outline-none focus:border-[#D6B46A]/50" placeholder="@username" /></div>
                  <div><label htmlFor="event-interest" className="mb-1.5 block text-xs text-slate-300">Area of interest</label><select id="event-interest" value={segment} onChange={e => setSegment(e.target.value as typeof segment)} className="w-full rounded-lg border border-white/10 bg-[#0B1017] px-3 py-2.5 text-sm text-white outline-none focus:border-[#D6B46A]/50"><option value="forex">Forex</option><option value="crypto">Crypto</option><option value="indices">Indices</option><option value="algo">Algorithmic trading</option><option value="ib">IB partnerships</option></select></div>
                  <button type="submit" disabled={isSubmitting || !email.trim()} className="mt-2 inline-flex min-h-11 w-full items-center justify-center rounded-lg bg-[#D6B46A] px-4 py-3 text-sm font-semibold text-[#10151D] transition hover:bg-[#E6CA8B] disabled:opacity-50">{isSubmitting ? "Saving registration…" : "Save registration"}</button>
                </form>
              </>}
            </aside>
          </div>
          <p className="mt-8 text-xs leading-6 text-slate-500">Event details are provided by the organiser and may change. IFXTrades does not provide investment advice or guarantee trading outcomes through these sessions.</p>
        </div>
      </main>
    </>
  );
};

export default WebinarDetail;
