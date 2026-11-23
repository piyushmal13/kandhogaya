import React from "react";
import { ArrowUpRight, BarChart3, BookOpen, Code2, ShieldCheck } from "lucide-react";
import { Link } from "react-router-dom";
import { PageMeta } from "../components/site/PageMeta";

const reviewAreas = [
  {
    icon: BarChart3,
    title: "Strategy research",
    description: "Define the market, instrument, timeframe, signal logic and test hypothesis. A strategy description is not evidence of a live trading edge."
  },
  {
    icon: Code2,
    title: "Implementation and compatibility",
    description: "Review the target platform, supported version, data assumptions, order types, broker constraints and deployment environment before using software."
  },
  {
    icon: ShieldCheck,
    title: "Risk and validation",
    description: "Understand sizing, exposure limits, stop conditions, slippage, fees, drawdown, out-of-sample testing and failure behaviour. Risk controls cannot remove market risk."
  },
  {
    icon: BookOpen,
    title: "Documentation and operations",
    description: "Read the product documentation, configuration steps, update policy, monitoring requirements and support boundaries supplied for the specific licence."
  }
];

export const QuantX: React.FC = () => (
  <div className="ifx-editorial min-h-screen pb-24">
    <PageMeta
      title="QuantX algorithmic software | IFXTrades"
      description="Explore QuantX algorithmic trading software information and evaluation considerations. Supported platforms, strategy behaviour, risk controls and licence deliverables must be confirmed in product documentation."
      path="/quantx"
      keywords={["QuantX", "algorithmic trading software", "strategy validation", "trading risk controls"]}
    />
    <section className="px-6 sm:px-10 pt-16 md:pt-24 pb-16 border-b ifx-rule">
      <div className="max-w-7xl mx-auto grid lg:grid-cols-[1.1fr_.9fr] gap-12 items-end">
        <div>
          <p className="ifx-kicker mb-6">Algorithmic software</p>
          <h1 className="ifx-display text-5xl sm:text-6xl lg:text-8xl leading-[.96] mb-8">QuantX. A framework to evaluate with care.</h1>
          <p className="max-w-2xl text-base sm:text-lg leading-relaxed" style={{ color: "var(--ifx-editorial-muted)" }}>
            Explore the QuantX software offering and the questions that matter before deploying any automated trading system. Strategy logic, platform support, broker compatibility, data access, risk parameters and licence scope must be read from the applicable product documentation.
          </p>
          <div className="flex flex-wrap gap-3 mt-9">
            <Link to="/pricing" className="ifx-button-primary">Review software licensing <ArrowUpRight size={14} /></Link>
            <Link to="/contact" className="ifx-button-secondary">Ask a product question</Link>
          </div>
        </div>
        <div className="ifx-dark-panel p-8 sm:p-10">
          <p className="ifx-kicker !text-[#d29a70] mb-4">Important distinction</p>
          <h2 className="ifx-display text-3xl mb-4">Automation is not a performance guarantee.</h2>
          <p className="text-sm leading-7 text-white/70">No win rate, return, execution speed, drawdown ceiling, fill quality or continuous uptime is promised here. Backtests, simulations and live trading are different evidence classes and must not be conflated.</p>
        </div>
      </div>
    </section>

    <section className="px-6 sm:px-10 py-14 md:py-20">
      <div className="max-w-7xl mx-auto">
        <div className="max-w-2xl mb-10">
          <p className="ifx-kicker mb-3">Evaluation checklist</p>
          <h2 className="ifx-display text-4xl sm:text-5xl">Four areas to understand before use.</h2>
        </div>
        <div className="grid md:grid-cols-2 gap-4">
          {reviewAreas.map(area => {
            const Icon = area.icon;
            return (
              <article key={area.title} className="ifx-panel p-7 sm:p-9">
                <Icon size={23} strokeWidth={1.5} className="mb-8" />
                <h3 className="text-xl font-semibold mb-3">{area.title}</h3>
                <p className="text-sm leading-7" style={{ color: "var(--ifx-editorial-muted)" }}>{area.description}</p>
              </article>
            );
          })}
        </div>
      </div>
    </section>

    <section className="px-6 sm:px-10 pb-16">
      <div className="max-w-7xl mx-auto ifx-panel p-8 sm:p-10">
        <p className="ifx-kicker mb-3">Before you purchase or deploy</p>
        <h2 className="ifx-display text-3xl sm:text-4xl mb-4">Verify the exact version and terms.</h2>
        <p className="text-sm leading-7 max-w-3xl mb-8" style={{ color: "var(--ifx-editorial-muted)" }}>Confirm product version, supported platform, account limits, data dependencies, licence rights, update and support arrangements, and any installation or broker requirements. Test in an appropriate non-live environment before considering live deployment.</p>
        <div className="flex flex-wrap gap-3">
          <Link to="/risk" className="ifx-button-secondary">Read risk disclosure</Link>
          <Link to="/contact" className="ifx-button-primary">Contact IFXTrades <ArrowUpRight size={14} /></Link>
        </div>
      </div>
    </section>
  </div>
);

export default QuantX;
