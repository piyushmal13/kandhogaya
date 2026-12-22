import React, { useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { finalCases, type CompletionAward } from "../data/academyExam";
import { marketsTracks } from "../data/globalMarketsCurriculum";

export function SurveyChart() {
  const [year, setYear] = useState<2019 | 2022>(2022);
  const shares = [["FX swaps", 49, 51], ["Spot", 30, 28], ["Outright forwards", 15, 15]] as const;
  return <figure className="min-w-0 space-y-4 bg-[#0e1a29] p-5 text-slate-100 sm:p-9">
    <figcaption className="font-semibold text-white">Global OTC foreign exchange turnover</figcaption>
    <div className="flex flex-wrap gap-2">{([2019, 2022] as const).map(y =>
      <button key={y} type="button" aria-pressed={year === y} onClick={() => setYear(y)}
        className="min-h-11 rounded-md border border-slate-500 px-3 text-sm aria-pressed:bg-[#e6c25a] aria-pressed:text-black">April {y}</button>)}</div>
    <div aria-live="polite" className="space-y-3 text-sm tabular-nums">
      <p>Daily average · USD {year === 2022 ? "7.5" : "6.6"} trillion</p>
      {shares.map(([label, old, recent]) => {
        const share = year === 2022 ? recent : old;
        return <div key={label}>
          <div className="flex justify-between"><span>{label}</span><strong>{share}%</strong></div>
          <div className="mt-1 h-2 rounded bg-slate-700"><div className="h-full rounded bg-[#75c6df]" style={{ width: share + "%" }} /></div>
        </div>;
      })}
    </div>
    <p className="text-xs leading-5 text-slate-300">Selected instruments, share of all turnover. Historical survey figures rounded by BIS. <a className="underline" href="https://www.bis.org/statistics/rpfx22_fx.htm" target="_blank" rel="noreferrer">BIS 2022 release</a></p>
  </figure>;
}

const assignments: Record<string, [string, string, string]> = {
  foundations: ["Execution ticket", "Capture two timestamped bid and ask pairs. Write the unit, tick size and side of each hypothetical order. Calculate the cash spread and position size after fees.", "Double the spread and simulate a gap past the stop. Show the loss and flag a size that no longer fits."],
  "foreign-exchange": ["FX ledger", "Reconcile a simulated two-day trade in a third account currency. Record both conversion quotes, the venue cutoff with timezone and any rollover cash flow.", "Reverse the conversion pair and recompute with the reciprocal. Explain any difference due to rounding or bid and ask."],
  "equities-rates": ["Attribution sheet", "Build price and total return columns across a distribution date. Compare a fund with its NAV at a common timestamp. Add a duration estimate for a bond sleeve.", "Audit double-counted dividends. Reverse the yield shock and explain why a linear approximation can miss convexity."],
  "futures-commodities": ["Roll calendar", "Record tick value, multiplier, expiry and settlement rules for two listed months. Create a ledger for closing the first contract and opening the second.", "Separate each contract’s change from the price difference between months. Reconcile the result with an unadjusted chart."],
  "crypto-markets": ["Depth and funding report", "Take one timestamped public book snapshot. Walk three ask levels at two order sizes. Record any unfilled balance. Compare with a perpetual using a documented funding interval.", "Remove the best level and repeat. Label assumptions about queue priority and show the funding sign for each side."],
  "prop-and-risk": ["Rule audit", "Extract the reset timezone, equity definition and daily and trailing limits from one dated public rulebook. Write a three-row equity path through the reset.", "Test one unit below, on and above each threshold. Quote the clause that decides whether equality breaches the rule."],
  "macro-research": ["Event notebook", "Record the scheduled release, first publication, first observable quote and revision for one public series. Align all timestamps in UTC and freeze the first vintage.", "Recreate the decision with revised data. Identify which input was unknowable and write a competing explanation for the move."],
  "systems-capstone": ["Research defence", "Combine two instruments in a dated research memo. Freeze the hypothesis, cost model and holdout boundary. Attach raw observations, formulas and a decision log.", "Reproduce the result from a clean sheet. Report the worst drawdown, a doubled-cost scenario and one observation that would overturn the conclusion."],
};

export function Practicum({ track }: { track: string }) {
  const [title, task, review] = assignments[track];
  return <details className="rounded-xl border border-slate-500/40 px-4 py-2 text-sm leading-7">
    <summary className="cursor-pointer py-3 font-semibold">Track project · {title}</summary>
    <p>{task}</p><p className="my-3"><strong>Stress test. </strong>{review}</p>
    <p>Self-review for your portfolio. Award one point each for traceable sources and timestamps, consistent units, reproducible calculations and a stated limitation. Revise missing items before the capstone. Keep private account details out of your report.</p>
  </details>;
}

function Award({ award }: { award: CompletionAward }) {
  const paper = <article className="space-y-4 break-words border-4 border-double border-[#987124] bg-white p-6 text-center text-slate-900">
    <p className="text-sm font-semibold uppercase tracking-widest">IFXTrades Academy</p>
    <h2 className="font-serif text-3xl">Certificate of Completion</h2>
    <p className="break-all font-semibold">{award.recipient}</p>
    <p>Completed Global Markets and passed the practical assessment with {award.score}/{award.total}.</p>
    <p>Issued {award.issuedAt.slice(0, 10)} UTC</p>
    <p className="break-all font-mono text-xs">{award.id}</p>
    <p className="text-xs">Self-paced education only. No academic credit or professional licence is conferred.</p>
  </article>;
  return <>{paper}<button type="button" className="min-h-11 underline" onClick={() => window.print()}>Print or save certificate as PDF</button>
    {createPortal(<div id="academy-print" className="hidden">
      <style>{'@media print { body:has(> #academy-print) > :not(#academy-print) {display:none!important} #academy-print {display:block!important} }'}</style>
      {paper}</div>, document.body)}
  </>;
}

export function FinalAssessment({ token, synced, award, onAward }: {
  token?: string; synced: boolean; award?: CompletionAward; onAward: (award: CompletionAward) => void;
}) {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  if (award) return <Award award={award} />;
  async function grade(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token || busy) return;
    const answers = new FormData(event.currentTarget).getAll("answer").map(Number);
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/academy/certificate", {
        method: "POST", cache: "no-store", signal: AbortSignal.timeout(15000),
        headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
        body: JSON.stringify({ answers }),
      });
      const result = await response.json();
      if (response.ok && result.success && result.data?.id) onAward(result.data);
      else setMessage(typeof result.error === "string" ? result.error : "Could not confirm your score. Retry.");
    } catch {
      setMessage("Could not reach the Academy. Retry to retrieve your result.");
    } finally {
      setBusy(false);
    }
  }
  return <section className="space-y-3 rounded-xl border border-slate-500/40 p-5">
    <h2 className="text-xl font-semibold">Final assessment &amp; certificate</h2>
    <p className="text-sm leading-6">Sync all lessons to a confirmed account and solve all eight cases to earn an IFXTrades certificate of completion. Projects are self-reviewed. The certificate displays your verified email and carries no academic credit.</p>
    {!token ? <Link className="inline-block py-3 underline" to="/login">Sign in before starting for credit</Link> :
      synced && <form className="space-y-5" onSubmit={grade}>
        {finalCases.map(([question, unit], index) => <label className="block text-sm leading-6" key={question}>
          <strong>{marketsTracks[index].title}</strong><br />{question}
          <span className="mt-2 flex items-center gap-3"><input className="min-h-11 w-32 rounded border border-slate-500 bg-transparent px-3" type="number" inputMode="decimal" required name="answer" step="any" />{unit}</span>
        </label>)}
        <button className="min-h-11 rounded-lg bg-[#D4AF37] px-4 font-semibold text-black" disabled={busy}>{busy ? "Checking…" : "Submit final assessment"}</button>
        <p role="status">{message}</p>
      </form>}
  </section>;
}
