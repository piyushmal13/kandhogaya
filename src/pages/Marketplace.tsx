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

const VETTED_BROKERS: VettedBroker[] = [
  {
    id: "vantage",
    name: "Vantage Markets",
    logo: "/vantage.svg",
    licenses: ["ASIC (Australia)", "FCA (UK)", "VFSC"],
    spreads: "From 0.0 pips (Raw ECN)",
    commission: "$3.00 / lot per side",
    colocation: "Equinix NY4 Cross-Connect (< 1.2ms)",
    platforms: ["MetaTrader 5", "MetaTrader 4", "TradingView", "cTrader"],
    depositMethods: ["UPI", "Crypto (USDT)", "Visa/Mastercard", "Bank Wire"],
    partnerPerk: "Exclusive $2.50/lot Auto-Rebate + Free QuantX MT5 Bridge License",
    affiliateUrl: "https://www.vantagemarkets.com",
    bestFor: "High-Frequency Algorithmic & MQL5 Execution",
    minDeposit: "$50",
    featured: true
  },
  {
    id: "icmarkets",
    name: "IC Markets Global",
    logo: "/icmarkets.svg",
    licenses: ["ASIC", "CySEC", "FSA"],
    spreads: "From 0.0 pips (Raw Spread)",
    commission: "$3.50 / lot per side",
    colocation: "Equinix LD4 (London) & NY4",
    platforms: ["MetaTrader 5", "cTrader", "TradingView"],
    depositMethods: ["Cards", "Crypto", "Local Bank Transfers", "Wire"],
    partnerPerk: "Up to $1.80/lot IB Cash Rebate + Priority Desk Route",
    affiliateUrl: "https://www.icmarkets.com",
    bestFor: "Ultra-Low Latency Scalping & Tightest Spreads",
    minDeposit: "$200",
    featured: true
  },
  {
    id: "markets4you",
    name: "Markets4you",
    logo: "/markets4you.svg",
    licenses: ["FSC Regulated"],
    spreads: "From 0.1 pips",
    commission: "Zero on Classic / $2.00 on ECN",
    colocation: "Equinix Data Centers",
    platforms: ["MetaTrader 5", "MetaTrader 4", "Mobile App"],
    depositMethods: ["Local Bank Transfer", "UPI", "Crypto USDT", "Cards"],
    partnerPerk: "Sponsored MT5 Bot Deployment with 5+ Active Lots Monthly",
    affiliateUrl: "https://www.markets4you.com",
    bestFor: "Emerging Traders & Flexible Lot Sizes (Cent to Standard)",
    minDeposit: "$10",
    featured: false
  },
  {
    id: "vtmarkets",
    name: "VT Markets",
    logo: "/vtmarkets.svg",
    licenses: ["ASIC", "FSCA"],
    spreads: "From 0.0 pips (Raw ECN)",
    commission: "$3.00 / lot per side",
    colocation: "Equinix NY4 Server Enclave",
    platforms: ["MetaTrader 5", "MetaTrader 4", "WebTrader"],
    depositMethods: ["Cards", "Crypto", "UPI", "International Wire"],
    partnerPerk: "Tier-1 Rebate Rate + Custom EA Parameter Verification",
    affiliateUrl: "https://www.vtmarkets.com",
    bestFor: "Automated Strategy Portfolios & Swap-Free Corridors",
    minDeposit: "$50",
    featured: false
  },
  {
    id: "binance-inst",
    name: "Binance Institutional",
    logo: "/binance.svg",
    licenses: ["Global Regulatory Jurisdictions"],
    spreads: "Zero Spread Spot & Perpetuals Order Book",
    commission: "From 0.012% Maker / 0.024% Taker",
    colocation: "AWS Tokyo & Global CDN API",
    platforms: ["Binance REST/WebSocket API", "FIX Protocol", "Institutional Web"],
    depositMethods: ["USDT/USDC Wire", "Institutional OTC Fiat", "SEPA/SWIFT"],
    partnerPerk: "20% Lifetime Spot & Futures Fee Discount with Code IFXTRADES",
    affiliateUrl: "https://accounts.binance.com/register?ref=IFXTRADES",
    bestFor: "Sovereign Digital Asset Liquidity & Sub-Millisecond Crypto APIs",
    minDeposit: "$1,000",
    featured: true
  },
  {
    id: "interactive-brokers",
    name: "Interactive Brokers (IBKR)",
    logo: "https://upload.wikimedia.org/wikipedia/commons/1/12/Interactive_Brokers_Logo.svg",
    licenses: ["SEC (US)", "FINRA", "FCA (UK)", "ASIC"],
    spreads: "Interbank DMA Raw Spreads (EURUSD from 0.1)",
    commission: "0.08 to 0.20 bps of trade value",
    colocation: "Direct Exchange Matching Engines (NY4 / LD4)",
    platforms: ["Trader Workstation (TWS)", "IBKR REST API", "Client Portal"],
    depositMethods: ["ACH", "Fedwire", "SEPA", "Multi-Currency Banking"],
    partnerPerk: "Institutional API Integration Blueprint & Free Research Desk Pass",
    affiliateUrl: "https://www.interactivebrokers.com",
    bestFor: "Direct Market Access (DMA) for Multi-Asset Capital & Funds",
    minDeposit: "$0",
    featured: false
  }
];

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
        title="Vetted Execution Partners & Algorithmic Registry | IFXTrades"
        description="Compare vetted third-party regulated brokers, raw interbank spreads, and low-latency Equinix NY4 execution profiles. Access exclusive IFX IB rebate advantages."
        path="/marketplace"
        keywords={[
          "vetted forex brokers",
          "institutional execution partners",
          "raw spread broker comparison",
          "ECN broker Equinix NY4",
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
              Vetted Execution <br />
              <span className="italic font-serif text-[#C6A85A]">Partners &amp; Systems.</span>
            </h1>

            <p className="text-xs sm:text-sm text-[#8A9AAB] leading-relaxed font-normal">
              We do not hold client funds or act as a broker-dealer. We conduct independent infrastructure audits on regulated global brokers, negotiate raw institutional liquidity terms, and provide automated IB rebate cashback to our community.
            </p>
          </div>

          {/* Search + View Toggles */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4">
            <div className="relative">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30" />
              <input
                type="text"
                placeholder={activeTab === "brokers" ? "Search broker, license, NY4..." : "Search algorithmic system..."}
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
                Vetted Brokers ({VETTED_BROKERS.length})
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
                FCA &amp; Institutional Compliance Guarantee
              </div>
              <div className="text-[9px] text-[#8A9AAB] leading-snug">
                IFXTrades is a financial technology, quantitative market research, and broker growth firm. We do not hold client funds, execute retail orders, or act as a broker-dealer. All accounts are opened directly with regulated partner brokers.
              </div>
            </div>
          </div>
          <a
            href="#faq"
            className="text-[9px] font-black uppercase tracking-widest text-[#C6A85A] hover:underline shrink-0"
          >
            How IB Rebates Work →
          </a>
        </div>

        {/* ── TAB 1: VETTED EXECUTION PARTNERS (BROKER MATRIX) ── */}
        {activeTab === "brokers" && (
          <div className="space-y-8">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {filteredBrokers.map((broker) => (
                <motion.div
                  key={broker.id}
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="rounded-3xl border border-white/[0.08] bg-[#0F141D] p-7 flex flex-col justify-between hover:border-[#C6A85A]/40 transition-all duration-300 relative group shadow-2xl"
                >
                  {broker.featured && (
                    <div className="absolute top-0 right-8 -translate-y-1/2 px-3.5 py-1 rounded-full bg-[#C6A85A] text-[#0B0D10] text-[9px] font-black uppercase tracking-widest shadow-md">
                      Top Verified Desk
                    </div>
                  )}

                  <div className="space-y-6">
                    {/* Header: Name + Best For */}
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <h3 className="text-xl font-black text-[#F5F2EB] uppercase tracking-wide group-hover:text-[#C6A85A] transition-colors">
                          {broker.name}
                        </h3>
                        <p className="text-[10px] text-[#8A9AAB] font-bold uppercase tracking-widest mt-0.5">
                          {broker.bestFor}
                        </p>
                      </div>
                      <div className="w-12 h-12 rounded-xl bg-[#0B0D10] border border-white/10 flex items-center justify-center p-2 shrink-0">
                        <Building className="w-6 h-6 text-[#C6A85A]" />
                      </div>
                    </div>

                    {/* Licenses Badges */}
                    <div className="flex flex-wrap gap-1.5">
                      {broker.licenses.map((lic, i) => (
                        <span
                          key={i}
                          className="px-2.5 py-1 rounded-md bg-white/[0.03] border border-white/5 text-[9px] font-mono text-white/60 uppercase"
                        >
                          {lic}
                        </span>
                      ))}
                    </div>

                    {/* Technical Specifications */}
                    <div className="space-y-2.5 p-4 rounded-2xl bg-[#0B0D10]/80 border border-white/[0.04] font-mono text-[11px]">
                      <div className="flex items-center justify-between text-[#8A9AAB]">
                        <span>RAW SPREADS:</span>
                        <strong className="text-emerald-400 font-bold">{broker.spreads}</strong>
                      </div>
                      <div className="flex items-center justify-between text-[#8A9AAB]">
                        <span>COMMISSION:</span>
                        <strong className="text-[#F5F2EB]">{broker.commission}</strong>
                      </div>
                      <div className="flex items-center justify-between text-[#8A9AAB]">
                        <span>SERVER FACILITY:</span>
                        <strong className="text-[#F5F2EB]">{broker.colocation}</strong>
                      </div>
                      <div className="flex items-center justify-between text-[#8A9AAB]">
                        <span>MINIMUM DEPOSIT:</span>
                        <strong className="text-[#C6A85A]">{broker.minDeposit}</strong>
                      </div>
                    </div>

                    {/* IFX Exclusive Rebate / Perk Banner */}
                    <div className="p-3.5 rounded-xl border border-[#C6A85A]/30 bg-[#C6A85A]/10 text-xs">
                      <div className="flex items-center gap-2 text-[#C6A85A] font-black uppercase text-[10px] tracking-wider mb-1">
                        <Gift className="w-3.5 h-3.5" /> IFX Partner Advantage:
                      </div>
                      <div className="text-[11px] text-[#F5F2EB] font-medium leading-snug">
                        {broker.partnerPerk}
                      </div>
                    </div>

                    {/* Supported Platforms & Rails */}
                    <div className="space-y-1.5 text-[10px] text-[#8A9AAB]">
                      <div>
                        <strong className="text-white/40 uppercase">Platforms:</strong> {broker.platforms.join(" · ")}
                      </div>
                      <div>
                        <strong className="text-white/40 uppercase">Funding:</strong> {broker.depositMethods.join(" · ")}
                      </div>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="pt-6 mt-6 border-t border-white/[0.05] space-y-3">
                    <a
                      href={broker.affiliateUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full inline-flex items-center justify-center gap-2 py-3.5 rounded-xl bg-[#C6A85A] hover:bg-[#d8b96a] text-[#0B0D10] text-xs font-black uppercase tracking-widest transition-all shadow-lg shadow-[#C6A85A]/20 cursor-pointer"
                    >
                      Open Partner Account <ExternalLink className="w-3.5 h-3.5" />
                    </a>

                    <div className="flex items-center justify-between text-[9px] text-white/30 uppercase tracking-widest font-mono">
                      <span>Direct Broker Registration</span>
                      <span className="text-emerald-400">Rebate Tracked</span>
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>

            {/* Transparency / FAQ Segment */}
            <div id="faq" className="mt-16 rounded-3xl border border-white/[0.08] bg-[#0F141D] p-8 sm:p-12 space-y-8">
              <div>
                <h3 className="text-xl sm:text-2xl font-black text-[#F5F2EB] uppercase tracking-wide">
                  Execution Cost Transparency &amp; IB Rebates
                </h3>
                <p className="text-xs text-[#8A9AAB] mt-1 max-w-2xl">
                  How IFXTrades negotiates institutional terms and passes volume cashback directly to your trading account.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="p-6 rounded-2xl bg-[#0B0D10] border border-white/[0.05] space-y-2">
                  <h4 className="text-xs font-bold text-[#C6A85A] uppercase tracking-wider">
                    1. Zero Spread Markup
                  </h4>
                  <p className="text-[11px] text-[#8A9AAB] leading-relaxed">
                    Unlike unethical affiliates who mark up raw broker spreads, IFXTrades strictly mandates raw 0.0 pip pricing. You pay the exact same or lower commission than standard retail accounts.
                  </p>
                </div>

                <div className="p-6 rounded-2xl bg-[#0B0D10] border border-white/[0.05] space-y-2">
                  <h4 className="text-xs font-bold text-[#C6A85A] uppercase tracking-wider">
                    2. Automated Volume Rebates
                  </h4>
                  <p className="text-[11px] text-[#8A9AAB] leading-relaxed">
                    By registering through our institutional partner corridors, your trading volume triggers weekly automated rebates credited directly to your MT5 account or crypto wallet.
                  </p>
                </div>

                <div className="p-6 rounded-2xl bg-[#0B0D10] border border-white/[0.05] space-y-2">
                  <h4 className="text-xs font-bold text-[#C6A85A] uppercase tracking-wider">
                    3. Sponsored Algo Licenses
                  </h4>
                  <p className="text-[11px] text-[#8A9AAB] leading-relaxed">
                    Maintain active volume with any of our execution partners and receive sponsored access to QuantX algorithms and the MT4/MT5 Liquidity Bridge at zero software cost.
                  </p>
                </div>
              </div>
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
