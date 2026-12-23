import React from "react";
import { Link } from "react-router-dom";
import { PageMeta } from "../components/site/PageMeta";
import { ResearchStudioWorkspace } from "../features/research/ResearchStudio";

// Local-only research. No account imports, trading API, premium or server capabilities.
export const ResearchStudio: React.FC = () => (
  <div className="mx-auto max-w-[1440px] pb-16 text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
    <PageMeta title="Research Studio | IFXTrades" description="Replay historical candles and compare strategies in your browser." path="/algorithms/studio" robots="noindex,nofollow" />
    <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-3 px-4 pt-5 text-sm sm:px-6 lg:px-10">
      <Link to="/algorithms" className="font-semibold text-[#E6C25A] hover:underline [[data-theme=pearl]_&]:text-[#7C5806]">Algorithms</Link>
      <span aria-hidden="true">/</span> Research Studio
    </nav>
    <ResearchStudioWorkspace allowVela />
    <div className="px-4 text-xs sm:px-6 lg:px-10"><details><summary className="cursor-pointer py-2">About the charts</summary><a href="/studio-notices.txt" target="_blank" rel="noopener noreferrer" className="underline">Chart credits and licenses</a></details></div>
  </div>
);
