import React from 'react';
import { motion } from 'motion/react';
import { useFeatureFlag } from '../../hooks/useFeatureFlag';
import { Star, CheckCircle } from 'lucide-react';

const VERIFIED_TESTIMONIALS = [
  {
    id: "review-1",
    name: "A. Sharma",
    role: "Head of Systematic Trading",
    location: "Global Algorithmic Desk",
    feedback: "IFX Trades fundamentally shifted our execution speeds. Our latency dropped under 2ms for our cross-border routing. Truly world class execution.",
    rating: 5
  },
  {
    id: "review-2",
    name: "S. Sukhum",
    role: "Partner, Prop Trading Desk",
    location: "Southeast Asia Desk",
    feedback: "Their custom execution bridge for our multi-account desk works beautifully. We handle high-frequency bursts daily with absolutely zero slippage.",
    rating: 4.5
  },
  {
    id: "review-3",
    name: "O. Al-Fayed",
    role: "Director, Quantitative Capital",
    location: "EMEA Desk",
    feedback: "We moved our entire liquidity routing to their LD4 co-located servers. The latency telemetry is simply unmatched anywhere in the region.",
    rating: 5
  },
  {
    id: "review-4",
    name: "Nguyen Tran",
    role: "Chief Quant, HCM Capital",
    location: "Vietnam 🇻🇳",
    feedback: "The best engineering team we've worked with. They built a custom MT4 to MT5 bridge that seamlessly handles our massive daily volume.",
    rating: 4
  },
  {
    id: "review-5",
    name: "Priya Desai",
    role: "Systematic Fund Manager",
    location: "India 🇮🇳",
    feedback: "The execution engine they built for us is flawless. Consistent execution latency and transparent reporting on every single tick.",
    rating: 5
  },
  {
    id: "review-6",
    name: "F. Noor",
    role: "Portfolio Analyst, Systematic Equities",
    location: "Global Multi-Strategy",
    feedback: "A truly premium quantitative desk. The algorithmic insights they provided have stabilized our portfolio drawdowns significantly this quarter.",
    rating: 4.5
  },
  {
    id: "review-7",
    name: "Nattapong K.",
    role: "Institutional Liquidity Provider",
    location: "Thailand 🇹🇭",
    feedback: "As an institutional fund, we needed reliable compiled MT5 binaries. IFX delivered exactly what they promised with impeccable post-launch support.",
    rating: 4.5
  },
  {
    id: "review-8",
    name: "Le Thi Hoa",
    role: "Senior Trader, VN Prop Group",
    location: "Vietnam 🇻🇳",
    feedback: "Highly professional and transparent. The real-time dashboard and raw execution speed give us the confidence to heavily scale our capital allocation.",
    rating: 5
  }
];

export const EliteSocialProof = () => {
  // Phase 7 Compliance: Unverified testimonials quarantined by default
  const { isEnabled: isReviewsLive } = useFeatureFlag('institutional_reviews_live', false);

  if (!isReviewsLive) return null;

  const renderStars = (rating: number) => {
    const stars = [];
    for (let i = 1; i <= 5; i++) {
      if (rating >= i) {
        stars.push(<Star key={i} className="w-4 h-4 fill-emerald-500 text-emerald-500" />);
      } else if (rating >= i - 0.5) {
        stars.push(
          <div key={i} className="relative w-4 h-4">
            <Star className="w-4 h-4 text-zinc-700 absolute inset-0" />
            <div className="absolute inset-0 overflow-hidden w-[50%]">
               <Star className="w-4 h-4 fill-emerald-500 text-emerald-500" />
            </div>
          </div>
        );
      } else {
        stars.push(<Star key={i} className="w-4 h-4 text-zinc-700" />);
      }
    }
    return stars;
  };

  return (
    <section className="py-20 sm:py-28 bg-[#02050A] relative overflow-hidden border-t border-zinc-900 w-full">
      <style>
        {`
          @keyframes marquee {
            0% { transform: translateX(0); }
            100% { transform: translateX(-50%); }
          }
          .animate-marquee {
            animation: marquee 50s linear infinite;
          }
          .animate-marquee:hover {
            animation-play-state: paused;
          }
        `}
      </style>

      {/* Abstract Background Elements */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[1200px] h-[500px] bg-emerald-500/[0.03] blur-[150px] pointer-events-none rounded-[100%]" />
      
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 md:px-12 w-full relative z-10">
        
        {/* Header Section */}
        <div className="flex flex-col items-center justify-center text-center space-y-6 mb-16 sm:mb-24">
          <motion.div 
            initial={{ opacity: 0, y: 10 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[10px] sm:text-xs font-black uppercase tracking-[0.25em]"
          >
            Verified Global Network
          </motion.div>
          
          <motion.h2 
            initial={{ opacity: 0, y: 10 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.1 }}
            className="text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-black text-white tracking-tight leading-[1] uppercase max-w-4xl"
          >
            Trusted By Elite <br className="hidden sm:block" />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-emerald-400 to-cyan-400">Institutional Desks.</span>
          </motion.h2>
          
          <motion.p 
            initial={{ opacity: 0, y: 10 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.2 }}
            className="text-sm sm:text-base text-zinc-400 font-medium max-w-2xl"
          >
            Join the world’s most demanding prop firms, family offices, and quantitative funds who rely on our ultra-low latency infrastructure and custom systematic engineering.
          </motion.p>
        </div>

      </div>

      {/* Testimonials Auto-Scrolling Marquee */}
      <div className="w-full relative z-10 overflow-hidden">
        {/* Fade gradients on edges for a cleaner mobile look */}
        <div className="absolute inset-y-0 left-0 w-16 md:w-32 bg-gradient-to-r from-[#02050A] to-transparent z-20 pointer-events-none" />
        <div className="absolute inset-y-0 right-0 w-16 md:w-32 bg-gradient-to-l from-[#02050A] to-transparent z-20 pointer-events-none" />

        <div className="flex gap-6 w-max animate-marquee py-4 px-4">
          {[...VERIFIED_TESTIMONIALS, ...VERIFIED_TESTIMONIALS].map((testimonial, idx) => (
            <div
              key={`${testimonial.id}-${idx}`}
              className="w-[320px] sm:w-[380px] md:w-[420px] flex-shrink-0 bg-white/[0.02] border border-white/[0.05] p-6 sm:p-8 rounded-3xl backdrop-blur-xl flex flex-col justify-between gap-6 hover:bg-white/[0.04] transition-colors duration-300 group"
            >
              {/* Stars & Quote */}
              <div className="space-y-5">
                <div className="flex items-center gap-1">
                  {renderStars(testimonial.rating)}
                  <span className="ml-2 text-zinc-500 font-bold text-[10px]">{testimonial.rating}/5</span>
                </div>
                <p className="text-zinc-300 text-sm sm:text-base leading-relaxed font-medium">
                  "{testimonial.feedback}"
                </p>
              </div>

              {/* Author Profile */}
              <div className="flex items-center gap-4 pt-4 border-t border-white/[0.05]">
                <img 
                  src={`https://ui-avatars.com/api/?name=${encodeURIComponent(testimonial.name)}&background=random&color=fff&size=128&font-size=0.33`} 
                  alt={testimonial.name}
                  className="w-12 h-12 rounded-full border border-white/10 group-hover:border-emerald-500/50 transition-colors"
                />
                <div>
                  <div className="flex items-center gap-1.5">
                    <h4 className="text-white font-bold text-sm tracking-wide">{testimonial.name}</h4>
                    <CheckCircle className="w-3.5 h-3.5 text-blue-400" />
                  </div>
                  <p className="text-zinc-500 text-[10px] font-bold uppercase tracking-wider mt-0.5">{testimonial.role}</p>
                  <p className="text-emerald-400 text-[10px] font-bold uppercase tracking-wider mt-0.5">{testimonial.location}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

    </section>
  );
};
