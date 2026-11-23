import React, { useState } from "react";
import { ArrowUpRight, CreditCard, FileText, ShieldCheck } from "lucide-react";
import { Link } from "react-router-dom";
import { PageMeta } from "../components/site/PageMeta";
import { PurchaseModal } from "../components/payments/PurchaseModal";

export const Pricing: React.FC = () => {
  const [activeTrack, setActiveTrack] = useState<"research" | "software">("research");
  const [billingPeriod, setBillingPeriod] = useState<"monthly" | "annual">("annual");
  const [purchaseModalOpen, setPurchaseModalOpen] = useState(false);
  const [checkoutProduct, setCheckoutProduct] = useState<{ id: string; name: string; price: number } | null>(null);

  const handleStartCheckout = (name: string, price: number) => {
    setCheckoutProduct({ id: "IFX-" + name.replace(/\s+/g, "-").toUpperCase(), name, price });
    setPurchaseModalOpen(true);
  };

  const researchPrice = billingPeriod === "annual" ? 1800 : 199;

  return (
    <main className="ifx-editorial min-h-screen pb-24">
      <PageMeta
        title="Plans and software licensing | IFXTrades"
        description="Review the currently published IFXTrades research and software pricing. Confirm deliverables, eligibility, renewal, tax and payment terms in the order documents before purchase."
        path="/pricing"
        keywords={["IFXTrades pricing", "research subscription", "software licensing"]}
      />
      <section className="px-6 sm:px-10 pt-16 md:pt-24 pb-16 border-b ifx-rule">
        <div className="max-w-7xl mx-auto">
          <p className="ifx-kicker mb-6">Plans and licensing</p>
          <h1 className="ifx-display text-5xl sm:text-6xl lg:text-8xl leading-[.96] max-w-5xl mb-8">Clear prices. Clear scope. No assumed promises.</h1>
          <p className="max-w-3xl text-base sm:text-lg leading-relaxed" style={{ color: "var(--ifx-editorial-muted)" }}>
            Review the published prices below, then read the applicable order and service terms. The exact product, deliverables, data access, supported environments, renewal and support arrangements must be confirmed before payment.
          </p>
          <div className="flex flex-wrap gap-2 mt-9">
            <button type="button" onClick={() => setActiveTrack("research")} aria-pressed={activeTrack === "research"} className={activeTrack === "research" ? "ifx-button-primary !w-auto" : "ifx-button-secondary !w-auto"}>Research plans</button>
            <button type="button" onClick={() => setActiveTrack("software")} aria-pressed={activeTrack === "software"} className={activeTrack === "software" ? "ifx-button-primary !w-auto" : "ifx-button-secondary !w-auto"}>Software licensing</button>
          </div>
        </div>
      </section>

      {activeTrack === "research" ? (
        <section className="px-6 sm:px-10 py-14 md:py-20">
          <div className="max-w-7xl mx-auto">
            <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
              <div>
                <p className="ifx-kicker mb-2">Research access</p>
                <h2 className="ifx-display text-3xl sm:text-4xl">Choose a research tier.</h2>
              </div>
              <div className="flex items-center gap-3 text-xs">
                <span className={billingPeriod === "monthly" ? "font-semibold" : "opacity-60"}>Monthly</span>
                <button type="button" onClick={() => setBillingPeriod(billingPeriod === "monthly" ? "annual" : "monthly")} aria-label="Toggle monthly or annual billing" aria-pressed={billingPeriod === "annual"} className="w-12 h-7 border ifx-rule rounded-full p-1">
                  <span className={"block w-5 h-5 bg-[var(--ifx-editorial-ink)] rounded-full transition-transform " + (billingPeriod === "annual" ? "translate-x-5" : "")} />
                </button>
                <span className={billingPeriod === "annual" ? "font-semibold" : "opacity-60"}>Annual</span>
              </div>
            </div>
            <div className="grid md:grid-cols-2 gap-4 max-w-5xl">
              <article className="ifx-panel p-7 sm:p-9 flex flex-col">
                <p className="ifx-kicker mb-4">Public access</p>
                <h3 className="ifx-display text-3xl mb-3">Free Intelligence Wire</h3>
                <p className="text-sm leading-7 flex-1" style={{ color: "var(--ifx-editorial-muted)" }}>Access the public research archive, market context and calendar information when published source-backed records are available.</p>
                <p className="text-4xl font-semibold mt-8">$0 <span className="text-xs font-normal opacity-60">USD</span></p>
                <Link to="/research" className="ifx-button-secondary mt-6">Explore public research <ArrowUpRight size={14} /></Link>
              </article>
              <article className="ifx-dark-panel p-7 sm:p-9 flex flex-col">
                <p className="ifx-kicker !text-[#d29a70] mb-4">Paid research tier</p>
                <h3 className="ifx-display text-3xl mb-3">IFX Pro Desk</h3>
                <p className="text-sm leading-7 text-white/70 flex-1">A paid research access tier. Confirm the exact content, data coverage, communication channels, availability and support included in the current order terms before subscribing.</p>
                <p className="text-4xl font-semibold mt-8">{billingPeriod === "annual" ? "$150" : "$199"} <span className="text-xs font-normal text-white/60">USD / month</span></p>
                {billingPeriod === "annual" && <p className="text-xs text-white/50 mt-2">Billed as $1,800 USD annually</p>}
                <button type="button" onClick={() => handleStartCheckout("IFX Pro Desk Research Access", researchPrice)} className="ifx-button-primary mt-6">Continue to checkout <ArrowUpRight size={14} /></button>
              </article>
            </div>
          </div>
        </section>
      ) : (
        <section className="px-6 sm:px-10 py-14 md:py-20">
          <div className="max-w-7xl mx-auto grid lg:grid-cols-[1fr_.9fr] gap-6">
            <article className="ifx-panel p-7 sm:p-10">
              <p className="ifx-kicker mb-4">Direct licence</p>
              <h2 className="ifx-display text-3xl sm:text-4xl mb-4">QuantX software licence</h2>
              <p className="text-sm leading-7" style={{ color: "var(--ifx-editorial-muted)" }}>The current website price for the direct software licence is shown below. Before purchase, confirm the exact software version, supported terminal, account limits, usage rights, deliverables, update policy and support scope in the order terms.</p>
              <p className="text-4xl font-semibold mt-8">$990 <span className="text-xs font-normal opacity-60">USD · one-time displayed price</span></p>
              <button type="button" onClick={() => handleStartCheckout("QuantX Direct Software License", 990)} className="ifx-button-primary mt-6">Continue to checkout <ArrowUpRight size={14} /></button>
            </article>
            <article className="ifx-dark-panel p-7 sm:p-10">
              <p className="ifx-kicker !text-[#d29a70] mb-4">Institutional and partner enquiries</p>
              <h2 className="ifx-display text-3xl mb-4">Discuss a deployment requirement.</h2>
              <p className="text-sm leading-7 text-white/70">Any partner-sponsored access, broker arrangement, rebate, bridge or bespoke integration requires independent due diligence and a written agreement. No specific broker, execution venue or sponsored benefit is represented as available on this page.</p>
              <Link to="/contact" className="ifx-button-secondary mt-6 !text-white !border-white/25">Contact the team <ArrowUpRight size={14} /></Link>
            </article>
          </div>
        </section>
      )}

      <section className="px-6 sm:px-10">
        <div className="max-w-7xl mx-auto border-t ifx-rule pt-10 grid md:grid-cols-3 gap-8">
          <div className="flex gap-3"><FileText size={20} className="shrink-0" /><p className="text-xs leading-6" style={{ color: "var(--ifx-editorial-muted)" }}>Read the order documents for included services, billing frequency, renewal, cancellation, tax and refund terms.</p></div>
          <div className="flex gap-3"><CreditCard size={20} className="shrink-0" /><p className="text-xs leading-6" style={{ color: "var(--ifx-editorial-muted)" }}>Available payment methods and currencies are displayed in checkout. Confirm the details before authorising payment.</p></div>
          <div className="flex gap-3"><ShieldCheck size={20} className="shrink-0" /><p className="text-xs leading-6" style={{ color: "var(--ifx-editorial-muted)" }}>A product or research subscription does not guarantee trading performance, market access, execution quality or profit.</p></div>
        </div>
        <p className="max-w-7xl mx-auto text-xs leading-6 mt-10" style={{ color: "var(--ifx-editorial-muted)" }}>
          Trading involves risk and may result in loss. Review the <Link to="/terms" className="underline">Terms of Service</Link> and <Link to="/risk" className="underline">Risk Disclosure</Link>. The listed website prices and commercial descriptions should be confirmed against the final order documents before a purchase is accepted.
        </p>
      </section>

      {purchaseModalOpen && checkoutProduct && (
        <PurchaseModal
          plan={checkoutProduct.name}
          amount={checkoutProduct.price}
          productId={checkoutProduct.id}
          onClose={() => {
            setPurchaseModalOpen(false);
            setCheckoutProduct(null);
          }}
        />
      )}
    </main>
  );
};
