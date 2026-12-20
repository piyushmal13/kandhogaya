import React from "react";
import { Link } from "react-router-dom";
import { PageMeta } from "../components/site/PageMeta";
import { useFlags } from "../hooks/useFlags";
import { ResearchStudioWorkspace } from "../features/research/ResearchStudio";

export const ResearchStudio: React.FC = () => {
  const { flags } = useFlags();

  if (!flags.research_studio) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center space-y-4">
        <PageMeta
          title="Research Studio Unavailable | IFXTrades"
          description="IFX Research Studio is currently disabled."
          path="/algorithms/studio"
          robots="noindex,nofollow"
        />
        <h1 className="text-2xl font-bold text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
          IFX Research Studio is Disabled
        </h1>
        <p className="text-sm text-[#94A3B8] [[data-theme=pearl]_&]:text-slate-600">
          This workspace is strictly gated by server and release controls until Phase B/C verification is approved.
        </p>
        <Link
          to="/algorithms"
          className="inline-flex h-10 items-center rounded-xl bg-[#D4AF37] px-5 text-xs font-semibold text-[#05070B]"
        >
          Return to Custom Algo Engineering
        </Link>
      </div>
    );
  }

  return (
    <>
      <PageMeta
        title="IFX Research Studio | IFXTrades"
        description="Isolated deterministic historical CSV backtesting workspace."
        path="/algorithms/studio"
        robots="noindex,nofollow"
      />
      <ResearchStudioWorkspace allowVela={flags.research_vela_chart === true} />
    </>
  );
};
