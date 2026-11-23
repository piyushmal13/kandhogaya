import React, { useRef } from "react";
import { motion, useScroll, useTransform } from "motion/react";
import { ArrowRight, ShieldCheck } from "lucide-react";
import { Link } from "react-router-dom";
import { InstitutionalBackground } from "../animations/InstitutionalBackground";

const SNAP = [0.16, 1, 0.3, 1] as const;

export const HeroSection = () => {
  const sectionRef = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: sectionRef, offset: ["start start", "end start"] });
  const opacity = useTransform(scrollYProgress, [0, 0.5], [1, 0]);
  const y = useTransform(scrollYProgress, [0, 0.5], [0, 100]);
  const scale = useTransform(scrollYProgress, [0, 0.5], [1, 0.95]);

  return (
    <section
      ref={sectionRef}
      className="relative min-h-[90svh] bg-[#010203] text-white flex flex-col overflow-hidden"
    >
      <InstitutionalBackground />

      <motion.div
        style={{ opacity, y, scale }}
        className="relative z-10 w-full max-w-[1000px] mx-auto flex-1 flex flex-col items-center justify-center pt-32 sm:pt-40 pb-20 px-6 text-center"
      >
        {/* Professional Copy & CTA */}
        <div className="flex flex-col items-center relative z-20 w-full">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, ease: SNAP }}
            className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#D4AF37]/10 border border-[#D4AF37]/25 mb-8 backdrop-blur-md"
          >
            <ShieldCheck className="w-4 h-4 text-[#D4AF37]" />
            <span className="text-[10px] sm:text-xs font-bold uppercase tracking-widest text-[#D4AF37]">
              Market education and research
            </span>
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1, duration: 0.9, ease: SNAP }}
            className="text-4xl sm:text-5xl lg:text-[4rem] leading-[1.1] font-black tracking-tight mb-6 text-transparent bg-clip-text bg-gradient-to-r from-[#F8FAFC] via-[#D4AF37] to-[#F8FAFC]"
          >
            Master The Markets With <br />
            Institutional Intelligence
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2, duration: 0.8, ease: SNAP }}
            className="mb-10 max-w-2xl mx-auto text-[#8A9AAB] text-lg sm:text-xl font-medium leading-relaxed"
          >
            Explore market information, trading education, research and software resources. Review product scope, availability and risk before making decisions.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3, duration: 0.8, ease: SNAP }}
            className="flex flex-col sm:flex-row items-center justify-center gap-4 w-full sm:w-auto"
          >
            <Link
              to="/webinars"
              className="w-full sm:w-auto px-8 py-4 rounded-xl bg-[#D4AF37] text-[#06080D] hover:bg-[#E6C86E] hover:scale-[1.02] active:scale-[0.98] text-sm font-bold transition-all duration-300 flex items-center justify-center gap-2 shadow-[0_0_30px_rgba(212,175,55,0.22)]"
            >
              Explore Webinars <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/login"
              className="w-full sm:w-auto px-8 py-4 rounded-xl bg-white/[0.05] border border-white/10 text-white hover:bg-white/10 hover:border-white/20 hover:scale-[1.02] active:scale-[0.98] text-sm font-bold transition-all duration-300 flex items-center justify-center gap-2"
            >
              Access Portal
            </Link>
          </motion.div>

          <div className="mt-16 pt-8 border-t border-white/[0.05] max-w-3xl mx-auto grid sm:grid-cols-3 gap-6 text-left">
            {[
              { label: "Market information", value: "Source-aware" },
              { label: "Research and education", value: "Editorial resources" },
              { label: "Trading workflows", value: "Availability varies" }
            ].map((item) => (
              <div key={item.label} className="border-l border-white/15 pl-4">
                <div className="text-sm font-semibold text-white">{item.value}</div>
                <div className="text-[11px] text-[#8A9AAB] uppercase tracking-wider mt-1">{item.label}</div>
              </div>
            ))}
          </div>
        </div>


      </motion.div>
    </section>
  );
};
