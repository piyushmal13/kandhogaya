import { Link } from "react-router-dom";
import { CalendarDays, Clock, PlayCircle, Users, Video } from "lucide-react";
import { Webinar } from "@/types";
import { useFeatureFlag } from "@/hooks/useFeatureFlag";

const formatDate = (value: string) => {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "Date to be confirmed";
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
};

export function WebinarCard({ webinar }: Readonly<{ webinar: Webinar }>) {
  const { isEnabled: isRegistrationOpen } = useFeatureFlag("webinar_registration_open", true);
  const isLive = webinar.status === "live";
  const isRecorded = webinar.status === "past";
  const partnerName = webinar.metadata?.partner_name || webinar.metadata?.co_brand_name;
  const hasCapacity = webinar.max_attendees > 0;
  const capacityReached = hasCapacity && webinar.registration_count >= webinar.max_attendees;

  return (
    <article className="flex h-full flex-col overflow-hidden rounded-xl border border-white/10 bg-[#10151D] transition-colors hover:border-[#D6B46A]/30">
      {webinar.webinar_image_url ? (
        <img src={webinar.webinar_image_url} alt="" loading="lazy" className="aspect-[16/9] w-full object-cover" />
      ) : (
        <div className="flex aspect-[16/9] items-center justify-center bg-[#151C26] text-[#D6B46A]"><Video className="h-8 w-8" /></div>
      )}

      <div className="flex flex-1 flex-col p-5 sm:p-6">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-md border border-white/10 bg-white/[0.03] px-2.5 py-1 text-[10px] font-medium text-slate-300">
            {isLive ? "Live" : isRecorded ? "Recorded" : "Upcoming"}
          </span>
          {partnerName && <span className="rounded-md border border-[#D6B46A]/20 bg-[#D6B46A]/[0.06] px-2.5 py-1 text-[10px] text-[#D6B46A]">{partnerName}</span>}
          {webinar.is_paid && <span className="rounded-md border border-white/10 px-2.5 py-1 text-[10px] text-slate-400">Paid · {webinar.price}</span>}
        </div>

        <h3 className="mt-4 text-lg font-semibold leading-snug text-white">{webinar.title}</h3>
        {webinar.description && <p className="mt-2 line-clamp-3 text-sm leading-6 text-slate-400">{webinar.description}</p>}

        <div className="mt-5 flex flex-wrap gap-x-4 gap-y-2 border-t border-white/10 pt-4 text-xs text-slate-400">
          <span className="inline-flex items-center gap-1.5"><CalendarDays className="h-3.5 w-3.5 text-[#D6B46A]" />{formatDate(webinar.date_time)}</span>
          {webinar.date_time && <span className="inline-flex items-center gap-1.5"><Clock className="h-3.5 w-3.5 text-[#D6B46A]" />{new Date(webinar.date_time).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit", timeZoneName: "short" })}</span>}
          {hasCapacity && <span className="inline-flex items-center gap-1.5"><Users className="h-3.5 w-3.5" />{webinar.registration_count}/{webinar.max_attendees} registered</span>}
        </div>

        {webinar.speaker_name && (
          <div className="mt-4 border-t border-white/10 pt-4 text-xs text-slate-400">
            Speaker: <span className="font-medium text-slate-200">{webinar.speaker_name}</span>
            {webinar.speaker_role && <span className="text-slate-500"> · {webinar.speaker_role}</span>}
          </div>
        )}

        <div className="mt-auto pt-6">
          {isRecorded && webinar.recording_url ? (
            <a href={webinar.recording_url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-lg border border-white/15 px-4 py-2.5 text-xs font-semibold text-white transition hover:border-[#D6B46A]/40">
              <PlayCircle className="h-4 w-4 text-[#D6B46A]" /> Watch recording
            </a>
          ) : (
            <Link to={`/webinars/${webinar.id}`} aria-disabled={!isRegistrationOpen || capacityReached} className={`inline-flex min-h-10 w-full items-center justify-center rounded-lg px-4 py-2.5 text-xs font-semibold transition ${!isRegistrationOpen || capacityReached ? "pointer-events-none border border-white/10 text-slate-500" : "bg-[#D6B46A] text-[#10151D] hover:bg-[#E6CA8B]"}`}>
              {capacityReached ? "Capacity reached" : !isRegistrationOpen ? "Registration unavailable" : isLive ? "View live session" : "View event details"}
            </Link>
          )}
        </div>
      </div>
    </article>
  );
}
