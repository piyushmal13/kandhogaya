import React from "react";
import { ArrowRight, ShieldCheck, ShieldAlert } from "lucide-react";
import { Link } from "react-router-dom";
import { EliteButton } from "../ui/Button";

interface OperationalPillarsProps {
  onRequestBuild: () => void;
}

const AcademyIcon = () => (
  <svg
    className="h-6 w-6 text-[#38BDF8]"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <line x1="3" y1="18" x2="21" y2="6" strokeDasharray="3 3" opacity="0.3" />
    <line x1="3" y1="14" x2="21" y2="2" strokeDasharray="3 3" opacity="0.3" />
    <path d="M3 20 L9 14 L14 15.5 L21 7" stroke="#38BDF8" strokeWidth="2.2" />
    <circle cx="21" cy="7" r="2" fill="#38BDF8" />
  </svg>
);

const MachineryIcon = () => (
  <svg
    className="h-6 w-6 text-[#10B981]"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <rect x="3" y="16" width="3.5" height="5" rx="0.5" fill="#38BDF8" opacity="0.85" stroke="none" />
    <rect x="8" y="11" width="3.5" height="10" rx="0.5" fill="#10B981" opacity="0.85" stroke="none" />
    <rect x="13" y="6" width="3.5" height="15" rx="0.5" fill="#D4AF37" opacity="0.85" stroke="none" />
    <rect x="18" y="2" width="3.5" height="19" rx="0.5" fill="#38BDF8" opacity="0.85" stroke="none" />
  </svg>
);

const EngineeringIcon = () => (
  <svg
    className="h-6 w-6 text-[#D4AF37]"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <circle cx="12" cy="4" r="1.5" fill="#D4AF37" />
    <circle cx="4" cy="12" r="1.5" fill="#38BDF8" />
    <circle cx="20" cy="12" r="1.5" fill="#10B981" />
    <circle cx="12" cy="20" r="1.5" fill="#D4AF37" />
    <line x1="12" y1="5.5" x2="4" y2="12" />
    <line x1="12" y1="5.5" x2="20" y2="12" />
    <line x1="4" y1="12" x2="12" y2="19.5" />
    <line x1="20" y1="12" x2="12" y2="19.5" />
    <circle cx="12" cy="12" r="2.5" fill="currentColor" opacity="0.18" />
  </svg>
);

export const OperationalPillars: React.FC<OperationalPillarsProps> = ({ onRequestBuild }) => {
  const pillars = [
    {
      num: "01",
      icon: AcademyIcon,
      title: "Quant Academy",
      subtitle: "Webinar Masterclasses",
      description:
        "Live briefings led by quantitative analysts covering macro indicators, yield spreads, and systematic trend models.",
      cta: "Explore Masterclasses",
      link: "/webinars",
      isModal: false,
      borderAccent: "border-white/[0.08] hover:border-[#38BDF8]/40",
      iconColor: "text-[#38BDF8]",
    },
    {
      num: "02",
      icon: MachineryIcon,
      title: "Systematic Machinery",
      subtitle: "Algorithmic Registry",
      description:
        "Transparent white-box builds. Deploy compiled binaries (.ex5, .ex4) directly on client MT4/MT5 and TradingView setups.",
      cta: "View Algo Registry",
      link: "#performance",
      isModal: false,
      borderAccent: "border-white/[0.08] hover:border-[#10B981]/40",
      iconColor: "text-[#10B981]",
    },
    {
      num: "03",
      icon: EngineeringIcon,
      title: "Engineering Desk",
      subtitle: "Custom Coding Desk",
      description:
        "Custom strategy programming. Our engineering desk builds custom white-box FIX API liquidity bridges, execution indicators, and drawdown guardrails.",
      cta: "Request Custom Build",
      link: "#",
      isModal: true,
      borderAccent: "border-white/[0.08] hover:border-[#D4AF37]/40",
      iconColor: "text-[#D4AF37]",
    },
  ];

  const handlePillarCta = (e: React.MouseEvent, isModal: boolean, link: string) => {
    if (isModal) {
      e.preventDefault();
      onRequestBuild();
    } else if (link.startsWith("#")) {
      e.preventDefault();
      document.getElementById(link.substring(1))?.scrollIntoView({ behavior: "smooth" });
    }
  };

  return (
    <section className="relative overflow-hidden border-t border-white/[0.08] bg-[var(--bg-base)] py-20 md:py-28">
      <div className="relative z-10 mx-auto max-w-7xl px-6">
        <div className="mb-14 text-center md:mb-20">
          <h2 className="mb-4 text-3xl font-semibold tracking-tight text-[#F8FAFC] sm:text-5xl">
            Trading Software &amp;{" "}
            <span className="text-[#94A3B8]">Three Operational Pillars</span>
          </h2>

          <p className="mx-auto max-w-2xl text-sm leading-relaxed text-[#CBD5E1]">
            From structured research webinars to white-box compiled binaries and custom API integrations, every deliverable stays under client control.
          </p>
        </div>

        {/* 3-Card Grid */}
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {pillars.map((pillar) => (
            <div
              key={pillar.title}
              className={`group relative flex flex-col justify-between rounded-2xl border bg-[#0B101B] p-6 transition-colors duration-200 md:p-8 ${pillar.borderAccent}`}
            >
              <div className="absolute right-6 top-6 font-mono text-xs font-medium text-[#94A3B8]">
                {pillar.num}
              </div>

              <div className="space-y-5">
                <div
                  className={`flex h-11 w-11 items-center justify-center rounded-xl border border-white/[0.08] bg-[#05070B] ${pillar.iconColor}`}
                >
                  <pillar.icon />
                </div>

                <div className="space-y-1.5">
                  <span className="block text-xs font-medium text-[#94A3B8]">
                    {pillar.subtitle}
                  </span>
                  <h3 className="text-xl font-semibold tracking-tight text-[#F8FAFC]">
                    {pillar.title}
                  </h3>
                </div>

                <p className="text-sm leading-relaxed text-[#D1D5DB]">
                  {pillar.description}
                </p>
              </div>

              <div className="pt-8">
                {pillar.isModal ? (
                  <EliteButton
                    variant="secondary"
                    size="sm"
                    fluid
                    onClick={(e) => handlePillarCta(e, true, pillar.link)}
                    rightIcon={<ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />}
                  >
                    {pillar.cta}
                  </EliteButton>
                ) : (
                  <Link
                    to={pillar.link}
                    onClick={(e) => handlePillarCta(e, false, pillar.link)}
                    className="block w-full cursor-pointer"
                  >
                    <EliteButton
                      variant="secondary"
                      size="sm"
                      fluid
                      rightIcon={<ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />}
                    >
                      {pillar.cta}
                    </EliteButton>
                  </Link>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Operational Scope & Exclusions Grid */}
        <div className="mt-14 grid grid-cols-1 gap-6 border-t border-white/[0.08] pt-12 text-left lg:grid-cols-2">
          {/* Core Operations */}
          <div className="flex flex-col justify-between rounded-2xl border border-white/[0.08] bg-[#0B101B] p-6 sm:p-8">
            <div>
              <div className="mb-6 flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#38BDF8]/25 bg-[#38BDF8]/10 text-[#38BDF8]">
                  <ShieldCheck className="h-5 w-5" strokeWidth={1.5} />
                </div>
                <div>
                  <span className="block font-mono text-xs font-medium text-[#38BDF8]">
                    Deliverables
                  </span>
                  <h3 className="mt-0.5 text-lg font-semibold tracking-tight text-[#F8FAFC]">
                    Core Operational Scope
                  </h3>
                </div>
              </div>
              <ul className="space-y-4">
                <li className="flex gap-3">
                  <span className="font-mono text-xs font-semibold text-[#10B981]">[YES]</span>
                  <div>
                    <h5 className="text-xs font-semibold text-[#F8FAFC]">
                      Systematic Software Licensing
                    </h5>
                    <p className="mt-1 text-xs leading-relaxed text-[#CBD5E1]">
                      Handover of compiled MT5 EX5 binaries, volatility scripts, and custom execution algorithms directly to client environments.
                    </p>
                  </div>
                </li>
                <li className="flex gap-3">
                  <span className="font-mono text-xs font-semibold text-[#10B981]">[YES]</span>
                  <div>
                    <h5 className="text-xs font-semibold text-[#F8FAFC]">
                      Custom White-Box Engineering
                    </h5>
                    <p className="mt-1 text-xs leading-relaxed text-[#CBD5E1]">
                      Custom development of FIX API bridge routers, execution indicators, and drawdown safety layers on a scoped project basis.
                    </p>
                  </div>
                </li>
                <li className="flex gap-3">
                  <span className="font-mono text-xs font-semibold text-[#10B981]">[YES]</span>
                  <div>
                    <h5 className="text-xs font-semibold text-[#F8FAFC]">
                      Broker &amp; Liquidity Integrations
                    </h5>
                    <p className="mt-1 text-xs leading-relaxed text-[#CBD5E1]">
                      Partnership protocols with brokerage desks, liquidity bridge configurations, and risk education program setups.
                    </p>
                  </div>
                </li>
                <li className="flex gap-3">
                  <span className="font-mono text-xs font-semibold text-[#10B981]">[YES]</span>
                  <div>
                    <h5 className="text-xs font-semibold text-[#F8FAFC]">
                      Quantitative Research &amp; Webinars
                    </h5>
                    <p className="mt-1 text-xs leading-relaxed text-[#CBD5E1]">
                      Publishing market structure models, ATR regime spreadsheets, and live technical masterclasses for active traders.
                    </p>
                  </div>
                </li>
              </ul>
            </div>
          </div>

          {/* Exclusions */}
          <div className="flex flex-col justify-between rounded-2xl border border-white/[0.08] bg-[#0B101B] p-6 sm:p-8">
            <div>
              <div className="mb-6 flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-amber-500/25 bg-amber-500/10 text-amber-400">
                  <ShieldAlert className="h-5 w-5" strokeWidth={1.5} />
                </div>
                <div>
                  <span className="block font-mono text-xs font-medium text-amber-400">
                    Boundaries
                  </span>
                  <h3 className="mt-0.5 text-lg font-semibold tracking-tight text-[#F8FAFC]">
                    Explicit Scope Exclusions
                  </h3>
                </div>
              </div>
              <ul className="space-y-4">
                <li className="flex gap-3">
                  <span className="font-mono text-xs text-[#94A3B8]">[-]</span>
                  <div>
                    <h5 className="text-xs font-semibold text-[#F8FAFC]">
                      No Capital Custody or Deposits
                    </h5>
                    <p className="mt-1 text-xs leading-relaxed text-[#CBD5E1]">
                      We do not accept trader deposits, execute account funding, or manage client capital. All tools run strictly inside client-controlled environments.
                    </p>
                  </div>
                </li>
                <li className="flex gap-3">
                  <span className="font-mono text-xs text-[#94A3B8]">[-]</span>
                  <div>
                    <h5 className="text-xs font-semibold text-[#F8FAFC]">
                      No Brokerage or Clearing Affiliations
                    </h5>
                    <p className="mt-1 text-xs leading-relaxed text-[#CBD5E1]">
                      We are not a broker, clearinghouse, custodian, or financial intermediary. Clients maintain complete control over their choice of execution counterparties.
                    </p>
                  </div>
                </li>
                <li className="flex gap-3">
                  <span className="font-mono text-xs text-[#94A3B8]">[-]</span>
                  <div>
                    <h5 className="text-xs font-semibold text-[#F8FAFC]">
                      No Investment or Trade Advising
                    </h5>
                    <p className="mt-1 text-xs leading-relaxed text-[#CBD5E1]">
                      We do not provide retail trade recommendations, financial advice, or return forecasts. All materials are delivered for educational and research use only.
                    </p>
                  </div>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
