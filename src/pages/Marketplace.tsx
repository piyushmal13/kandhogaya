import React, { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { motion, AnimatePresence } from "motion/react";
import {
  Search,
  ShieldCheck,
  ShieldAlert,
  Cpu,
  TrendingUp,
  Lock,
  ExternalLink,
  ArrowRight,
  Server,
  Zap,
  CheckCircle2,
  Gift,
  Building,
  HelpCircle,
  Filter
} from "lucide-react";
import { PageMeta } from "../components/site/PageMeta";
import { MarketplaceGrid } from "../components/institutional/MarketplaceGrid";
import { AlgoDetailModal } from "../components/algorithms/AlgoDetailModal";
import { productService } from "../services/productService";
import { useAuth } from "../contexts/AuthContext";
import { useToast } from "../contexts/ToastContext";
import { useNavigate } from "react-router-dom";
import { Product } from "../types";
import { CustomStrategyTerminal } from "../components/institutional/CustomStrategyTerminal";
import { supabase } from "../lib/supabase";
import { MarketplaceProduct } from "../components/institutional/MarketplaceGrid";
import { useCart } from "../contexts/CartContext";

// Structured Vetted Broker Partner Specifications
interface VettedBroker {
  id: string;
  name: string;
  logo: string;
  licenses: string[];
  spreads: string;
  commission: string;
  colocation: string;
  platforms: string[];
  depositMethods: string[];
  partnerPerk: string;
  affiliateUrl: string;
  bestFor: string;
  minDeposit: string;
  featured?: boolean;
}

const VETTED_BROKERS: VettedBroker[] = [];

export const Marketplace: React.FC = () => {
  const [activeTab, setActiveTab] = useState<"brokers" | "algos">("brokers");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [activeCategory, setActiveCategory] = useState("all");
  const [filterRegion, setFilterRegion] = useState<string>("all");

  const { user } = useAuth();
  const { info, success } = useToast();
  const navigate = useNavigate();
  const { addToCart } = useCart();
  const [affiliateCode, setAffiliateCode] = useState<string | null>(null);

  const { data: products = [], isLoading: isProductsLoading } = useQuery({
    queryKey: ["marketplace_products"],
    queryFn: () => productService.getProducts(),
    staleTime: 300000,
  });

  const { data: reviews = [] } = useQuery({
    queryKey: ["marketplace_reviews"],
    queryFn: () => productService.getReviews(),
    staleTime: 300000,
  });

  // Fetch or dynamically generate on-the-fly affiliate code
  useEffect(() => {
    if (user?.id) {
      const fetchAffiliateCode = async () => {
        try {
          const { data, error } = await supabase
            .from("affiliate_codes")
            .select("code")
            .eq("user_id", user.id)
            .maybeSingle();

          if (error) throw error;
          if (data) setAffiliateCode(data.code);
        } catch (err) {
          console.warn("[CRM] Failed to fetch affiliate code on mount:", err);
        }
      };
      fetchAffiliateCode();
    }
  }, [user]);

  // Handle URL query hydration
  useEffect(() => {
    const urlParams = new URLSearchParams(globalThis.location.search);
    const query = urlParams.get("q") || urlParams.get("search");
    if (query) setSearchQuery(query);

    const tab = urlParams.get("tab");
    if (tab === "algos" || tab === "algorithms") {
      setActiveTab("algos");
    }
  }, []);

  const handleShare = async (algo: MarketplaceProduct) => {
    try {
      let code = affiliateCode;
      if (user && !code) {
        info("Generating your unique partner referral ID...");
        const { data, error } = await supabase.rpc("generate_affiliate_code", { user_id: user.id });
        if (error) throw error;
        if (data) {
          code = data;
          setAffiliateCode(data);
        }
      }

      const shareUrl = code
        ? `${globalThis.location.origin}/marketplace?tab=algos&ref=${code}&product=${algo.id}`
        : `${globalThis.location.origin}/marketplace?tab=algos&product=${algo.id}`;

      await navigator.clipboard.writeText(shareUrl);
      if (user) success("Referral link copied! Earn commissions on shares.");
      else info("Standard product link copied! Log in to earn affiliate commissions.");
    } catch {
      const shareUrl = `${globalThis.location.origin}/marketplace?tab=algos&product=${algo.id}`;
      navigator.clipboard.writeText(shareUrl);
      info("Standard product link copied.");
    }
  };

  const handleSubscribe = async (algo: Product, plan: string) => {
    if (!user) {
      info("Authentication required for execution deployment.");
      navigate("/login");
      return;
    }

    const priceMap: Record<string, number> = {
      Monthly: algo.price,
      Quarterly: algo.long_plan_offers?.find((o) => o.duration === "Quarterly")?.price || algo.price * 3 * 0.8,
      Yearly: algo.long_plan_offers?.find((o) => o.duration === "Yearly")?.price || algo.price * 12 * 0.7,
      Lifetime: algo.long_plan_offers?.find((o) => o.duration === "Lifetime")?.price || algo.price * 50,
    };

    const amount = priceMap[plan] || algo.price;

    addToCart({
      id: `${algo.id}-${plan}`,
      productId: algo.id,
      name: algo.name,
      plan: plan,
      price: amount,
      image_url: algo.image_url,
      download_url: algo.metadata?.download_url,
    });

    setSelectedProduct(null);
    success(`${algo.name} added to your bag.`);
  };

  const filteredBrokers = VETTED_BROKERS.filter((b) => {
    const matchesSearch =
      b.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      b.bestFor.toLowerCase().includes(searchQuery.toLowerCase()) ||
      b.licenses.some((l) => l.toLowerCase().includes(searchQuery.toLowerCase()));
    return matchesSearch;
  });

  const filteredProducts = products.filter((p: Product) => {
    const nameStr = p.name || "";
    const descStr = p.description || "";
    const matchesSearch =
      nameStr.toLowerCase().includes(searchQuery.toLowerCase()) ||
      descStr.toLowerCase().includes(searchQuery.toLowerCase());
    const cat = p.category || (p as any).type || "algorithm";
    const matchesCategory =
      activeCategory === "all" ||
      (activeCategory === "course" && (cat === "course" || cat === "education")) ||
      (activeCategory === "algorithm" && (cat === "algorithm" || cat === "trading_system")) ||
      cat === activeCategory;
    return matchesSearch && matchesCategory;
  });

  return (
    <main className="min-h-screen bg-[#0B0D10] text-[#F5F2EB] selection:bg-[#C6A85A]/30 pt-28 pb-24 md:pt-36 md:pb-32 px-4 sm:px-6 relative overflow-hidden">
      <PageMeta
        title="Trading software and provider due diligence | IFXTrades"
        description="Explore software listings and a provider due-diligence checklist. Broker terms, regulatory status, fees, account availability and third-party relationships must be confirmed directly with each provider."
        path="/marketplace"
        keywords={[
          "broker due diligence",
          "third-party providers",
          "software listings",
          "trading software resources",
          "broker fee disclosure",
          "algorithmic trading software registry"
        ]}
      />

      {/* Atmospheric Background */}
      <div className="absolute inset-0 pointer-events-none" aria-hidden>
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-[1400px] h-[550px] bg-[radial-gradient(ellipse_at_top,rgba(198,168,90,0.06)_0%,transparent_70%)]" />
        <div className="absolute top-1/2 right-0 w-[500px] h-[400px] bg-[radial-gradient(ellipse_at_center,rgba(15,20,29,0.8),transparent_70%)]" />
      </div>

      <div className="max-w-7xl mx-auto relative z-10 space-y-12 sm:space-y-16">
        
        {/* Header Block */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8 border-b border-white/[0.06] pb-10">
          <div className="space-y-4 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-[#C6A85A]/30 bg-[#C6A85A]/10 text-[#C6A85A] text-[10px] font-black uppercase tracking-[0.25em]">
              <ShieldCheck className="w-3.5 h-3.5" />
              Software listings and provider information
            </div>

            <h1 className="text-3xl sm:text-5xl lg:text-6xl font-black text-[#F5F2EB] uppercase tracking-tight leading-[1.05]">
              Trading software <br />
              <span className="italic font-serif text-[#C6A85A]">and provider review.</span>
            </h1>

            <p className="text-xs sm:text-sm text-[#8A9AAB] leading-relaxed font-normal">
              Review software information and complete provider due diligence before opening an account. Regulatory status, legal entity, fees, spreads, leverage, funding methods, platform support and commercial terms should be verified directly with the provider.
            </p>
          </div>

          {/* Search + View Toggles */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4">
            <div className="relative">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30" />
              <input
                type="text"
                placeholder={activeTab === "brokers" ? "Search provider information..." : "Search software listing..."}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full sm:w-64 bg-[#0F141D] border border-white/10 rounded-xl py-3 pl-11 pr-4 text-xs text-[#F5F2EB] placeholder:text-white/20 focus:outline-none focus:border-[#C6A85A]"
              />
            </div>

            {/* Primary Tab Switcher */}
            <div className="flex p-1 rounded-xl bg-[#0F141D] border border-white/10">
              <button
                type="button"
                onClick={() => setActiveTab("brokers")}
                className={`flex-1 sm:flex-none px-5 py-2.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all cursor-pointer ${
                  activeTab === "brokers"
                    ? "bg-[#C6A85A] text-[#0B0D10] shadow-md shadow-[#C6A85A]/20"
                    : "text-white/40 hover:text-white"
                }`}
              >
                Broker information
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("algos")}
                className={`flex-1 sm:flex-none px-5 py-2.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all cursor-pointer ${
                  activeTab === "algos"
                    ? "bg-[#C6A85A] text-[#0B0D10] shadow-md shadow-[#C6A85A]/20"
                    : "text-white/40 hover:text-white"
                }`}
              >
                Algo Systems ({products.length})
              </button>
            </div>
          </div>
        </div>

        {/* Permanent Non-Broker Compliance Banner */}
        <div className="p-4 rounded-2xl border border-white/10 bg-[#0F141D]/90 backdrop-blur-md flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-[#C6A85A]/10 border border-[#C6A85A]/20 flex items-center justify-center text-[#C6A85A] shrink-0">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div>
              <div className="text-[10px] font-black uppercase tracking-widest text-[#F5F2EB]">
                Third-party provider notice
              </div>
              <div className="text-[9px] text-[#8A9AAB] leading-snug">
                This page is not a regulatory verification or endorsement. Confirm the provider legal entity, regulator register entry, permitted services, fees, risks and account terms independently before opening or funding an account.
              </div>
            </div>
          </div>
          <a
            href="#faq"
            className="text-[9px] font-black uppercase tracking-widest text-[#C6A85A] hover:underline shrink-0"
          >
            Provider due diligence →
          </a>
        </div>

        {/* ── TAB 1: BROKER INFORMATION ── */}
        {activeTab === "brokers" && (
          <div className="space-y-8">
            {filteredBrokers.length ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                {filteredBrokers.map((broker) => (
                  <article key={broker.id} className="rounded-3xl border border-white/[0.08] bg-[#0F141D] p-7">
                    <h3 className="text-xl font-semibold text-[#F5F2EB]">{broker.name}</h3>
                    <p className="text-sm text-[#8A9AAB] mt-2">{broker.bestFor}</p>
                    <p className="text-xs text-[#8A9AAB] mt-5">Provider details require independent verification.</p>
                    <a href={broker.affiliateUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 mt-5 text-xs text-[#C6A85A] hover:underline">Visit provider <ExternalLink className="w-3.5 h-3.5" /></a>
                  </article>
                ))}
              </div>
            ) : (
              <div className="ifx-panel p-8 sm:p-10">
                <p className="ifx-kicker mb-3">Provider listings</p>
                <h2 className="ifx-display text-3xl sm:text-4xl mb-4">No independently reviewed broker listings are currently published.</h2>
                <p className="text-sm leading-7 max-w-3xl" style={{ color: "var(--ifx-editorial-muted)" }}>
                  Earlier provider cards contained promotional fee, licence, spread, server-location and rebate details that are not backed by a current verification record in this public view. They have been withheld until each item can be checked against the provider's official legal documents and live account terms.
                </p>
              </div>
            )}

            <div id="faq" className="ifx-panel p-7 sm:p-9">
              <h3 className="ifx-display text-2xl sm:text-3xl mb-4">What to verify before choosing a provider</h3>
              <div className="grid md:grid-cols-3 gap-6 text-sm leading-7" style={{ color: "var(--ifx-editorial-muted)" }}>
                <div><h4 className="font-semibold text-[var(--ifx-editorial-ink)] mb-2">Legal entity and licence</h4><p>Check the exact contracting entity and its authorisation directly in the regulator's public register. Brand names alone are not sufficient.</p></div>
                <div><h4 className="font-semibold text-[var(--ifx-editorial-ink)] mb-2">Fees and execution</h4><p>Read the current account terms for spreads, commission, swaps, execution model, slippage, margin and withdrawal costs.</p></div>
                <div><h4 className="font-semibold text-[var(--ifx-editorial-ink)] mb-2">Conflicts and referrals</h4><p>Ask whether any referral, rebate, sponsorship or other commercial relationship exists and how it affects the recommendation.</p></div>
              </div>
              <p className="text-xs leading-6 mt-6" style={{ color: "var(--ifx-editorial-muted)" }}>No broker affiliation, fee arrangement, rebate or endorsement is represented by this page. Any future paid placement must be clearly disclosed.</p>
            </div>
          </div>
        )}

        {/* ── TAB 2: ALGORITHMIC SYSTEMS & MQL5 CATALOG ── */}
        {activeTab === "algos" && (
          <div className="space-y-12">
            {/* Category filter pills */}
            <div className="flex items-center gap-3">
              {[
                { id: "all", label: "All Algorithms" },
                { id: "algorithm", label: "Automated Systems" },
                { id: "course", label: "Desk Tools" },
              ].map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => setActiveCategory(cat.id)}
                  className={`px-5 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all cursor-pointer ${
                    activeCategory === cat.id
                      ? "bg-[#C6A85A] text-[#0B0D10]"
                      : "border border-white/10 bg-white/[0.02] text-white/50 hover:text-white"
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            {/* Grid */}
            <div className="relative min-h-[300px]">
              {isProductsLoading ? (
                <MarketplaceGrid products={[]} isLoading={true} />
              ) : filteredProducts.length > 0 ? (
                <MarketplaceGrid
                  products={filteredProducts.map((p: Product) => {
                    const cat = p.category || (p as any).type || "algorithm";
                    return {
                      id: p.id,
                      name: p.name || "Institutional Asset",
                      type: cat as any,
                      price: p.price || 0,
                      category: cat,
                      description: p.description,
                      isPremium: p.price > 1000,
                      performance: p.performance && [p.performance.win_rate, p.performance.monthly_return, (p.performance as any).sharpe_ratio].every(value => value !== null && value !== undefined && Number.isFinite(Number(value)))
                        ? {
                            winRate: Number(p.performance.win_rate),
                            monthlyReturn: Number(p.performance.monthly_return),
                            sharpe: Number((p.performance as any).sharpe_ratio),
                          }
                        : undefined,
                    };
                  })}
                  onSelect={(p) => {
                    const original = products.find((o) => o.id === p.id);
                    if (original) {
                      const productReviews = reviews.filter((r: any) => r.target_id === original.id);
                      
                      setSelectedProduct({
                        ...original,
                        reviews: productReviews,
                      });
                    }
                  }}
                  onShare={handleShare}
                />
              ) : (
                <div className="py-24 text-center border border-dashed border-white/10 rounded-3xl space-y-3">
                  <ShieldAlert className="w-8 h-8 text-white/20 mx-auto" />
                  <div className="text-sm font-bold text-white uppercase">No Algorithms Found</div>
                  <div className="text-xs text-[#8A9AAB]">Try clearing your search query.</div>
                </div>
              )}
            </div>

            {/* Custom Strategy Hub */}
            <CustomStrategyTerminal />
          </div>
        )}

      </div>

      {/* Product Detail Modal */}
      <AnimatePresence>
        {selectedProduct && (
          <AlgoDetailModal
            onClose={() => setSelectedProduct(null)}
            algo={selectedProduct}
            onSubscribe={handleSubscribe}
          />
        )}
      </AnimatePresence>
    </main>
  );
};
