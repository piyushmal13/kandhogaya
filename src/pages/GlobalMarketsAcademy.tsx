import { SurveyChart, Practicum, FinalAssessment } from "./AcademyPracticum";
import type { CompletionAward } from "../data/academyExam";
import React, { useEffect, useRef, useState } from "react";
import { ArrowRight, BookOpen, Check, ChevronLeft, ChevronRight, ExternalLink } from "lucide-react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { PageMeta } from "../components/site/PageMeta";
import { courseSchema } from "../utils/structuredData";
import { useAuth } from "../contexts/AuthContext";
import { academySources, marketsLessonIds, marketsLessons, marketsTracks, type MarketsLesson } from "../data/globalMarketsCurriculum";

const primary = "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#D4AF37] px-4 py-2 text-sm font-semibold text-[#090C13] hover:bg-[#E6C25A] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4";
const secondary = "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-slate-500/45 px-4 py-2 text-sm font-medium hover:border-[#D4AF37] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4";
const panel = "rounded-2xl border border-white/10 bg-[#0B101B] [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white";
const prose = "text-sm leading-7 text-slate-300 sm:text-base [[data-theme=pearl]_&]:text-slate-700";
const accent = "text-[#E6C25A] [[data-theme=pearl]_&]:text-[#795408]";

interface Progress {
  completed: string[];
  lastLesson: string | null;
}

function validCompletions(value: unknown): string[] {
  return Array.isArray(value)
    ? [...new Set(value.filter((item): item is string => typeof item === "string" && marketsLessonIds.has(item)))]
    : [];
}

function readProgress(key: string): Progress {
  try {
    const data = JSON.parse(localStorage.getItem(key) || "{}");
    return {
      completed: validCompletions(data.completed),
      lastLesson: marketsLessonIds.has(data.lastLesson) ? data.lastLesson : null,
    };
  } catch {
    return { completed: [], lastLesson: null };
  }
}

function writeProgress(key: string, data: Progress): boolean {
  try {
    const encoded = JSON.stringify(data);
    localStorage.setItem(key, encoded);
    return localStorage.getItem(key) === encoded;
  } catch {
    return false;
  }
}

export const GlobalMarketsAcademy: React.FC = () => {
  const { user, session } = useAuth();
  const userId = user?.id && user.id === session?.user?.id ? user.id : null;
  return (
    <StudyWorkspace
      key={userId ?? "guest"}
      storageKey={`ifx-global-markets-progress-v1:${userId ?? "guest"}`}
      token={userId ? session?.access_token : undefined}
    />
  );
};

function StudyWorkspace({ storageKey, token }: { storageKey: string; token?: string }) {
  const { pathname } = useLocation();
  const [params, setParams] = useSearchParams();
  const [progress, setProgress] = useState(() => readProgress(storageKey));
  const [award, setAward] = useState<CompletionAward>();
  const [synced, setSynced] = useState(false);
  const progressRef = useRef(progress);
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);
  const requestRef = useRef<AbortController | null>(null);
  const saveInFlight = useRef(false);
  const readerHeading = useRef<HTMLHeadingElement>(null);
  const pendingFocus = useRef(false);
  const requested = params.get("study");
  const lesson = marketsLessons.find(item => item.id === requested);
  const activeTrack = marketsTracks.find(track => track.lessons.some(item => item.id === lesson?.id));
  const previous = lesson && marketsLessons[marketsLessons.indexOf(lesson) - 1];
  const next = lesson && marketsLessons[marketsLessons.indexOf(lesson) + 1];
  const cohortPath = { pathname, search: "?program=cohort" };

  useEffect(() => {
    if (!token) return;
    const request = new AbortController();
    void fetch("/api/academy/global-progress", {
      signal: request.signal,
      cache: "no-store",
      headers: { Authorization: `Bearer ${token}` },
    }).then(async response => {
      if (!response.ok) return;
      const result = await response.json();
      if (request.signal.aborted || result.success !== true) return;
      if (result.data.certificate) setAward(result.data.certificate);
      if (validCompletions(result.data.completed_lessons).length === marketsLessons.length) setSynced(true);
      const current = progressRef.current;
      const completed = [...new Set([...current.completed, ...validCompletions(result.data.completed_lessons)])];
      const updated = { ...current, completed };
      progressRef.current = updated;
      setProgress(updated);
      writeProgress(storageKey, updated);
    }).catch(() => {});
    return () => request.abort();
  }, [storageKey, token]);

  useEffect(() => {
    setSaving(false);
    return () => {
      requestRef.current?.abort();
      requestRef.current = null;
      saveInFlight.current = false;
    };
  }, [token]);

  useEffect(() => {
    if (!lesson) return;
    const updated = { ...progressRef.current, lastLesson: lesson.id };
    progressRef.current = updated;
    setProgress(updated);
    writeProgress(storageKey, updated);
    setNotice("");
    if (pendingFocus.current) readerHeading.current?.focus();
    pendingFocus.current = false;
  }, [lesson, storageKey]);

  const sync = async (completed: string[], stored: boolean) => {
    if (!token || saveInFlight.current) return;
    saveInFlight.current = true;
    setSaving(true);
    const request = new AbortController();
    requestRef.current = request;
    const timer = window.setTimeout(() => request.abort(), 12_000);
    try {
      const response = await fetch("/api/academy/global-progress", {
        method: "POST",
        signal: request.signal,
        cache: "no-store",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ completed_lessons: completed }),
      });
      if (!response.ok) throw new Error("Sync rejected");
      const result = await response.json();
      const serverIds = validCompletions(result.data?.completed_lessons);
      if (!result.success || !completed.every(id => serverIds.includes(id))) throw new Error("Missing receipt");
      if (requestRef.current !== request) return;
      const updated = { ...progressRef.current, completed: [...new Set([...progressRef.current.completed, ...serverIds])] };
      progressRef.current = updated;
      setProgress(updated);
      writeProgress(storageKey, updated);
      if (serverIds.length === marketsLessons.length) setSynced(true);
      setNotice("Progress synced to your account.");
    } catch {
      if (requestRef.current === request) {
        setNotice(stored ? "Saved on this device. Account sync is unavailable. You can retry." : "Progress could not be saved. Please retry.");
      }
    } finally {
      window.clearTimeout(timer);
      if (requestRef.current === request) {
        requestRef.current = null;
        saveInFlight.current = false;
        setSaving(false);
      }
    }
  };

  const complete = (id: string) => {
    if (saveInFlight.current) return;
    const updated = { ...progressRef.current, completed: [...new Set([...progressRef.current.completed, id])] };
    const stored = writeProgress(storageKey, updated);
    progressRef.current = updated;
    setProgress(updated);
    setNotice(stored ? "Saved on this device." : "Progress is available for this visit. Browser storage is unavailable.");
    if (token) void sync(updated.completed, stored);
  };

  const open = (id: string) => {
    if (id === lesson?.id) {
      readerHeading.current?.focus();
      return;
    }
    pendingFocus.current = true;
    setParams({ study: id }, { preventScrollReset: true });
  };

  const continueId = progress.lastLesson || marketsLessons[0].id;
  const progressTotal = progress.completed.length;
  const index = lesson ? marketsLessons.indexOf(lesson) + 1 : 0;
  return (
    <>
      <PageMeta
        title={lesson ? `${lesson.title} | IFXTrades Academy` : "Free Global Markets Academy | IFXTrades"}
        description={lesson?.objective ?? "Free lessons in FX, equities, ETFs, rates, futures, crypto, prop evaluation, and systematic research. Work through examples, quizzes and a cross-market capstone."}
        path={pathname}
        structuredData={!lesson ? {
          ...courseSchema({ id: "", title: "IFXTrades Global Markets Academy", description: "A free, self-paced course in market mechanics, execution, risk and systematic research." }),
          isAccessibleForFree: true,
        } : undefined}
      />
      <main className="mx-auto w-full max-w-[1320px] space-y-8 px-4 py-6 text-slate-100 sm:px-8 sm:py-10 [[data-theme=pearl]_&]:text-slate-950">
        <nav aria-label="Academy" className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2 border-b border-slate-500/25 pb-3 text-sm">
          {lesson
            ? <Link to={pathname} className={secondary}><ChevronLeft size={16} aria-hidden="true" /> Course library</Link>
            : <span className="font-semibold">IFXTrades Academy</span>}
          <Link to={cohortPath} className={secondary}>Existing courses &amp; cohort <ArrowRight size={16} aria-hidden="true" /></Link>
        </nav>

        {!lesson && (
          <>
            <header className={`${panel} grid min-w-0 overflow-hidden md:grid-cols-[1.04fr_1fr]`}>
              <div className="flex min-w-0 flex-col justify-center gap-5 p-5 sm:p-9">
                <h1 className="max-w-[18ch] text-4xl font-semibold leading-[1.07] tracking-[-0.04em] md:text-5xl">Learn how global markets work</h1>
                <p className={prose}>Study the contracts, calculate the costs and test your decisions. Finish with a research dossier you can explain and reproduce.</p>
                <div className="flex flex-wrap items-center gap-3">
                  <button className={primary} type="button" onClick={() => open(continueId)}>
                    {progress.lastLesson ? "Resume lesson" : "Start with market foundations"} <ArrowRight size={16} aria-hidden="true" />
                  </button>
                  <span className={`text-sm font-medium ${accent}`}>{marketsTracks.length} tracks · {marketsLessons.length} free lessons</span>
                </div>
              </div>
              <SurveyChart />
            </header>
            <section aria-labelledby="study-progress" className={`${panel} space-y-3 p-5`}>
              <div className="flex flex-wrap justify-between gap-2">
                <h2 id="study-progress" className="font-semibold">Your study progress</h2>
                <span className="text-sm tabular-nums">{progressTotal} of {marketsLessons.length} lessons completed</span>
              </div>
              <progress aria-labelledby="study-progress" value={progressTotal} max={marketsLessons.length} className="h-2 w-full accent-[#b68a23]" />
              <p className={prose}>{token ? "Complete a lesson to sync it to your signed-in account." : "Progress is stored on this browser. Sign in to start tracking on your account."}</p>
              {token && progressTotal > 0 && <button type="button" className={secondary} disabled={saving} onClick={() => void sync(progress.completed, writeProgress(storageKey, progress))}>Sync account progress</button>}
              <p aria-live="polite" className="text-sm">{notice}</p>
            </section>
            <FinalAssessment token={token} synced={synced} award={award} onAward={setAward} />
            <section aria-labelledby="track-heading" className="space-y-4">
              <h2 id="track-heading" className="text-2xl font-semibold">Choose a track</h2>
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {marketsTracks.map(track => {
                  const done = track.lessons.filter(item => progress.completed.includes(item.id)).length;
                  return (
                    <article key={track.id} className={`${panel} flex min-w-0 flex-col gap-3 p-5`}>
                      <BookOpen size={20} className={accent} aria-hidden="true" />
                      <h3 className="text-lg font-semibold">{track.title}</h3>
                      <p className={prose}>{track.description}</p>
                      <p className="text-sm tabular-nums">{done} of {track.lessons.length} lessons completed</p>
                      <button className={`${secondary} mt-auto self-start`} type="button" onClick={() => open((track.lessons.find(item => !progress.completed.includes(item.id)) ?? track.lessons[0]).id)}>
                        Open {track.title} <ArrowRight size={16} aria-hidden="true" />
                      </button>
                    </article>
                  );
                })}
              </div>
            </section>
          </>
        )}

        {requested && !lesson && <p role="status" className={prose}>That lesson could not be found. Choose an available track above.</p>}
        {lesson && activeTrack && (
          <div className="grid min-w-0 items-start gap-5 lg:grid-cols-[16rem_minmax(0,1fr)]">
            <details key={lesson.id} className={`${panel} p-3 lg:hidden`}>
              <summary className="flex min-h-11 cursor-pointer items-center font-semibold">Course outline</summary>
              <Outline active={lesson.id} completed={progress.completed} open={open} />
            </details>
            <aside aria-label="Course outline" className={`${panel} hidden max-h-[75vh] overflow-y-auto p-3 lg:sticky lg:top-24 lg:block`}>
              <Outline active={lesson.id} completed={progress.completed} open={open} />
            </aside>
            <div className="min-w-0 space-y-5">
              <header className={`${panel} space-y-3 p-5 sm:p-8`}>
                <p className={`text-sm font-semibold ${accent}`}>{activeTrack.title} · Lesson {index} of {marketsLessons.length}</p>
                <h1 ref={readerHeading} tabIndex={-1} className="scroll-mt-24 text-3xl font-semibold leading-tight tracking-tight sm:text-5xl">{lesson.title}</h1>
                <p className={prose}>{lesson.objective}</p>
              </header>
              <LessonReader key={lesson.id} lesson={lesson} done={progress.completed.includes(lesson.id)} busy={saving} complete={() => complete(lesson.id)} />
              <Practicum track={activeTrack.id} />
              {!next && <FinalAssessment token={token} synced={synced} award={award} onAward={setAward} />}
              {token && progress.completed.includes(lesson.id) && <button type="button" disabled={saving} className={secondary} onClick={() => void sync(progress.completed, writeProgress(storageKey, progress))}>Sync account progress</button>}
              <p role="status" className="text-sm">{notice}</p>
              <nav aria-label="Lesson navigation" className="flex flex-wrap justify-between gap-3">
                {previous && <button type="button" className={secondary} onClick={() => open(previous.id)}><ChevronLeft size={16} aria-hidden="true" /> Previous lesson</button>}
                {next ? <button type="button" className={`${primary} ml-auto`} onClick={() => open(next.id)}>Next lesson <ChevronRight size={16} aria-hidden="true" /></button>
                  : <Link className={`${primary} ml-auto`} to={pathname}>Return to course library</Link>}
              </nav>
            </div>
          </div>
        )}
        <p className={prose}>The worked examples are illustrative. Market prices, contract terms and eligibility vary by venue and jurisdiction.</p>
      </main>
    </>
  );
}

function Outline({ active, completed, open }: { active: string; completed: string[]; open: (id: string) => void }) {
  return <div className="space-y-4">{marketsTracks.map(track => (
    <section key={track.id} className="space-y-1">
      <h2 className={`px-2 text-xs font-semibold ${accent}`}>{track.title}</h2>
      <ul>
        {track.lessons.map(item => (
          <li key={item.id}>
            <button type="button" aria-current={item.id === active ? "step" : undefined}
              className="flex min-h-11 w-full items-center gap-2 rounded-md px-2 py-2 text-left text-sm hover:bg-slate-500/15 aria-[current=step]:bg-slate-500/20"
              onClick={() => open(item.id)}>
              {completed.includes(item.id) && <><Check size={14} className="shrink-0" aria-hidden="true" /><span className="sr-only">Completed</span></>}
              {item.title}
            </button>
          </li>
        ))}
      </ul>
    </section>
  ))}</div>;
}

function LessonReader({ lesson, done, busy, complete }: { lesson: MarketsLesson; done: boolean; busy: boolean; complete: () => void }) {
  const [selection, setSelection] = useState<number | null>(null);
  const [checked, setChecked] = useState(false);
  const correct = checked && selection === lesson.correct;
  return (
    <>
      <article className={`${panel} space-y-4 p-5 sm:p-8`}>
        <h2 className="text-xl font-semibold">Read the method</h2>
        {lesson.reading.map(paragraph => <p key={paragraph} className={prose}>{paragraph}</p>)}
      </article>
      <section className={`${panel} space-y-4 p-5 sm:p-8`}>
        <h2 className="text-xl font-semibold">Work the example</h2>
        <p className={prose}>{lesson.lab}</p>
        <table className="w-full border-collapse text-left text-sm">
          <caption className="pb-2 text-left font-medium">Illustrative inputs</caption>
          <tbody>{lesson.rows.map(([label, value]) => (
            <tr key={label} className="border-t border-slate-500/25">
              <th scope="row" className="py-2 pr-3 font-medium">{label}</th>
              <td className="py-2 text-right tabular-nums">{value}</td>
            </tr>
          ))}</tbody>
        </table>
        {lesson.comparison && <WorkedComparison comparison={lesson.comparison} />}
        <details className="rounded-lg bg-slate-500/10 px-3 pb-2">
          <summary className="min-h-11 cursor-pointer py-3 font-medium">Show worked solution</summary>
          <p className={prose}>{lesson.solution}</p>
        </details>
      </section>
      <section className={`${panel} space-y-4 p-5 sm:p-8`}>
        <h2 className="text-xl font-semibold">Check your understanding</h2>
        <fieldset className="min-w-0 space-y-2">
          <legend className="pb-2 text-sm font-medium">{lesson.question}</legend>
          {lesson.options.map((choice, index) => (
            <label key={choice} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-slate-500/30 px-3 py-2 text-sm">
              <input type="radio" name={lesson.id} value={index} checked={selection === index}
                onChange={() => { setChecked(false); setSelection(index); }} className="h-4 w-4 shrink-0 accent-[#b68a23]" />
              {choice}
            </label>
          ))}
        </fieldset>
        <button type="button" className={secondary} disabled={selection === null} onClick={() => setChecked(true)}>Check answer</button>
        {checked && <p role="status" className={prose}>{correct ? `Correct. ${lesson.explanation}` : "Try again, or review the worked example before choosing."}</p>}
        <div>
          {done ? <p className="flex items-center gap-2 text-sm"><Check size={16} aria-hidden="true" /> Lesson completed</p>
            : <button type="button" disabled={!correct || busy} className={`${primary} disabled:cursor-not-allowed disabled:opacity-60`} onClick={complete}>Mark lesson complete</button>}
        </div>
      </section>
      <section className={`${panel} p-5 sm:p-8`}>
        <h2 className="text-xl font-semibold">Sources and further reading</h2>
        <ul className="mt-3 space-y-2">
          {lesson.sources.map(source => <li key={source}><a className={`inline-flex min-h-11 items-center gap-2 text-sm underline underline-offset-4 ${accent}`} href={academySources[source].url} target="_blank" rel="noreferrer">{academySources[source].name}<ExternalLink size={14} aria-hidden="true" /></a></li>)}
        </ul>
      </section>
    </>
  );
}

function WorkedComparison({ comparison }: { comparison: NonNullable<MarketsLesson["comparison"]> }) {
  const max = Math.max(...comparison.series.map(([, value]) => value));
  const format = new Intl.NumberFormat("en", comparison.unit === "USD"
    ? { style: "currency", currency: "USD" }
    : { maximumFractionDigits: 2 });
  return (
    <details className="rounded-lg bg-slate-500/10 px-3 pb-2">
      <summary className="min-h-11 cursor-pointer py-3 font-medium">Compare outcomes</summary>
      <figure className="space-y-3 pb-3">
        <figcaption className="text-sm font-medium">{comparison.title}</figcaption>
        <ul className="space-y-3">
          {comparison.series.map(([label, value]) => (
            <li key={label} className="space-y-1">
              <div className="flex justify-between gap-2 text-sm">
                <span>{label}</span>
                <span className="shrink-0 tabular-nums">{format.format(value)}{comparison.unit === "pips" ? " pips" : ""}</span>
              </div>
              <div aria-hidden="true" className="h-2 overflow-hidden rounded-full bg-slate-500/25">
                <div className="h-full rounded-full bg-[#b68a23]" style={{ width: `${100 * value / max}%` }} />
              </div>
            </li>
          ))}
        </ul>
      </figure>
    </details>
  );
}
