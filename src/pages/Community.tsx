import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { BrokerSponsorSlot } from "../components/ads/BrokerSponsorSlot";
import { PageMeta } from "../components/site/PageMeta";
import { fetchPublicSiteConfigShared } from "../lib/siteConfigCache";

const DEFAULT_COMMUNITY_LINKS = {
  whatsapp_url: "https://chat.whatsapp.com/HINCMAtaVMUH5vKYCZI0bP",
  whatsapp_label: "Join WhatsApp Community",
  telegram_url: "https://t.me/+rg9COtEYk2k3MTll",
  telegram_label: "Join Telegram Channel",
};

const linkClass = "inline-flex min-h-11 items-center rounded-md border border-current/25 px-4 text-sm font-medium underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2";

export const Community: React.FC = () => {
  const [links, setLinks] = useState(DEFAULT_COMMUNITY_LINKS);

  useEffect(() => {
    let active = true;
    void fetchPublicSiteConfigShared().then((config) => {
      if (active && config?.community) {
        setLinks({ ...DEFAULT_COMMUNITY_LINKS, ...config.community });
      }
    });
    return () => {
      active = false;
    };
  }, []);

  return (
    <>
      <PageMeta
        title="IFXTrades Community & Desk Updates"
        description="Find IFXTrades desk updates, market research and trading resources. Community discussions and chat are temporarily unavailable."
        path="/community"
      />
      <div className="mx-auto max-w-4xl space-y-8 px-4 pb-16 pt-8 text-slate-100 sm:px-8 [[data-theme=pearl]_&]:text-slate-900">
        <header className="space-y-3">
          <h1 className="text-2xl font-bold sm:text-4xl">Community</h1>
          <p className="text-slate-300 [[data-theme=pearl]_&]:text-slate-700">
            Community discussions and chat are temporarily unavailable.
          </p>
        </header>

        <section aria-labelledby="community-research" className="space-y-3 border-t border-current/15 pt-6">
          <h2 id="community-research" className="text-xl font-semibold">Research and learning</h2>
          <div className="flex flex-wrap gap-3">
            <Link to="/blog" className={linkClass}>Desk research</Link>
            <Link to="/academy" className={linkClass}>Trading academy</Link>
          </div>
        </section>

        <section aria-labelledby="community-channels" className="space-y-3 border-t border-current/15 pt-6">
          <h2 id="community-channels" className="text-xl font-semibold">Desk updates</h2>
          <div className="flex flex-wrap gap-3">
            <a
              href={links.whatsapp_url || DEFAULT_COMMUNITY_LINKS.whatsapp_url}
              target="_blank"
              rel="noopener noreferrer"
              className={linkClass}
            >
              {links.whatsapp_label || DEFAULT_COMMUNITY_LINKS.whatsapp_label}
            </a>
            <a
              href={links.telegram_url || DEFAULT_COMMUNITY_LINKS.telegram_url}
              target="_blank"
              rel="noopener noreferrer"
              className={linkClass}
            >
              {links.telegram_label || DEFAULT_COMMUNITY_LINKS.telegram_label}
            </a>
          </div>
        </section>

        <BrokerSponsorSlot placement="blog_inline_sponsor" />
      </div>
    </>
  );
};

export default Community;
