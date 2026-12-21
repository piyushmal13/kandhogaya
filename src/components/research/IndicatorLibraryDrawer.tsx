import React, { useMemo, useState } from "react";
import { Search, X } from "lucide-react";
import { INDICATOR_REGISTRY } from "../../lib/research/indicators";
import { EXTENDED_INDICATOR_REGISTRY } from "../../lib/research/indicatorsExtended";

interface UnifiedIndicatorItem {
  id: string;
  name: string;
  category: string;
  pane: string;
  formula: string;
  warmup: string;
  repainting: string;
}

const ALL_INDICATORS: UnifiedIndicatorItem[] = [
  ...INDICATOR_REGISTRY.map((i) => ({
    id: i.id,
    name: i.name,
    category: i.category,
    pane: i.overlay ? "overlay" : "oscillator",
    formula: i.formula,
    warmup: i.warmupDescription,
    repainting: "non_repainting",
  })),
  ...EXTENDED_INDICATOR_REGISTRY.map((i) => ({
    id: i.id,
    name: i.name,
    category: i.category,
    pane: i.pane,
    formula: i.formulaSummary,
    warmup: i.warmupRule,
    repainting: i.repainting,
  })),
];

export const IndicatorLibraryDrawer: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<string>("all");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ALL_INDICATORS.filter(
      (i) =>
        (category === "all" || i.category === category) &&
        (!q || i.name.toLowerCase().includes(q) || i.id.includes(q) || i.formula.toLowerCase().includes(q))
    );
  }, [query, category]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Verified IFX Indicator Library"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="flex max-h-[85vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#0B101B] text-[#F8FAFC] shadow-2xl [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4 [[data-theme=pearl]_&]:border-slate-200">
          <div>
            <h2 className="text-base font-bold">Verified Indicator Library ({ALL_INDICATORS.length} total)</h2>
            <p className="text-xs text-[#94A3B8] [[data-theme=pearl]_&]:text-slate-600">
              Non-repainting mathematical implementations — returns null during warmup.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close indicator library"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 cursor-pointer [[data-theme=pearl]_&]:border-slate-300"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-b border-white/10 px-5 py-3 [[data-theme=pearl]_&]:border-slate-200">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search indicator name, id, or formula..."
              className="h-9 w-full rounded-lg border border-white/15 bg-[#05070B] pl-9 pr-3 text-xs text-[#F8FAFC] focus:border-[#D4AF37] focus:outline-none [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-slate-50 [[data-theme=pearl]_&]:text-slate-900"
            />
          </div>
          <div className="flex flex-wrap gap-1">
            {["all", "trend", "momentum", "volatility", "volume", "statistics"].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`rounded-lg px-2.5 py-1.5 text-[11px] font-semibold capitalize cursor-pointer ${
                  category === cat
                    ? "bg-[#D4AF37] text-[#05070B]"
                    : "border border-white/10 text-[#CBD5E1] [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:text-slate-700"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-2.5 overflow-y-auto p-5 sm:grid-cols-2">
          {filtered.map((ind) => (
            <div
              key={ind.id}
              className="rounded-xl border border-white/10 bg-[#05070B] p-3 text-xs space-y-1 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold">{ind.name}</span>
                <span className="font-mono text-[10px] uppercase text-[#E6C25A] [[data-theme=pearl]_&]:text-[#7C5806]">
                  {ind.pane}
                </span>
              </div>
              <p className="text-[11px] text-[#CBD5E1] [[data-theme=pearl]_&]:text-slate-600">{ind.formula}</p>
              <p className="font-mono text-[10px] text-[#94A3B8] [[data-theme=pearl]_&]:text-slate-500">
                id: {ind.id} · warmup: {ind.warmup} · {ind.repainting}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default IndicatorLibraryDrawer;
