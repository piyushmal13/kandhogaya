import React from 'react';
import { motion } from 'motion/react';
import { Activity, Lock, Share2, Code } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useFeatureFlag } from '@/hooks/useFeatureFlag';
import { Button } from '../ui/Button';

// ── TYPES ──
export interface MarketplaceProduct {
  id: string;
  name: string;
  type: 'algorithm' | 'course';
  price: number;
  isPremium?: boolean;
  performance?: {
    winRate?: number;
    sharpe?: number;
    monthlyReturn?: number;
  };
  imageUrl?: string;
  category?: string;
  description?: string;
}

interface MarketplaceGridProps {
  products: MarketplaceProduct[];
  isLoading?: boolean;
  onSelect?: (product: MarketplaceProduct) => void;
  onShare?: (product: MarketplaceProduct) => void;
}

// ── COMPONENTS ──

const SkeletonCard = () => (
  <div className="relative overflow-hidden rounded-[2.5rem] bg-white/5 border border-white/10 aspect-[4/5] p-8 space-y-6">
    <div className="h-4 w-1/4 bg-white/10 rounded-full animate-pulse" />
    <div className="h-12 w-3/4 bg-white/10 rounded-xl animate-pulse" />
    <div className="h-40 w-full bg-white/10 rounded-2xl animate-pulse" />
    <div className="space-y-3">
      <div className="h-4 w-full bg-white/10 rounded-full animate-pulse" />
      <div className="h-4 w-2/3 bg-white/10 rounded-full animate-pulse" />
    </div>
    <div className="absolute bottom-8 left-8 right-8 h-12 bg-white/10 rounded-2xl animate-pulse" />
  </div>
);

const LiveIndicator = () => (
  <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20">
    <span className="relative flex h-2 w-2">
      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
      <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
    </span>
    <span className="text-[10px] font-bold text-emerald-400 uppercase tracking-widest font-mono">Demo Environment</span>
  </div>
);

export const MarketplaceGrid: React.FC<MarketplaceGridProps> = ({ products, isLoading, onSelect, onShare }) => {
  const { isEnabled: showPremiumBadges } = useFeatureFlag('show_premium_badges', true);

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
        {[1, 2, 3, 4, 5, 6].map((id) => (
          <SkeletonCard key={`skel-asset-${id}`} />
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-10">
      {products.map((product, index) => {
        const isFeatured = index === 0 && products.length > 2;

        return (
        <motion.article
          key={product.id}
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 1, delay: index * 0.1, ease: [0.16, 1, 0.3, 1] }}
          className={cn("group relative perspective-deep", isFeatured ? "md:col-span-2 lg:col-span-3" : "")}
        >
          {/* Card Container - 3D Tilt Wrapper */}
          <motion.div 
            whileHover={{ rotateX: -2, rotateY: 5, scale: 1.02 }}
            className={cn(
              "relative h-full overflow-hidden rounded-[2rem] sm:rounded-[3.5rem] bg-black/40 backdrop-blur-3xl border border-white/5 transition-all duration-700 preserve-3d",
              "hover:border-emerald-500/20 shadow-2xl",
              "flex flex-col p-5 sm:p-12 z-10"
            )}
          >
            {/* Asset Shimmer Overlay */}
            <div className="absolute inset-0 opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity duration-700">
               <div className="absolute inset-0 bg-gradient-to-tr from-transparent via-white/[0.03] to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-1000 ease-in-out" />
            </div>

            {/* Header: Meta & Status */}
            <div className="flex justify-between items-start mb-6 sm:mb-12">
              <div className="space-y-4">
                <div className="inline-flex items-center gap-3 px-3 py-1 rounded-full bg-white/5 border border-white/10 shrink-0">
                   <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                   <span className="text-[8px] sm:text-[9px] font-black text-white/40 uppercase tracking-[0.2em] font-mono whitespace-nowrap">
                      {(() => {
                        const cat = product.category || product.type;
                        if (!cat) return 'System Asset';
                        const c = cat.toLowerCase();
                        if (c === 'algorithm' || c === 'trading_system' || c === 'trading_systems') return 'Trading System';
                        if (c === 'course' || c === 'education') return 'Education';
                        if (c === 'signals') return 'Macro Signals';
                        return cat.toUpperCase();
                      })()}
                   </span>
                </div>
                {product.type === 'algorithm' && (
                  <div className="flex items-center gap-2 text-[9px] sm:text-[10px] font-black text-emerald-400 uppercase tracking-widest font-mono">
                    <Activity className="w-3 h-3" />
                    Catalog listing · Not independently audited
                  </div>
                )}
                {product.category === 'course' && (
                  <div className="flex items-center gap-2 text-[9px] sm:text-[10px] font-black text-blue-400 uppercase tracking-widest font-mono">
                    <Code className="w-3 h-3" />
                    Education listing
                  </div>
                )}
              </div>
              
              {showPremiumBadges && product.isPremium && (
                <div className="flex items-center gap-2 px-3 py-1.5 sm:px-4 sm:py-2 rounded-full bg-amber-500/10 border border-amber-500/20 shadow-[0_0_20px_rgba(245,158,11,0.1)]">
                  <Lock className="w-3 sm:w-3.5 h-3 sm:h-3.5 text-amber-500" />
                  <span className="text-[8px] sm:text-[9px] md:text-[10px] font-black text-amber-500 uppercase tracking-[0.1em]">Elite Tier</span>
                </div>
              )}
            </div>

            {/* Asset Content */}
            <div className="flex-1 space-y-4 sm:space-y-6">
              <h3 className={cn("font-black text-white leading-none uppercase tracking-tighter group-hover:text-emerald-400 transition-colors", isFeatured ? "text-4xl sm:text-6xl md:text-7xl" : "text-2xl sm:text-4xl")}>
                {product.name}
              </h3>
              
              <p className={cn("text-white/40 leading-relaxed font-medium", isFeatured ? "text-sm sm:text-lg max-w-2xl" : "text-xs sm:text-base line-clamp-3")}>
                {product.description || "Description not supplied by the publisher."}
              </p>

              {/* Publisher-supplied performance information; missing values remain absent. */}
              {product.type === 'algorithm' && product.performance && (
                <div className="grid grid-cols-2 gap-4 border-y border-white/10 bg-white/[0.02] px-4 py-5 sm:gap-6 sm:px-6">
                  {typeof product.performance.winRate === "number" && Number.isFinite(product.performance.winRate) && (
                    <div className="space-y-1">
                      <span className="text-[8px] sm:text-[10px] font-semibold text-zinc-400 uppercase tracking-wider">Reported win rate</span>
                      <div className="text-xl font-semibold text-white font-mono sm:text-3xl">{product.performance.winRate.toFixed(1)}%</div>
                    </div>
                  )}
                  {typeof product.performance.monthlyReturn === "number" && Number.isFinite(product.performance.monthlyReturn) && (
                    <div className="space-y-1">
                      <span className="text-[8px] sm:text-[10px] font-semibold text-zinc-400 uppercase tracking-wider">Reported monthly return</span>
                      <div className="text-xl font-semibold text-white font-mono sm:text-3xl">{product.performance.monthlyReturn.toFixed(1)}%</div>
                    </div>
                  )}
                  {typeof product.performance.sharpe === "number" && Number.isFinite(product.performance.sharpe) && (
                    <div className="space-y-1">
                      <span className="text-[8px] sm:text-[10px] font-semibold text-zinc-400 uppercase tracking-wider">Reported Sharpe ratio</span>
                      <div className="text-xl font-semibold text-white font-mono sm:text-3xl">{product.performance.sharpe.toFixed(2)}</div>
                    </div>
                  )}
                  <p className="col-span-2 text-[9px] leading-4 text-white/45">Publisher-supplied figures. Verification status, sample period, methodology and live-account evidence must be checked independently.</p>
                </div>
              )}
            </div>

            {/* Deployment Action */}
            <div className="mt-6 sm:mt-12 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 sm:gap-6">
              <div className="flex flex-col">
                <span className="text-[8px] sm:text-[9px] font-semibold text-white/45 uppercase tracking-widest mb-1 sm:mb-2">Listed price</span>
                <div className="flex items-baseline gap-1.5">
                  <span className="text-lg font-black text-emerald-500">$</span>
                  <span className="text-2xl sm:text-4xl font-black text-white tracking-tighter">
                    {product.price}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-3 w-full sm:w-auto">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onShare?.(product);
                  }}
                  className="p-3.5 sm:p-5 rounded-xl sm:rounded-2xl bg-white/5 border border-white/10 hover:border-emerald-500/30 hover:bg-emerald-500/10 text-white/60 hover:text-emerald-400 transition-all shrink-0 active:scale-95 flex items-center justify-center cursor-pointer"
                  title="Share product referral link"
                >
                  <Share2 className="w-4 h-4" />
                </button>

                <Button
                  variant="elite"
                  className="w-full sm:w-auto rounded-xl sm:rounded-2xl px-5 sm:px-10 py-3.5 sm:py-6 h-auto text-[11px] sm:text-[11px] font-black uppercase tracking-[0.2em] shadow-glow-emerald"
                  onClick={() => onSelect?.(product)}
                >
                  {product.category === 'course' ? 'View course details' : 'View system details'}
                </Button>
              </div>
            </div>
          </motion.div>

          {/* Ambient Perspective Glow */}
          <div className="absolute -inset-4 bg-emerald-500/10 blur-[100px] rounded-full opacity-0 group-hover:opacity-40 transition-all duration-1000 -z-10" />
        </motion.article>
        );
      })}
    </div>
  );
};
