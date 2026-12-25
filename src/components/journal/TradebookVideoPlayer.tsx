import React from "react";

export interface TradebookVideoPlayerProps {
  compact?: boolean;
  className?: string;
}

export const TradebookVideoPlayer: React.FC<TradebookVideoPlayerProps> = ({ className = "" }) => (
  <figure className={className}>
    <video className="aspect-video w-full rounded-2xl bg-[#05070B] shadow-lg"
      controls playsInline preload="metadata" src="/videos/tradebook-guide.mp4?v=2"
      poster="/videos/tradebook-guide.webp?v=2" aria-label="IFXTrades Tradebook walkthrough with on-screen instructions and AI narration">
      <track kind="captions" src="/videos/tradebook-guide.vtt" srcLang="en" label="English" />
    </video>
    <figcaption className="mt-2 flex flex-wrap justify-between gap-1 text-xs">
      <span>From news to your trade log · 35 sec · AI narration</span>
      <details>
        <summary className="cursor-pointer underline">Read the steps</summary>
        <ol className="mt-2 list-decimal space-y-1 pl-5 leading-5">
          <li>Select Add all to Google Calendar and confirm the subscription.</li>
          <li>Enter your balance, risk and stop distance in Calculators.</li>
          <li>Open Tradebook and sign in to save trades.</li>
          <li>Use Add Trade to record your entry, exit and stop.</li>
          <li>Compare Trade Log with your statement.</li>
          <li>With Pro, open MT5 Sync &amp; Import and review the preview before saving.</li>
        </ol>
      </details>
    </figcaption>
  </figure>
);
