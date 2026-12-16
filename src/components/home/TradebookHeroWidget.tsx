import React, { useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  BookOpenCheck,
  CheckCircle2,
  KeyRound,
  Lock,
  PlayCircle,
  ShieldCheck,
  SlidersHorizontal,
} from "lucide-react";
import { useProStatus } from "../../hooks/useProStatus";
import { TradebookVideoPlayer } from "../journal/TradebookVideoPlayer";

type DeskTabId = "tradebook" | "mt5-sync" | "prop-guard";

const DESK_TABS: ReadonlyArray<{ id: DeskTabId; label: string }> = [
  { id: "tradebook", label: "Tradebook" },
  { id: "mt5-sync", label: "MT5 Sync" },
  { id: "prop-guard", label: "Prop Guard" },
];

const RISK_AUDIT_PRESETS = [
  {
    pct: "0.5%",
    consecutiveStops: 8,
    drawdownUsed: "4.0%",
    bufferLeft: "0.5%",
    cadence: "Conservative prop pacing",
  },
  {
    pct: "1.0%",
    consecutiveStops: 4,
    drawdownUsed: "4.0%",
    bufferLeft: "0.5%",
    cadence: "Standard funded desk sizing",
  },
  {
    pct: "1.5%",
    consecutiveStops: 2,
    drawdownUsed: "3.0%",
    bufferLeft: "1.5%",
    cadence: "High-conviction setup cap",
  },
] as const;

const MT5_SYNC_MODES = [
  {
    id: "investor",
    label: "Investor Password",
    scope: "Read-only broker server credentials",
    execution: "Zero order-routing or withdrawal access",
    fields: "Ticket ID, symbol, lots, SL/TP, swap & fee",
  },
  {
    id: "gateway",
    label: "Gateway EA",
    scope: "Local MT4/MT5 terminal bridge (.mq5/.ex5)",
    execution: "Read-only execution telemetry sync",
    fields: "Open/closed fills, MAE/MFE & SL compliance",
  },
] as const;

const PROP_GUARD_RULES = [
  {
    id: "drawdown",
    label: "Daily Loss Cap",
    threshold: "<4.5% equity drawdown ceiling",
    trigger: "Alerts before funded-account rule breach",
    gate: "Pre-trade lot size & stop-loss validation",
  },
  {
    id: "tilt",
    label: "Tilt Circuit Breaker",
    threshold: "Revenge sizing & rapid re-entry check",
    trigger: "Flags escalated lot size after stop-outs",
    gate: "15m pre-CPI/FOMC/NFP macro event lock",
  },
] as const;

export const TradebookHeroWidget: React.FC = () => {
  const isProMember = useProStatus();
  const [heroMode, setHeroMode] = useState<"video" | "interactive">("video");
  const [activeTab, setActiveTab] = useState<DeskTabId>("tradebook");
  const [riskIdx, setRiskIdx] = useState(0);
  const [syncModeIdx, setSyncModeIdx] = useState(0);
  const [guardRuleIdx, setGuardRuleIdx] = useState(0);

  const activeRisk = RISK_AUDIT_PRESETS[riskIdx];
  const activeSync = MT5_SYNC_MODES[syncModeIdx];
  const activeGuard = PROP_GUARD_RULES[guardRuleIdx];

  return (
    <div className="rounded-2xl border border-white/[0.10] bg-[#0B101B] p-4 sm:p-5 shadow-[var(--shadow-card)] space-y-3.5 [[data-theme=pearl]_&]:border-slate-200">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-3 [[data-theme=pearl]_&]:border-slate-200">
        <div className="flex items-center gap-2.5">
          <BookOpenCheck
            className="h-4 w-4 shrink-0 text-[#D4AF37] [[data-theme=pearl]_&]:text-[#684804]"
            strokeWidth={1.5}
            aria-hidden="true"
          />
          <div>
            <div className="text-sm font-semibold tracking-tight text-[#F8FAFC]">
              IFX Tradebook Pro
            </div>
            <div className="text-xs text-[#9CA3AF]">
              14s Walkthrough &amp; Quick-Audit
            </div>
          </div>
        </div>
        <div
          role="group"
          aria-label="Hero showcase mode"
          className="inline-flex items-center gap-1 rounded-lg border border-white/[0.1] bg-[#05070B] p-0.5 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-100"
        >
          <button
            type="button"
            aria-pressed={heroMode === "video"}
            onClick={() => setHeroMode("video")}
            className={`inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md px-2.5 text-[11px] font-medium transition-colors ${
              heroMode === "video"
                ? "bg-[#D4AF37] font-semibold text-[#05070B]"
                : "text-[#9CA3AF] hover:text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-700"
            }`}
          >
            <PlayCircle className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Video Demo</span>
          </button>
          <button
            type="button"
            aria-pressed={heroMode === "interactive"}
            onClick={() => setHeroMode("interactive")}
            className={`inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md px-2.5 text-[11px] font-medium transition-colors ${
              heroMode === "interactive"
                ? "bg-[#D4AF37] font-semibold text-[#05070B]"
                : "text-[#9CA3AF] hover:text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-700"
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Quick-Audit</span>
          </button>
        </div>
      </div>

      {heroMode === "video" ? (
        <TradebookVideoPlayer compact />
      ) : (
        <>

      {/* Authentic Product Capabilities Strip */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        <div className="flex items-center gap-2 rounded-xl border border-white/[0.08] bg-[#05070B] px-3 py-2.5 [[data-theme=pearl]_&]:border-slate-200">
          <KeyRound
            className="h-4 w-4 shrink-0 text-[#38BDF8] [[data-theme=pearl]_&]:text-[#075985]"
            strokeWidth={1.5}
            aria-hidden="true"
          />
          <div className="min-w-0">
            <div className="truncate text-xs font-medium text-[#F8FAFC]">MT5 Read-Only</div>
            <div className="truncate text-[11px] text-[#9CA3AF]">Investor sync ready</div>
          </div>
        </div>
        <div className="flex items-center gap-2 rounded-xl border border-white/[0.08] bg-[#05070B] px-3 py-2.5 [[data-theme=pearl]_&]:border-slate-200">
          <ShieldCheck
            className="h-4 w-4 shrink-0 text-[#10B981] [[data-theme=pearl]_&]:text-[#065F46]"
            strokeWidth={1.5}
            aria-hidden="true"
          />
          <div className="min-w-0">
            <div className="truncate text-xs font-medium text-[#F8FAFC] tabular-nums">
              &lt;4.5% Prop Guard
            </div>
            <div className="truncate text-[11px] text-[#9CA3AF]">Drawdown guardrail</div>
          </div>
        </div>
        <div className="flex items-center gap-2 rounded-xl border border-white/[0.08] bg-[#05070B] px-3 py-2.5 [[data-theme=pearl]_&]:border-slate-200">
          <Lock
            className="h-4 w-4 shrink-0 text-[#D4AF37] [[data-theme=pearl]_&]:text-[#684804]"
            strokeWidth={1.5}
            aria-hidden="true"
          />
          <div className="min-w-0">
            <div className="truncate text-xs font-medium text-[#F8FAFC]">0-Custody</div>
            <div className="truncate text-[11px] text-[#9CA3AF]">No funds or orders</div>
          </div>
        </div>
      </div>

      {/* Interactive Live Desk Module Tabs */}
      <div
        role="tablist"
        aria-label="IFX Tradebook Pro modules"
        className="grid grid-cols-3 gap-1 rounded-xl border border-white/[0.08] bg-[#05070B] p-1 [[data-theme=pearl]_&]:border-slate-200"
      >
        {DESK_TABS.map((tab) => {
          const isSelected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              id={`hero-tab-${tab.id}`}
              aria-selected={isSelected}
              aria-controls={`hero-panel-${tab.id}`}
              onClick={() => setActiveTab(tab.id)}
              className={`h-8 rounded-lg px-2 text-xs font-medium transition-colors duration-150 ${
                isSelected
                  ? "border border-[#D4AF37]/45 bg-[#121A2B] text-[#F8FAFC] [[data-theme=pearl]_&]:border-[#9A6F0C]/45 [[data-theme=pearl]_&]:shadow-xs"
                  : "border border-transparent text-[#9CA3AF] hover:text-[#F8FAFC]"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab Content Panel */}
      <div
        role="tabpanel"
        id={`hero-panel-${activeTab}`}
        aria-labelledby={`hero-tab-${activeTab}`}
        className="rounded-xl border border-white/[0.08] bg-[#05070B] p-4 space-y-3.5 [[data-theme=pearl]_&]:border-slate-200"
      >
        {activeTab === "tradebook" && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs font-medium text-[#F8FAFC]">
                  Pre-Trade Quick-Audit
                </div>
                <div className="text-[11px] text-[#9CA3AF]">
                  Deterministic stop-loss runway inside &lt;4.5% prop cap
                </div>
              </div>
              <div className="flex items-center gap-1" role="group" aria-label="Risk per trade">
                {RISK_AUDIT_PRESETS.map((preset, idx) => (
                  <button
                    key={preset.pct}
                    type="button"
                    onClick={() => setRiskIdx(idx)}
                    aria-pressed={riskIdx === idx}
                    className={`rounded-lg px-2.5 py-1 font-mono text-[11px] font-medium tabular-nums transition-colors duration-150 ${
                      riskIdx === idx
                        ? "fi-btn-gold bg-[#D4AF37] text-[#05070B]"
                        : "border border-white/[0.12] bg-[#0B101B] text-[#D1D5DB] hover:border-[#D4AF37]/45 [[data-theme=pearl]_&]:border-slate-300"
                    }`}
                  >
                    {preset.pct}
                  </button>
                ))}
              </div>
            </div>

            <div className="divide-y divide-white/[0.06] border-t border-white/[0.06] text-xs [[data-theme=pearl]_&]:divide-slate-200 [[data-theme=pearl]_&]:border-slate-200">
              <div className="flex items-center justify-between gap-3 py-2">
                <span className="text-[#9CA3AF]">Stop runway (&lt;4.5% limit)</span>
                <span className="font-mono font-medium text-[#F8FAFC] tabular-nums">
                  {activeRisk.consecutiveStops} stops ({activeRisk.drawdownUsed})
                </span>
              </div>
              <div className="flex items-center justify-between gap-3 py-2">
                <span className="text-[#9CA3AF]">Remaining DD buffer</span>
                <span className="font-mono font-medium text-emerald-300 tabular-nums [[data-theme=pearl]_&]:text-[#065F46]">
                  {activeRisk.bufferLeft} · {activeRisk.cadence}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3 pt-2">
                <span className="text-[#9CA3AF]">Execution diary</span>
                <span className="font-mono font-medium text-[#D4AF37] tabular-nums [[data-theme=pearl]_&]:text-[#684804]">
                  Hard SL audit + 30 AI debriefs/mo
                </span>
              </div>
            </div>
          </>
        )}

        {activeTab === "mt5-sync" && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs font-medium text-[#F8FAFC]">
                  MT4 / MT5 Read-Only Sync
                </div>
                <div className="text-[11px] text-[#9CA3AF]">
                  Connect without exposing live trading credentials
                </div>
              </div>
              <div className="flex items-center gap-1" role="group" aria-label="MT5 sync method">
                {MT5_SYNC_MODES.map((mode, idx) => (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => setSyncModeIdx(idx)}
                    aria-pressed={syncModeIdx === idx}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition-colors duration-150 ${
                      syncModeIdx === idx
                        ? "fi-btn-gold bg-[#D4AF37] text-[#05070B]"
                        : "border border-white/[0.12] bg-[#0B101B] text-[#D1D5DB] hover:border-[#D4AF37]/45 [[data-theme=pearl]_&]:border-slate-300"
                    }`}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="divide-y divide-white/[0.06] border-t border-white/[0.06] text-xs [[data-theme=pearl]_&]:divide-slate-200 [[data-theme=pearl]_&]:border-slate-200">
              <div className="flex items-center justify-between gap-3 py-2">
                <span className="text-[#9CA3AF]">Connection mode</span>
                <span className="text-right font-medium text-[#F8FAFC]">{activeSync.scope}</span>
              </div>
              <div className="flex items-center justify-between gap-3 py-2">
                <span className="text-[#9CA3AF]">Custody &amp; orders</span>
                <span className="text-right font-medium text-emerald-300 [[data-theme=pearl]_&]:text-[#065F46]">
                  {activeSync.execution}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3 pt-2">
                <span className="text-[#9CA3AF]">Captured telemetry</span>
                <span className="text-right font-medium text-[#38BDF8] [[data-theme=pearl]_&]:text-[#075985]">
                  {activeSync.fields}
                </span>
              </div>
            </div>
          </>
        )}

        {activeTab === "prop-guard" && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs font-medium text-[#F8FAFC]">
                  Prop Drawdown Guardrail
                </div>
                <div className="text-[11px] text-[#9CA3AF]">
                  Automated risk rules across synced executions
                </div>
              </div>
              <div className="flex items-center gap-1" role="group" aria-label="Prop guard rule">
                {PROP_GUARD_RULES.map((rule, idx) => (
                  <button
                    key={rule.id}
                    type="button"
                    onClick={() => setGuardRuleIdx(idx)}
                    aria-pressed={guardRuleIdx === idx}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition-colors duration-150 ${
                      guardRuleIdx === idx
                        ? "fi-btn-gold bg-[#D4AF37] text-[#05070B]"
                        : "border border-white/[0.12] bg-[#0B101B] text-[#D1D5DB] hover:border-[#D4AF37]/45 [[data-theme=pearl]_&]:border-slate-300"
                    }`}
                  >
                    {rule.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="divide-y divide-white/[0.06] border-t border-white/[0.06] text-xs [[data-theme=pearl]_&]:divide-slate-200 [[data-theme=pearl]_&]:border-slate-200">
              <div className="flex items-center justify-between gap-3 py-2">
                <span className="text-[#9CA3AF]">Active threshold</span>
                <span className="text-right font-mono font-medium text-[#D4AF37] tabular-nums [[data-theme=pearl]_&]:text-[#684804]">
                  {activeGuard.threshold}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3 py-2">
                <span className="text-[#9CA3AF]">Protection rule</span>
                <span className="text-right font-medium text-[#F8FAFC]">{activeGuard.trigger}</span>
              </div>
              <div className="flex items-center justify-between gap-3 pt-2">
                <span className="text-[#9CA3AF]">Pre-entry check</span>
                <span className="text-right font-medium text-emerald-300 [[data-theme=pearl]_&]:text-[#065F46]">
                  {activeGuard.gate}
                </span>
              </div>
            </div>
          </>
        )}
      </div>
        </>
      )}

      {/* Clean Conversion CTAs */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <Link
          to="/journal"
          className="fi-btn-gold inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[#D4AF37] px-4 text-xs font-semibold text-[#05070B] transition-colors duration-150 hover:bg-[#E6C25A]"
        >
          <span className="text-[#05070B]">Open Tradebook Pro</span>
          <ArrowRight className="h-4 w-4 text-[#05070B]" strokeWidth={1.5} aria-hidden="true" />
        </Link>
        <Link
          to="/pricing"
          className="inline-flex h-10 items-center justify-center rounded-xl border border-white/[0.14] bg-[#05070B] px-4 text-xs font-semibold text-[#F8FAFC] transition-colors duration-150 hover:border-[#D4AF37]/50 [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:hover:bg-slate-100"
        >
          {isProMember ? "Pro Pass Active · View Plan" : "Start Pro Pass ($10/30d)"}
        </Link>
      </div>
    </div>
  );
};
