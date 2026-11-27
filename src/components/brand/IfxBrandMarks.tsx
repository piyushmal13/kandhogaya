import React from "react";

export interface BrandMarkProps {
  size?: number;
  className?: string;
}

/**
 * Geometric IFXTrades institutional crest matching `public/ifx-logo.svg`.
 * Uses Quiet Luxury Obsidian (#06080D), Deep Navy Slate (#0D121D), and Champagne Gold (#D4AF37).
 */
export const IfxBrandMark: React.FC<BrandMarkProps> = ({
  size = 28,
  className = "",
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 64 64"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
    className={`shrink-0 ${className}`}
  >
    <rect x="2" y="2" width="60" height="60" rx="14" fill="#06080D" />
    <path
      d="M16 6H48L58 16V48L48 58H16L6 48V16L16 6Z"
      fill="#0D121D"
      stroke="#D4AF37"
      strokeWidth="2.2"
      strokeLinejoin="round"
    />
    <path
      d="M19 13H45L51 19V45L45 51H19L13 45V19L19 13Z"
      stroke="#D4AF37"
      strokeOpacity="0.28"
      strokeWidth="1"
    />
    <rect x="19" y="20" width="4.5" height="24" rx="1.25" fill="#F8FAFC" />
    <path
      d="M28.5 21L44 43M44 21L28.5 43"
      stroke="#D4AF37"
      strokeWidth="3.2"
      strokeLinecap="round"
    />
    <rect x="19" y="47" width="12" height="2" rx="1" fill="#D4AF37" />
    <circle cx="46" cy="18" r="2.2" fill="#38BDF8" />
  </svg>
);

/**
 * Octagonal/diamond precision reticle for IFX Macro Desk & Scenario Brief surfaces.
 */
export const IfxMacroDeskMark: React.FC<BrandMarkProps> = ({
  size = 18,
  className = "",
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
    className={`shrink-0 ${className}`}
  >
    <path
      d="M12 2.25L18.9 5.1L21.75 12L18.9 18.9L12 21.75L5.1 18.9L2.25 12L5.1 5.1L12 2.25Z"
      fill="#0D121D"
      stroke="#D4AF37"
      strokeWidth="1.25"
      strokeLinejoin="round"
    />
    <path
      d="M12 5.25V18.75M5.25 12H18.75"
      stroke="#D4AF37"
      strokeOpacity="0.55"
      strokeWidth="1"
      strokeLinecap="round"
    />
    <path
      d="M12 7.5L16.5 12L12 16.5L7.5 12L12 7.5Z"
      stroke="#D4AF37"
      strokeWidth="1.2"
      strokeLinejoin="round"
    />
    <circle cx="12" cy="12" r="1.7" fill="#D4AF37" />
    <circle cx="16.5" cy="7.5" r="1.2" fill="#38BDF8" />
  </svg>
);
