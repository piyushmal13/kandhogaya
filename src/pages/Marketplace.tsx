import React, { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { motion, AnimatePresence } from "motion/react";
import {
  Search,
  ShieldCheck,
  ShieldAlert,
  ExternalLink,
  Building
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

// Independent provider directory. Current terms and local legal entities are not cached here.
interface BrokerDirectoryEntry {
  id: string;
  name: string;
  websiteUrl: string;
}

const BROKER_DIRECTORY: BrokerDirectoryEntry[] = [
  { id: "vantage", name: "Vantage Markets", websiteUrl: "https://www.vantagemarkets.com" },
  { id: "icmarkets", name: "IC Markets", websiteUrl: "https://www.icmarkets.com" },
  { id: "markets4you", name: "Markets4you", websiteUrl: "https://www.markets4you.com" },
  { id: "vtmarkets", name: "VT Markets", websiteUrl: "https://www.vtmarkets.com" },
  { id: "binance", name: "Binance", websiteUrl: "https://www.binance.com" },
  { id: "interactive-brokers", name: "Interactive Brokers", websiteUrl: "https://www.interactivebrokers.com" },
];

export const Marketplace: React.FC = () => {
  const [activeTab, setActiveTab] = useState<"brokers" | "algos">("brokers");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [activeCategory, setActiveCategory] = useState("all");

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

  const filteredBrokers = BROKER_DIRECTORY.filter((broker) =>
    broker.name.toLowerCase().includes(searchQuery.trim().toLowerCase())
  );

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
        title="Broker Directory & Algorithmic Registry | IFXTrades"
        description="Independent directory of third-party trading providers. Confirm current legal entities, regulation, fees, products and eligibility directly with each provider."
        path="/marketplace"
        keywords={[
          "broker directory",
          "third-party trading providers",
          "broker due diligence",
          "algorithmic trading software registry",
          "forex IB rebates",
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
              Pillar 04 · Execution Partners &amp; Software Registry
            </div>

            <h1 className="text-3xl sm:text-5xl lg:text-6xl font-black text-[#F5F2EB] uppercase tracking-tight leading-[1.05]">
              Broker Directory <br />
              <span className="italic font-serif text-[#C6A85A]">Providers &amp; Systems.</span>
            </h1>

            <p className="text-xs sm:text-sm text-[#8A9AAB] leading-relaxed font-normal">
              Explore external provider websites and algorithmic systems. Broker terms, legal entities, products, pricing and local eligibility are controlled by each provider and must be checked directly.
            </p>
          </div>

          {/* Search + View Toggles */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4">
            <div className="relative">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30" />
              <input
                type="text"
                placeholder={activeTab === "brokers" ? "Search provider..." : "Search algorithmic system..."}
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
                Broker Directory ({BROKER_DIRECTORY.length})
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

        {/* Third-party provider disclosure */}
        <div className="p-4 rounded-2xl border border-white/10 bg-[#0F141D]/90 backdrop-blur-md flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-[#C6A85A]/10 border border-[#C6A85A]/20 flex items-center justify-center text-[#C6A85A] shrink-0">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div>
              <div className="text-[10px] font-black uppercase tracking-widest text-[#F5F2EB]">
                Third-party provider disclosure
              </div>
              <div className="text-[9px] text-[#8A9AAB] leading-snug">
                Listings are informational and do not imply endorsement, verification, affiliation or an execution guarantee. IFXTrades does not hold client funds or operate the accounts shown here.
              </div>
            </div>
          </div>
          <a href="#faq" className="text-[9px] font-black uppercase tracking-widest text-[#C6A85A] hover:underline shrink-0">
            Provider due diligence →
          </a>
        </div>

        {/* ── TAB 1: INDEPENDENT BROKER DIRECTORY ── */}
        {activeTab === "brokers" && (
          <div className="space-y-8">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {filteredBrokers.map((broker) => (
                <motion.div
                  key={broker.id}
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="rounded-3xl border border-white/[0.08] bg-[#0F141D] p-7 flex flex-col justify-between hover:border-[#C6A85A]/40 transition-all duration-300 group shadow-2xl"
                >
                  <div className="space-y-6">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-[#8A9AAB] mb-2">
                          Independent provider listing
                        </p>
                        <h3 className="text-xl font-black text-[#F5F2EB] uppercase tracking-wide group-hover:text-[#C6A85A] transition-colors">
                          {broker.name}
                        </h3>
                      </div>
                      <div className="w-12 h-12 rounded-xl bg-[#0B0D10] border border-white/10 flex items-center justify-center p-2 shrink-0">
                        <Building className="w-6 h-6 text-[#C6A85A]" />
                      </div>
                    </div>

                    <div className="p-4 rounded-2xl bg-[#0B0D10]/80 border border-white/[0.04] space-y-2">
                      <div className="text-[10px] font-black uppercase tracking-wider text-[#C6A85A]">
                        Verify before account opening
                      </div>
                      <p className="text-[11px] text-[#8A9AAB] leading-relaxed">
                        Check the contracting legal entity, regulator registration, current spreads and commissions, funding rules, platform availability and local eligibility on the provider's own website.
                      </p>
                    </div>
                  </div>

                  <div className="pt-6 mt-6 border-t border-white/[0.05]">
                    <a
                      href={broker.websiteUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full inline-flex items-center justify-center gap-2 py-3.5 rounded-xl bg-[#C6A85A] hover:bg-[#d8b96a] text-[#0B0D10] text-xs font-black uppercase tracking-widest transition-all shadow-lg shadow-[#C6A85A]/20 cursor-pointer"
                    >
                      Visit provider website <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                    <div className="text-center text-[9px] text-white/30 uppercase tracking-widest font-mono mt-3">
                      External website · Provider terms apply
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>

            {filteredBrokers.length === 0 && (
              <div className="py-20 text-center border border-dashed border-white/10 rounded-3xl space-y-3">
                <Building className="w-8 h-8 text-white/20 mx-auto" />
                <div className="text-sm font-bold text-white uppercase">No providers match this search</div>
                <div className="text-xs text-[#8A9AAB]">Try another provider name.</div>
              </div>
            )}

            {/* Provider due-diligence checklist */}
            <div id="faq" className="mt-16 rounded-3xl border border-white/[0.08] bg-[#0F141D] p-8 sm:p-12 space-y-8">
              <div>
                <h3 className="text-xl sm:text-2xl font-black text-[#F5F2EB] uppercase tracking-wide">
                  Before you open an account
                </h3>
                <p className="text-xs text-[#8A9AAB] mt-1 max-w-2xl">
                  Compare the actual terms that apply to your country, account type and chosen instruments.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="p-6 rounded-2xl bg-[#0B0D10] border border-white/[0.05] space-y-2">
                  <h4 className="text-xs font-bold text-[#C6A85A] uppercase tracking-wider">
                    1. Confirm the legal entity
                  </h4>
                  <p className="text-[11px] text-[#8A9AAB] leading-relaxed">
                    Read the account agreement and check the named entity and its permissions with the relevant regulator. A brand may operate through different entities in different countries.
                  </p>
                </div>

                <div className="p-6 rounded-2xl bg-[#0B0D10] border border-white/[0.05] space-y-2">
                  <h4 className="text-xs font-bold text-[#C6A85A] uppercase tracking-wider">
                    2. Compare total trading costs
                  </h4>
                  <p className="text-[11px] text-[#8A9AAB] leading-relaxed">
                    Review spreads, commissions, swaps, conversion charges, slippage disclosures and withdrawal fees for the exact account type you plan to use.
                  </p>
                </div>

                <div className="p-6 rounded-2xl bg-[#0B0D10] border border-white/[0.05] space-y-2">
                  <h4 className="text-xs font-bold text-[#C6A85A] uppercase tracking-wider">
                    3. Check local availability
                  </h4>
                  <p className="text-[11px] text-[#8A9AAB] leading-relaxed">
                    Confirm that the provider accepts residents of your jurisdiction and understand its funding, withdrawal, complaint and client-money arrangements before depositing.
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ── TAB 2: ALGORITHMIC SYSTEMS & MQL5 CATALOG ── */}
        {activeTab === "algos" && (
          <div className="space-y-12">
            {/* Custom Engineering Banner */}
            <div className="p-6 rounded-2xl border border-[#C6A85A]/30 bg-[#0F141D] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <h3 className="text-sm font-black uppercase text-white tracking-wide">
                  Have a strategy with rules you can explain?
                </h3>
                <p className="text-xs text-[#8A9AAB]">
                  IFXTrades builds custom trading software around your requirements. Transparent process, written scope, and test criteria before development starts.
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate("/solutions/custom")}
                className="shrink-0 px-5 py-2.5 rounded-xl bg-[#C6A85A] text-[#0B0D10] font-black text-xs uppercase tracking-wider hover:bg-[#d8b96a] transition-all cursor-pointer"
              >
                Request a project review
              </button>
            </div>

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
                      performance: p.performance
                        ? {
                            winRate: p.performance.win_rate || 72,
                            monthlyReturn: p.performance.monthly_return || 12.4,
                            sharpe: (p.performance as any).sharpe_ratio || 2.1,
                          }
                        : undefined,
                    };
                  })}
                  onSelect={(p) => {
                    const original = products.find((o) => o.id === p.id);
                    if (original) {
                      const productReviews = reviews.filter((r: any) => r.target_id === original.id);
                      const displayReviews = productReviews.length > 0 ? productReviews : reviews.slice(0, 3);
                      setSelectedProduct({
                        ...original,
                        reviews: displayReviews.length > 0 ? displayReviews : original.reviews,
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
