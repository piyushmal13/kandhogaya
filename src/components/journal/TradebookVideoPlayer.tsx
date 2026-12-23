import React from "react";

export interface TradebookVideoPlayerProps {
  compact?: boolean;
  className?: string;
}

export const TradebookVideoPlayer: React.FC<TradebookVideoPlayerProps> = ({ className = "" }) => (
  <figure className={className}>
    <video className="aspect-video w-full rounded-2xl bg-[#05070B] shadow-lg"
      controls playsInline preload="none" src="/videos/tradebook-guide.mp4"
      poster="/videos/tradebook-guide.webp" aria-label="IFXTrades Tradebook walkthrough with on-screen instructions" />
    <figcaption className="mt-2 flex flex-wrap justify-between gap-1 text-xs">
      <span>From news to your trade log · 24 sec</span>
      <details>
        <summary className="cursor-pointer underline">Read the steps</summary>
        <ol className="mt-2 list-decimal space-y-1 pl-5 leading-5">
          <li>Filter Calendar by currency and impact.</li>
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
