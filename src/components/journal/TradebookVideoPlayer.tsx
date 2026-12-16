import React from "react";
import { LaunchFilmPlayer } from "../ui/LaunchFilmPlayer";

export interface TradebookVideoPlayerProps {
  compact?: boolean;
  className?: string;
}

/**
 * Direct embedded Tradebook Pro launch film player with psychological voiceover & cinema soundtrack.
 */
export const TradebookVideoPlayer: React.FC<TradebookVideoPlayerProps> = ({
  className = "",
}) => (
  <LaunchFilmPlayer
    src="/videos/tradebook-explainer.mp4"
    poster="/videos/tradebook-explainer-poster.webp"
    ariaLabel="IFXTrades Tradebook Pro walkthrough with voiceover"
    badgeLabel="Tradebook Pro film"
    className={className}
  />
);
