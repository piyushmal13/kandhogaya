import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import {
  Calendar,
  Clock,
  BookOpen,
  ArrowRight,
  ShieldCheck,
  Sparkles,
  Download,
  CheckCircle2,
  Lock
} from "lucide-react";

export const ConversionSplitBanner: React.FC = () => {
  const [timeLeft, setTimeLeft] = useState({ days: 2, hours: 14, minutes: 45, seconds: 20 });

  useEffect(() => {
    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev.seconds > 0) return { ...prev, seconds: prev.seconds - 1 };
        if (prev.minutes > 0) return { ...prev, minutes: 59, seconds: 59 };
        if (prev.hours > 0) return { ...prev, hours: prev.hours - 1, minutes: 59, seconds: 59 };
        if (prev.days > 0) return { days: prev.days - 1, hours: 23, minutes: 59, seconds: 59 };
        return { days: 6, hours: 23, minutes: 59, seconds: 59 };
      });
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const format2 = (n: number) => n.toString().padStart(2, "0");

  return (
    <section className="py-24 bg-[#06080D] relative border-t border-white/[0.06]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-stretch">
          
          {/* Left Panel: Sunday Live Webinar Countdown Banner */}
          <div className="rounded-3xl border border-[#D4AF37]/35 bg-[#0D121D] p-8 sm:p-10 flex flex-col justify-between space-y-8 relative overflow-hidden shadow-2xl">
            <div className="absolute top-0 right-0 w-64 h-64 bg-[radial-gradient(circle_at_top_right,rgba(212,175,55,0.12),transparent_70%)] pointer-events-none" />
            
            <div className="space-y-6 relative z-10">
              <div className="flex items-center justify-between">
                <span className="px-3.5 py-1 rounded-full bg-[#D4AF37]/15 border border-[#D4AF37]/30 text-[#D4AF37] font-mono text-[9px] font-black uppercase tracking-widest">
                  Live Desk Broadcast • Every Sunday
                </span>
                <span className="flex items-center gap-1.5 text-xs font-mono font-bold text-[#10B981]">
                  <span className="w-2 h-2 rounded-full bg-[#10B981] animate-ping" />
                  Live Stream
                </span>
              </div>

              <div>
                <h3 className="text-2xl sm:text-3xl font-black text-[#F8FAFC] uppercase tracking-wide">
                  Sunday Live Market <br />
                  <span className="italic font-serif text-[#D4AF37]">Breakdown &amp; Setup Review.</span>
                </h3>
                <p className="text-xs sm:text-sm text-[#CBD5E1] mt-2 leading-relaxed font-normal">
                  Join our head quantitative analysts live as we map institutional order flow, preview high-impact central bank releases, and configure CHIMERA EA risk parameters for the upcoming trading week.
                </p>
              </div>

              {/* Countdown Digits */}
              <div className="grid grid-cols-4 gap-2.5 max-w-sm text-center font-mono">
                <div className="p-3 rounded-2xl bg-[#06080D] border border-white/10">
                  <div className="text-2xl sm:text-3xl font-black text-[#D4AF37]">{format2(timeLeft.days)}</div>
                  <div className="text-[8px] uppercase tracking-wider text-white/40 mt-1">Days</div>
                </div>
                <div className="p-3 rounded-2xl bg-[#06080D] border border-white/10">
                  <div className="text-2xl sm:text-3xl font-black text-[#F8FAFC]">{format2(timeLeft.hours)}</div>
                  <div className="text-[8px] uppercase tracking-wider text-white/40 mt-1">Hours</div>
                </div>
                <div className="p-3 rounded-2xl bg-[#06080D] border border-white/10">
                  <div className="text-2xl sm:text-3xl font-black text-[#F8FAFC]">{format2(timeLeft.minutes)}</div>
                  <div className="text-[8px] uppercase tracking-wider text-white/40 mt-1">Mins</div>
                </div>
                <div className="p-3 rounded-2xl bg-[#06080D] border border-white/10">
                  <div className="text-2xl sm:text-3xl font-black text-[#38BDF8]">{format2(timeLeft.seconds)}</div>
                  <div className="text-[8px] uppercase tracking-wider text-white/40 mt-1">Secs</div>
                </div>
              </div>

              <div className="flex items-center gap-4 text-xs text-white/50 pt-2 font-mono">
                <span>Free Community Access</span>
                <span>•</span>
                <span>Zoom / YouTube Live</span>
                <span>•</span>
                <span>Q&amp;A Included</span>
              </div>
            </div>

            <Link
              to="/academy"
              className="w-full inline-flex items-center justify-center gap-2.5 py-4 rounded-xl bg-[#D4AF37] hover:bg-[#e6c86e] text-[#06080D] font-black uppercase tracking-widest text-xs transition-all shadow-xl shadow-[#D4AF37]/25 cursor-pointer relative z-10"
            >
              <span>Reserve Free Webinar Seat</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          {/* Right Panel: $10 Survival Manual & App Showcase */}
          <div className="rounded-3xl border border-[#38BDF8]/30 bg-[#0D121D] p-8 sm:p-10 flex flex-col justify-between space-y-8 relative overflow-hidden shadow-2xl">
            <div className="absolute top-0 right-0 w-64 h-64 bg-[radial-gradient(circle_at_top_right,rgba(56,189,248,0.1),transparent_70%)] pointer-events-none" />

            <div className="space-y-6 relative z-10">
              <div className="flex items-center justify-between">
                <span className="px-3.5 py-1 rounded-full bg-[#38BDF8]/15 border border-[#38BDF8]/30 text-[#38BDF8] font-mono text-[9px] font-black uppercase tracking-widest">
                  Instant Digital Access • $10 Only
                </span>
                <span className="text-xs font-mono font-bold text-[#D4AF37]">
                  Instant Unlock
                </span>
              </div>

              <div>
                <h3 className="text-2xl sm:text-3xl font-black text-[#F8FAFC] uppercase tracking-wide">
                  Global Trader&apos;s <br />
                  <span className="italic font-serif text-[#38BDF8]">Survival Manual + App.</span>
                </h3>
                <p className="text-xs sm:text-sm text-[#CBD5E1] mt-2 leading-relaxed font-normal">
                  140+ pages of institutional FX risk parameters, non-Gaussian position sizing formulas, and full access to the IFX Private Economic Calendar Web App.
                </p>
              </div>

              {/* Package Included Highlights */}
              <div className="space-y-2.5 pt-2">
                {[
                  "140+ Page Institutional Field Guide (PDF + ePub)",
                  "Private Economic Calendar Web App License Key",
                  "MQL5 Event-Shield Script Source Snippets",
                  "Private Telegram VIP Institutional Broadcast Channel"
                ].map((feat, i) => (
                  <div key={i} className="flex items-center gap-2.5 text-xs text-[#F8FAFC]">
                    <CheckCircle2 className="w-4 h-4 text-[#38BDF8] shrink-0" />
                    <span>{feat}</span>
                  </div>
                ))}
              </div>

              {/* Price & Settlement Info */}
              <div className="flex items-baseline gap-3 pt-2">
                <span className="text-4xl font-black text-[#F8FAFC]">$10</span>
                <span className="text-xs text-white/40 uppercase font-mono">One-Time Perpetual Access</span>
                <span className="px-2 py-0.5 rounded bg-[#10B981]/15 text-[#10B981] text-[9px] font-mono font-bold">
                  Card / UPI / USDT (TRC20/BEP20)
                </span>
              </div>
            </div>

            <Link
              to="/academy#pass"
              className="w-full inline-flex items-center justify-center gap-2.5 py-4 rounded-xl border border-[#38BDF8]/40 bg-[#38BDF8]/15 hover:bg-[#38BDF8]/25 text-[#F8FAFC] font-black uppercase tracking-widest text-xs transition-all shadow-xl shadow-[#38BDF8]/20 cursor-pointer relative z-10"
            >
              <span>Get Instant Access ($10)</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

        </div>
      </div>
    </section>
  );
};
