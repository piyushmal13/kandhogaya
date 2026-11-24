import React from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, Building2 } from "lucide-react";

export const BusinessEnquiriesBanner: React.FC = () => (
  <section className="bg-[#090D13] py-16 sm:py-20">
    <div className="mx-auto max-w-[1280px] px-5 sm:px-8 lg:px-10">
      <div className="flex flex-col justify-between gap-8 rounded-2xl border border-[#D6B46A]/25 bg-[#111720] p-7 sm:p-10 lg:flex-row lg:items-center lg:p-12">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#D6B46A]"><Building2 className="h-4 w-4" /> Business enquiries</div>
          <h2 className="mt-4 text-3xl font-semibold tracking-tight text-white sm:text-4xl">Have a project to discuss?</h2>
          <p className="mt-3 text-sm leading-7 text-slate-400 sm:text-base">Tell us what your brokerage or financial business needs. We’ll start with the scope, requirements and a practical next step.</p>
        </div>
        <Link to="/contact" className="inline-flex min-h-12 shrink-0 items-center justify-center gap-3 rounded-lg bg-[#D6B46A] px-6 py-3.5 text-sm font-semibold text-[#111720] transition hover:bg-[#E6CA8B] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#D6B46A]">Contact IFXTrades <ArrowUpRight className="h-4 w-4" /></Link>
      </div>
    </div>
  </section>
);

export default BusinessEnquiriesBanner;
