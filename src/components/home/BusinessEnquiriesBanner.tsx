import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Building2, Mail, PhoneCall, Sparkles } from "lucide-react";

export const BusinessEnquiriesBanner: React.FC = () => {
  return (
    <section className="relative bg-[#06080D] py-16 lg:py-20">
      <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-10">
        {/* High-Impact Metallic Champagne Gold Banner */}
        <div className="relative overflow-hidden rounded-3xl border border-[#D4AF37]/50 bg-gradient-to-r from-[#D4AF37] via-[#E6CA65] to-[#C5A030] p-8 shadow-[0_24px_80px_rgba(212,175,55,0.22)] md:p-12 lg:p-16">
          {/* Subtle geometric sheen pattern */}
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_90%_20%,rgba(255,255,255,0.25),transparent_40%)]" />

          <div className="relative flex flex-col justify-between gap-8 md:flex-row md:items-center">
            <div className="max-w-3xl">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#06080D]/20 bg-[#06080D]/10 px-3 py-1 font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-[#06080D]">
                <Building2 className="h-3.5 w-3.5" />
                BUSINESS ENQUIRIES
              </div>

              <h2 className="mt-4 text-3xl font-bold tracking-tight text-[#06080D] sm:text-4xl lg:text-5xl">
                Work with IFXTrades.
              </h2>

              <p className="mt-3 text-base font-medium leading-7 text-[#06080D]/80 sm:text-lg">
                Discuss your platform, acquisition or partner operations with our institutional desk.
              </p>
            </div>

            <div className="flex shrink-0 flex-col gap-3 sm:flex-row">
              <Link
                to="/contact"
                className="inline-flex items-center justify-center gap-3 rounded-xl bg-[#06080D] px-8 py-5 font-mono text-xs font-bold uppercase tracking-wider text-[#D4AF37] shadow-xl transition-all duration-300 hover:bg-[#121824] hover:text-white"
              >
                <span>Contact IFXTrades</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
