import React, { useState } from "react";
import { Filter, HelpCircle, Plus, SlidersHorizontal, Sparkles, Upload } from "lucide-react";

export type DateRangeFilter = "ALL" | "7D" | "30D" | "90D";
export type AssetFilter = "ALL" | "FX_GOLD" | "INDICES" | "CRYPTO" | "STOCKS";
export type DirectionFilter = "ALL" | "BUY" | "SELL";
export type PropPresetKey = "CUSTOM" | "FTMO_100K" | "THE5ERS_50K" | "FUNDINGPIPS_50K";

interface TradebookCockpitHeaderProps {
  isSampleDesk: boolean;
  onToggleSampleDesk: (useSample: boolean) => void;
  liveTradeCount: number;
  sampleTradeCount: number;
  quantMode: boolean;
  onToggleQuantMode: (quant: boolean) => void;
  dateRange: DateRangeFilter;
  onDateRangeChange: (val: DateRangeFilter) => void;
  assetFilter: AssetFilter;
  onAssetFilterChange: (val: AssetFilter) => void;
  directionFilter: DirectionFilter;
  onDirectionFilterChange: (val: DirectionFilter) => void;
  setupFilter: string;
  onSetupFilterChange: (val: string) => void;
  availableSetups: string[];
  propPreset: PropPresetKey;
  onSelectPropPreset: (preset: PropPresetKey) => void;
  onOpenLogModal: () => void;
  onOpenImport: () => void;
  onStartTour: () => void;
}

export const TradebookCockpitHeader: React.FC<TradebookCockpitHeaderProps> = ({
  isSampleDesk,
  onToggleSampleDesk,
  liveTradeCount,
  sampleTradeCount,
  quantMode,
  onToggleQuantMode,
  dateRange,
  onDateRangeChange,
  assetFilter,
  onAssetFilterChange,
  directionFilter,
  onDirectionFilterChange,
  setupFilter,
  onSetupFilterChange,
  availableSetups,
  propPreset,
  onSelectPropPreset,
  onOpenLogModal,
  onOpenImport,
  onStartTour,
}) => {
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  return (
    <section
      data-tour="tb-cockpit"
      className="rounded-2xl border border-white/[0.08] bg-[#0B101B] p-3 shadow-[var(--shadow-card)] sm:p-5 space-y-2.5 sm:space-y-3.5 [[data-theme=pearl]_&]:border-slate-200"
    >
      {/* Row 1: Workspace Mode Switch + Prop Preset + Primary Actions */}
      <div className="flex flex-col gap-2 sm:gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          {/* Sample Desk vs My Live Ledger Switcher */}
          <div
            role="group"
            aria-label="Workspace Mode"
            className="inline-flex rounded-xl border border-white/[0.12] bg-[#05070B] p-1 [[data-theme=pearl]_&]:border-slate-300"
          >
            <button
              type="button"
              onClick={() => onToggleSampleDesk(true)}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 font-mono text-[11px] font-bold transition ${
                isSampleDesk
                  ? "fi-btn-gold bg-[#D4AF37] text-[#05070B]"
                  : "text-[#9CA3AF] hover:text-[#F8FAFC]"
              }`}
            >
              <Sparkles className="h-3 w-3" aria-hidden="true" />
              <span>Sample Desk ({sampleTradeCount})</span>
            </button>
            <button
              type="button"
              onClick={() => onToggleSampleDesk(false)}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 font-mono text-[11px] font-bold transition ${
                !isSampleDesk
                  ? "bg-[#38BDF8] text-[#05070B]"
                  : "text-[#9CA3AF] hover:text-[#F8FAFC]"
              }`}
            >
              <span>My Live Ledger ({liveTradeCount})</span>
            </button>
          </div>

          {/* Simple vs Quant Comprehension Switch */}
          <div
            role="group"
            aria-label="Comprehension Mode"
            className="inline-flex rounded-xl border border-white/[0.12] bg-[#05070B] p-1 [[data-theme=pearl]_&]:border-slate-300"
          >
            <button
              type="button"
              onClick={() => onToggleQuantMode(false)}
              className={`cursor-pointer rounded-lg px-2.5 py-1 font-mono text-[10px] font-bold uppercase transition ${
                !quantMode
                  ? "bg-[#10B981]/20 text-[#10B981] [[data-theme=pearl]_&]:bg-emerald-100 [[data-theme=pearl]_&]:text-emerald-800"
                  : "text-[#9CA3AF] hover:text-[#F8FAFC]"
              }`}
            >
              Simple
            </button>
            <button
              type="button"
              onClick={() => onToggleQuantMode(true)}
              className={`cursor-pointer rounded-lg px-2.5 py-1 font-mono text-[10px] font-bold uppercase transition ${
                quantMode
                  ? "bg-[#38BDF8]/20 text-[#38BDF8] [[data-theme=pearl]_&]:bg-sky-100 [[data-theme=pearl]_&]:text-sky-800"
                  : "text-[#9CA3AF] hover:text-[#F8FAFC]"
              }`}
            >
              Quant Formulas
            </button>
          </div>

          {/* Prop Challenge Preset (Desktop inline, Mobile in collapsible filters) */}
          <label className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-white/[0.12] bg-[#05070B] px-2.5 py-1.5 font-mono text-[11px] text-[#D1D5DB] [[data-theme=pearl]_&]:border-slate-300">
            <SlidersHorizontal className="h-3.5 w-3.5 text-[#D4AF37]" aria-hidden="true" />
            <span className="sr-only">Prop Account Rule Preset</span>
            <select
              value={propPreset}
              onChange={(e) => onSelectPropPreset(e.target.value as PropPresetKey)}
              className="bg-transparent font-mono text-[11px] font-semibold text-[#F8FAFC] focus:outline-none cursor-pointer"
            >
              <option value="CUSTOM">Custom $10k Desk</option>
              <option value="FTMO_100K">FTMO $100k (5% Daily / 10% Max)</option>
              <option value="THE5ERS_50K">The5ers $50k (2.5% Daily / 6% Max)</option>
              <option value="FUNDINGPIPS_50K">FundingPips $50k (3.5% Daily / 8% Max)</option>
            </select>
          </label>
        </div>

        {/* Right Quick CTAs */}
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => setMobileFiltersOpen((v) => !v)}
            className="inline-flex sm:hidden min-h-[34px] cursor-pointer items-center gap-1 rounded-xl border border-white/[0.12] bg-[#05070B] px-2.5 py-1 font-mono text-[11px] font-semibold text-[#D1D5DB] [[data-theme=pearl]_&]:border-slate-300"
          >
            <Filter className="h-3 w-3 text-[#D4AF37]" aria-hidden="true" />
            <span>{mobileFiltersOpen ? "Hide Filters" : "Filters"}</span>
          </button>
          <button
            type="button"
            onClick={onStartTour}
            className="inline-flex min-h-[34px] sm:min-h-[36px] cursor-pointer items-center gap-1.5 rounded-xl border border-white/[0.12] bg-[#05070B] px-2.5 sm:px-3 py-1.5 font-mono text-[11px] font-semibold text-[#D1D5DB] transition hover:border-[#D4AF37]/50 hover:text-[#F8FAFC] [[data-theme=pearl]_&]:border-slate-300"
          >
            <HelpCircle className="h-3.5 w-3.5 text-[#D4AF37]" aria-hidden="true" />
            <span>Guide</span>
          </button>
          <button
            type="button"
            onClick={onOpenImport}
            className="inline-flex min-h-[34px] sm:min-h-[36px] cursor-pointer items-center gap-1.5 rounded-xl border border-white/[0.12] bg-[#05070B] px-2.5 sm:px-3 py-1.5 font-mono text-[11px] font-bold text-[#F8FAFC] transition hover:border-[#D4AF37]/50 [[data-theme=pearl]_&]:border-slate-300"
          >
            <Upload className="h-3.5 w-3.5 text-[#38BDF8]" aria-hidden="true" />
            <span>Import</span>
          </button>
          <button
            type="button"
            onClick={onOpenLogModal}
            className="fi-btn-gold inline-flex min-h-[34px] sm:min-h-[36px] cursor-pointer items-center gap-1.5 rounded-xl bg-[#D4AF37] px-3 sm:px-3.5 py-1.5 font-mono text-[11px] font-black uppercase tracking-wider text-[#05070B] transition hover:bg-[#E6C25A]"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Log Trade</span>
          </button>
        </div>
      </div>

      {/* Row 2: Global Analytics Filter Bar */}
      <div className={`${mobileFiltersOpen ? "flex" : "hidden sm:flex"} flex-wrap items-center justify-between gap-2.5 border-t border-white/[0.06] pt-2.5 sm:pt-3 [[data-theme=pearl]_&]:border-slate-200`}>
        <label className="inline-flex sm:hidden w-full items-center gap-1.5 rounded-xl border border-white/[0.12] bg-[#05070B] px-2.5 py-1.5 font-mono text-[11px] text-[#D1D5DB] [[data-theme=pearl]_&]:border-slate-300">
          <SlidersHorizontal className="h-3.5 w-3.5 text-[#D4AF37]" aria-hidden="true" />
          <select
            aria-label="Mobile Prop Account Rule Preset"
            value={propPreset}
            onChange={(e) => onSelectPropPreset(e.target.value as PropPresetKey)}
            className="w-full bg-transparent font-mono text-[11px] font-semibold text-[#F8FAFC] focus:outline-none cursor-pointer"
          >
            <option value="CUSTOM">Custom $10k Desk</option>
            <option value="FTMO_100K">FTMO $100k (5% Daily / 10% Max)</option>
            <option value="THE5ERS_50K">The5ers $50k (2.5% Daily / 6% Max)</option>
            <option value="FUNDINGPIPS_50K">FundingPips $50k (3.5% Daily / 8% Max)</option>
          </select>
        </label>
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 pr-1 font-mono text-[10px] font-bold uppercase tracking-wider text-[#9CA3AF]">
            <Filter className="h-3 w-3" aria-hidden="true" /> Filters:
          </span>
          {(["ALL", "7D", "30D", "90D"] as const).map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => onDateRangeChange(d)}
              className={`cursor-pointer rounded-lg px-2.5 py-1 font-mono text-[10px] font-bold transition ${
                dateRange === d
                  ? "bg-[#D4AF37]/20 text-[#D4AF37] border border-[#D4AF37]/40 [[data-theme=pearl]_&]:bg-amber-50 [[data-theme=pearl]_&]:text-[#7A5404]"
                  : "border border-white/[0.08] bg-[#05070B] text-[#9CA3AF] hover:text-[#F8FAFC] [[data-theme=pearl]_&]:border-slate-200"
              }`}
            >
              {d === "ALL" ? "All Time" : d}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter by Asset Class"
            value={assetFilter}
            onChange={(e) => onAssetFilterChange(e.target.value as AssetFilter)}
            className="rounded-lg border border-white/[0.12] bg-[#05070B] px-2.5 py-1 font-mono text-[11px] text-[#F8FAFC] focus:border-[#D4AF37] focus:outline-none [[data-theme=pearl]_&]:border-slate-300"
          >
            <option value="ALL">All Assets</option>
            <option value="FX_GOLD">FX &amp; Gold</option>
            <option value="INDICES">Indices</option>
            <option value="CRYPTO">Crypto</option>
            <option value="STOCKS">Stocks</option>
          </select>

          <select
            aria-label="Filter by Direction"
            value={directionFilter}
            onChange={(e) => onDirectionFilterChange(e.target.value as DirectionFilter)}
            className="rounded-lg border border-white/[0.12] bg-[#05070B] px-2.5 py-1 font-mono text-[11px] text-[#F8FAFC] focus:border-[#D4AF37] focus:outline-none [[data-theme=pearl]_&]:border-slate-300"
          >
            <option value="ALL">Long &amp; Short</option>
            <option value="BUY">Long Only (BUY)</option>
            <option value="SELL">Short Only (SELL)</option>
          </select>

          <select
            aria-label="Filter by Setup Tag"
            value={setupFilter}
            onChange={(e) => onSetupFilterChange(e.target.value)}
            className="rounded-lg border border-white/[0.12] bg-[#05070B] px-2.5 py-1 font-mono text-[11px] text-[#F8FAFC] focus:border-[#D4AF37] focus:outline-none [[data-theme=pearl]_&]:border-slate-300"
          >
            <option value="ALL">All Setups</option>
            {availableSetups.map((tag) => (
              <option key={tag} value={tag}>
                {tag}
              </option>
            ))}
          </select>
        </div>
      </div>
    </section>
  );
};
