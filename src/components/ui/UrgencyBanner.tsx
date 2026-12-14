import { useEffect, useState } from "react";
import { motion, AnimatePresence, useReducedMotion } from "motion/react";
import { Zap, Clock, X, ArrowRight } from "lucide-react";
import { useFlag } from "../../hooks/useFlags";
import { bannerService, type Banner } from "../../services/bannerService";

/**
 * Institutional Alert Banner (v1.25)
 * Centrally managed via CRM `urgency` placement banners.
 */

export const UrgencyBanner = ({ leadId: _leadId }: { leadId?: string }) => {
  const bannerEnabled = useFlag('urgency_banner_active');
  const [banner, setBanner] = useState<Banner | null>(null);
  const [isVisible, setIsVisible] = useState(false);
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    if (!bannerEnabled) {
      setIsVisible(false);
      setBanner(null);
      return;
    }

    let mounted = true;
    bannerService.getRotatedBanner("urgency").then((activeBanner) => {
      if (!mounted) return;
      if (activeBanner && (activeBanner.description || activeBanner.title)) {
        setBanner(activeBanner);
        setIsVisible(true);
      } else {
        setBanner(null);
        setIsVisible(false);
      }
    });

    return () => {
      mounted = false;
    };
  }, [bannerEnabled]);

  const message = banner?.description || banner?.title || null;

  if (!bannerEnabled) return null;

  return (
    <AnimatePresence>
      {isVisible && message && (
        <motion.div
          role="status"
          aria-live="polite"
          initial={prefersReducedMotion ? false : { y: 100, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={prefersReducedMotion ? { opacity: 0 } : { y: 100, opacity: 0 }}
          transition={{ duration: prefersReducedMotion ? 0 : 0.25 }}
          className="fixed bottom-8 left-1/2 -translate-x-1/2 z-[100] w-full max-w-xl px-4"
        >
          <div className="relative p-6 rounded-[2rem] bg-[#0B101B]/95 backdrop-blur-xl border border-[#D4AF37]/30 shadow-2xl overflow-hidden group [[data-theme=pearl]_&]:bg-white/95 [[data-theme=pearl]_&]:border-[#0F172A]/15">
            <div className="relative flex items-center gap-5">
              <div className="w-12 h-12 rounded-2xl bg-[#D4AF37]/15 border border-[#D4AF37]/30 flex items-center justify-center text-[#D4AF37] shrink-0 [[data-theme=pearl]_&]:bg-[#9A6F0C]/10 [[data-theme=pearl]_&]:border-[#9A6F0C]/25 [[data-theme=pearl]_&]:text-[#7C5806]">
                <Zap className="w-6 h-6" aria-hidden="true" />
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-[11px] font-bold text-[#E6C25A] uppercase tracking-[0.16em] [[data-theme=pearl]_&]:text-[#7C5806]">
                    Institutional Alert
                  </span>
                  <Clock className="w-3.5 h-3.5 text-[#E6C25A] [[data-theme=pearl]_&]:text-[#7C5806]" aria-hidden="true" />
                </div>
                <p className="text-[#F8FAFC] text-sm font-semibold tracking-tight leading-snug [[data-theme=pearl]_&]:text-[#0F172A]">
                  {message}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setIsVisible(false)}
                aria-label="Dismiss institutional alert"
                className="w-10 h-10 rounded-xl hover:bg-white/10 flex items-center justify-center text-[#CBD5E1] hover:text-[#F8FAFC] transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:text-[#475569] [[data-theme=pearl]_&]:hover:bg-[#0F172A]/10 [[data-theme=pearl]_&]:hover:text-[#0F172A] [[data-theme=pearl]_&]:focus-visible:outline-[#9A6F0C]"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {!prefersReducedMotion && (
              <motion.div
                initial={{ width: "100%" }}
                animate={{ width: 0 }}
                transition={{ duration: 8, ease: "linear" }}
                className="absolute bottom-0 left-0 h-1 bg-[#D4AF37] [[data-theme=pearl]_&]:bg-[#9A6F0C]"
              />
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
