import React from "react";
import { LaunchFilmPlayer } from "../ui/LaunchFilmPlayer";

export interface AcademyVideoPlayerProps {
  compact?: boolean;
  className?: string;
}

/**
 * Direct embedded Quantitative Academy launch film player with psychological voiceover & soundtrack.
 */
export const AcademyVideoPlayer: React.FC<AcademyVideoPlayerProps> = ({
  className = "",
}) => (
  <LaunchFilmPlayer
    src="/videos/academy-explainer.mp4"
    poster="/videos/academy-explainer-poster.webp"
    ariaLabel="IFXTrades Quantitative Academy walkthrough with voiceover"
    badgeLabel="Quantitative Academy film"
    className={className}
  />
);
