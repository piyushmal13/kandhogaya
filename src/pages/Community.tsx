import React from "react";
import { ArrowUpRight, BookOpen, CalendarDays, MessageSquare } from "lucide-react";
import { PageMeta } from "../components/site/PageMeta";
import { CommunityChatPanel } from "../components/community/CommunityChatPanel";
import { BRANDING } from "../constants/branding";

const COMMUNITY_LINKS = [
  {
    title: "Market updates",
    description: "Follow the Telegram channel for updates published through that external service.",
    href: BRANDING.telegramChannelUrl,
    label: "Open Telegram",
  },
  {
    title: "Community group",
    description: "Join the WhatsApp group using the configured invitation link.",
    href: BRANDING.whatsappCommunityUrl,
    label: "Open WhatsApp",
  },
];

export const Community: React.FC = () => (
  <>
    <PageMeta
      title="IFXTrades Community | Market Discussion"
      description="Join IFXTrades community rooms to discuss market context, trading workflows and learning resources."
      path="/community"
      keywords={["IFXTrades community", "market discussion", "trading education", "forex community"]}
    />

    <main className="min-h-screen bg-[#080B10] pb-16 text-[#CBD5E1]">
      <section className="border-b border-white/[0.08] bg-[#080B10] py-10 sm:py-14">
        <div className="mx-auto max-w-[1280px] px-5 sm:px-8 lg:px-10">
          <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#D6B46A]">IFXTrades community</div>
          <div className="mt-4 grid gap-6 lg:grid-cols-[1fr_.65fr] lg:items-end">
            <div>
              <h1 className="max-w-3xl text-3xl font-semibold leading-tight tracking-tight text-white sm:text-5xl">Discuss the market. Share what you learn.</h1>
              <p className="mt-5 max-w-2xl text-sm leading-7 text-slate-400 sm:text-base">Use the community rooms to exchange ideas, ask questions and discuss trading workflows. Posts shown in the chat are loaded from the community service; no sample discussions or simulated activity are displayed.</p>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#10151D] p-5">
              <div className="flex items-center gap-2 text-sm font-semibold text-white"><MessageSquare className="h-4 w-4 text-[#D6B46A]" /> Community guidelines</div>
              <p className="mt-3 text-xs leading-6 text-slate-400">Be respectful, explain the context behind your view and avoid sharing personal credentials. Promotional solicitation, guaranteed-return claims and unsolicited contact links are not permitted.</p>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[1280px] px-5 py-10 sm:px-8 lg:px-10">
        <div className="grid gap-3 md:grid-cols-2">
          {COMMUNITY_LINKS.map((link) => (
            <a key={link.title} href={link.href} target="_blank" rel="noopener noreferrer" className="group flex items-center justify-between gap-5 rounded-xl border border-white/10 bg-[#10151D] p-5 transition-colors hover:border-[#D6B46A]/35 hover:bg-[#131A24]">
              <div>
                <div className="text-sm font-semibold text-white">{link.title}</div>
                <p className="mt-1 text-xs leading-5 text-slate-400">{link.description}</p>
              </div>
              <span className="inline-flex shrink-0 items-center gap-2 text-xs font-semibold text-[#D6B46A]">{link.label}<ArrowUpRight className="h-4 w-4" /></span>
            </a>
          ))}
        </div>

        <div className="mt-10 mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#D6B46A]">Live community rooms</div>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight text-white">Join the conversation</h2>
          </div>
          <p className="text-xs text-slate-500">Sign in to send a message</p>
        </div>
        <CommunityChatPanel initialRoom="general" />
      </section>

      <section className="border-t border-white/[0.08] bg-[#090D13] py-8">
        <div className="mx-auto flex max-w-[1280px] flex-col gap-3 px-5 text-xs leading-6 text-slate-500 sm:px-8 lg:flex-row lg:items-center lg:justify-between lg:px-10">
          <span className="inline-flex items-center gap-2"><BookOpen className="h-4 w-4 text-[#D6B46A]" /> Discussions are user-generated and may not be accurate.</span>
          <span className="inline-flex items-center gap-2"><CalendarDays className="h-4 w-4" /> Check independent sources before acting on market information.</span>
        </div>
      </section>
    </main>
  </>
);

export default Community;
