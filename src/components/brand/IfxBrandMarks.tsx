import React from "react";

export interface BrandMarkProps {
  size?: number;
  className?: string;
}

/**
 * Authentic IFXTrades logo mark using `public/logo.png` (no synthetic IX monogram).
 */
export const IfxBrandMark: React.FC<BrandMarkProps> = ({
  size = 28,
  className = "",
}) => (
  <img
    src="/logo.png"
    alt="IFXTrades"
    width={size}
    height={size}
    style={{ width: size, height: size }}
    className={`shrink-0 rounded object-contain ${className}`}
  />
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
