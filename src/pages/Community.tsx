import React from "react";
import { ArrowUpRight, BookOpen, MessageSquare, ShieldCheck } from "lucide-react";
import { Link } from "react-router-dom";
import { PageMeta } from "../components/site/PageMeta";
import { CommunityChatPanel } from "../components/community/CommunityChatPanel";

export const Community: React.FC = () => (
  <main className="ifx-editorial min-h-screen pb-24">
    <PageMeta
      title="Trading community and discussion | IFXTrades"
      description="Join topic-based discussions about markets, trading education and systematic workflows. Messages are loaded from the community service; no sample users or fabricated discussions are displayed."
      path="/community"
      keywords={["trading community", "market discussion", "trading education community", "IFXTrades"]}
    />
    <section className="px-6 sm:px-10 pt-16 md:pt-24 pb-14 border-b ifx-rule">
      <div className="max-w-7xl mx-auto grid lg:grid-cols-[1.1fr_.9fr] gap-12 items-end">
        <div>
          <p className="ifx-kicker flex items-center gap-2 mb-6"><MessageSquare size={15} /> Community discussion</p>
          <h1 className="ifx-display text-5xl sm:text-6xl lg:text-8xl leading-[.96] mb-8">Share ideas. Ask better questions.</h1>
          <p className="max-w-2xl text-base sm:text-lg leading-relaxed" style={{ color: "var(--ifx-editorial-muted)" }}>
            Join topic-based conversations about market context, trading education and technical workflows. Use evidence, state assumptions and keep personal account information private.
          </p>
          <div className="flex flex-wrap gap-3 mt-9">
            <Link to="/research" className="ifx-button-secondary">Read research <ArrowUpRight size={14} /></Link>
            <Link to="/risk" className="ifx-button-secondary">Review trading risk <ArrowUpRight size={14} /></Link>
          </div>
        </div>
        <div className="ifx-dark-panel p-8 sm:p-10">
          <p className="ifx-kicker !text-[#d29a70] flex items-center gap-2 mb-4"><ShieldCheck size={15} /> Participation guidelines</p>
          <h2 className="ifx-display text-3xl mb-4">Respect people and their privacy.</h2>
          <p className="text-sm leading-7 text-white/70">Do not post passwords, API keys, client records, private account statements, personal contact details or promotional claims. Community discussion is not a signal service or a guarantee of trading outcomes.</p>
        </div>
      </div>
    </section>
    <section className="px-6 sm:px-10 py-12 md:py-16">
      <div className="max-w-5xl mx-auto">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-7">
          <div>
            <p className="ifx-kicker mb-2">Published member messages</p>
            <h2 className="ifx-display text-3xl sm:text-4xl">The discussion rooms</h2>
          </div>
          <span className="text-xs" style={{ color: "var(--ifx-editorial-muted)" }}>Sign-in required to post</span>
        </div>
        <CommunityChatPanel initialRoom="general" />
      </div>
    </section>
    <section className="px-6 sm:px-10">
      <div className="max-w-5xl mx-auto ifx-panel p-7 sm:p-9 flex flex-col sm:flex-row justify-between gap-5 items-start sm:items-center">
        <div className="flex gap-3">
          <BookOpen size={21} className="shrink-0 mt-1" />
          <div>
            <h2 className="font-semibold mb-1">Bring sources to the discussion.</h2>
            <p className="text-sm leading-6" style={{ color: "var(--ifx-editorial-muted)" }}>Market and strategy claims are easier to assess when the original source, timeframe and assumptions are included.</p>
          </div>
        </div>
        <Link to="/intelligence" className="ifx-link inline-flex items-center gap-2 shrink-0">Open intelligence feed <ArrowUpRight size={14} /></Link>
      </div>
    </section>
  </main>
);

export default Community;
