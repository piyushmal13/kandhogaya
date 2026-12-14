import React, { ButtonHTMLAttributes, forwardRef, useImperativeHandle, useRef } from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { tracker } from '@/core/tracker';
import { useFeatureFlag } from '@/hooks/useFeatureFlag';

// ── INSTITUTIONAL BUTTON PRIMITIVE (v5.1 Accessible) ──
// Accessible, trackable execution primitive with Obsidian/Pearl parity and strict WCAG AA contrast.

export type ButtonVariant =
  | 'elite'
  | 'execution'
  | 'secondary'
  | 'ghost'
  | 'danger'
  | 'institutional-outline'
  | 'premium-gold'
  | 'gemini';

export type ButtonSize = 'sm' | 'md' | 'lg' | 'xl' | 'elite-hero';

export interface EliteButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'onAnimationStart'> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  isLoading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  asChild?: boolean;
  trackingEvent?: string; // Automatically ties into the IFX Tracker
  trackingData?: Record<string, any>;
  fluid?: boolean; // 100% width
  glowEffect?: boolean; // Optional subtle architectural border highlight (respects remote flag)
}

const variantStyles: Record<ButtonVariant, string> = {
  elite:
    "bg-[#D4AF37] hover:bg-[#E6C25A] text-[#05070B] font-bold border border-[#D4AF37]/50 shadow-sm",
  execution:
    "bg-[#0F172A] hover:bg-[#1E293B] text-[#F8FAFC] font-bold border border-[#38BDF8]/40 hover:border-[#38BDF8]/70 shadow-sm [[data-theme=pearl]_&]:bg-[#0369A1] [[data-theme=pearl]_&]:hover:bg-[#075985] [[data-theme=pearl]_&]:text-white [[data-theme=pearl]_&]:border-[#0369A1]",
  secondary:
    "bg-white/[0.05] hover:bg-white/[0.1] text-[#F8FAFC] font-semibold border border-white/15 hover:border-white/30 shadow-sm [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:hover:bg-[#F1F5F9] [[data-theme=pearl]_&]:text-[#0F172A] [[data-theme=pearl]_&]:border-[#0F172A]/15 [[data-theme=pearl]_&]:hover:border-[#0F172A]/30",
  ghost:
    "bg-transparent hover:bg-white/[0.06] text-[#CBD5E1] hover:text-[#F8FAFC] font-semibold [[data-theme=pearl]_&]:hover:bg-[#0F172A]/[0.06] [[data-theme=pearl]_&]:text-[#475569] [[data-theme=pearl]_&]:hover:text-[#0F172A]",
  danger:
    "bg-rose-500/12 hover:bg-rose-500/20 text-rose-300 font-semibold border border-rose-500/30 hover:border-rose-400/50 [[data-theme=pearl]_&]:bg-rose-50 [[data-theme=pearl]_&]:hover:bg-rose-100 [[data-theme=pearl]_&]:text-[#BE123C] [[data-theme=pearl]_&]:border-rose-300",
  'institutional-outline':
    "bg-transparent border border-white/20 text-[#F8FAFC] font-semibold hover:bg-white/[0.05] hover:border-[#D4AF37]/60 hover:text-[#E6C25A] [[data-theme=pearl]_&]:border-[#0F172A]/20 [[data-theme=pearl]_&]:text-[#0F172A] [[data-theme=pearl]_&]:hover:bg-[#0F172A]/[0.04] [[data-theme=pearl]_&]:hover:border-[#9A6F0C]/60 [[data-theme=pearl]_&]:hover:text-[#7C5806]",
  'premium-gold':
    "bg-[#D4AF37] hover:bg-[#E6C25A] text-[#05070B] font-bold border border-[#E6C25A]/50 shadow-sm",
  gemini:
    "bg-[#121A2B] hover:bg-[#19243B] text-[#F8FAFC] font-bold border border-[#D4AF37]/45 hover:border-[#D4AF37]/75 shadow-sm [[data-theme=pearl]_&]:bg-[#0F172A] [[data-theme=pearl]_&]:hover:bg-[#1E293B] [[data-theme=pearl]_&]:text-white [[data-theme=pearl]_&]:border-[#9A6F0C]/50",
};

const sizeStyles: Record<ButtonSize, string> = {
  sm: "px-3 py-1.5 text-[11px] tracking-wider md:px-4 md:py-2 md:text-xs",
  md: "min-h-[44px] px-4 py-2 text-xs tracking-wide md:px-6 md:py-3 md:text-sm md:tracking-wider",
  lg: "min-h-[44px] px-6 py-3 text-xs tracking-wider md:px-8 md:py-4 md:text-base md:tracking-[0.12em]",
  xl: "min-h-[48px] px-6 py-3.5 text-xs tracking-wide md:px-10 md:py-5 md:text-lg md:tracking-[0.16em]",
  'elite-hero':
    "min-h-[52px] px-6 py-4 text-xs tracking-widest min-w-[200px] md:px-12 md:py-6 md:text-xl md:tracking-[0.2em] md:min-w-[280px]",
};

export const Button = forwardRef<HTMLButtonElement, EliteButtonProps>(
  (
    {
      className,
      variant = 'secondary',
      size = 'md',
      isLoading = false,
      leftIcon,
      rightIcon,
      children,
      disabled,
      trackingEvent,
      trackingData,
      fluid = false,
      glowEffect = false,
      onClick,
      ...props
    },
    forwardedRef
  ) => {
    const internalRef = useRef<HTMLButtonElement>(null);
    useImperativeHandle(forwardedRef, () => internalRef.current as HTMLButtonElement);

    const { isEnabled: remoteGlowEnabled } = useFeatureFlag('enable_glow_effect', true);
    const isDisabled = Boolean(disabled || isLoading);
    const isFullWidth = fluid || Boolean(className?.includes('w-full'));

    const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
      if (isDisabled) {
        e.preventDefault();
        return;
      }

      if (trackingEvent) {
        tracker.track(trackingEvent, { ...trackingData, component: 'EliteButton' });
      }

      if (onClick) onClick(e);
    };

    const baseClasses =
      "relative inline-flex items-center justify-center uppercase cursor-pointer transition-[color,background-color,border-color,box-shadow,transform,opacity] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:focus-visible:outline-[#9A6F0C] active:scale-[0.98] motion-reduce:transform-none motion-reduce:active:scale-100 overflow-hidden rounded-[1.25rem] group z-10 whitespace-nowrap";

    return (
      <div className={cn("relative z-10", isFullWidth ? "w-full" : "inline-block")}>
        <button
          ref={internalRef}
          type="button"
          disabled={isDisabled}
          aria-disabled={isDisabled}
          aria-busy={isLoading}
          className={cn(
            baseClasses,
            variantStyles[variant],
            sizeStyles[size],
            isFullWidth && "w-full",
            glowEffect &&
              remoteGlowEnabled &&
              !isDisabled &&
              "ring-1 ring-[#D4AF37]/25 [[data-theme=pearl]_&]:ring-[#9A6F0C]/25",
            isDisabled && "opacity-50 cursor-not-allowed saturate-0 transform-none active:scale-100",
            className
          )}
          onClick={handleClick}
          {...props}
        >
          <span className="flex flex-row flex-nowrap items-center justify-center gap-1.5 sm:gap-3 relative z-10 w-full whitespace-nowrap">
            {isLoading && (
              <Loader2 className="w-4 h-4 animate-spin text-current shrink-0" aria-hidden="true" />
            )}
            {!isLoading && leftIcon && (
              <span
                aria-hidden="true"
                className="group-hover:-translate-x-0.5 transition-transform duration-200 motion-reduce:transform-none flex items-center shrink-0"
              >
                {leftIcon}
              </span>
            )}

            <span className="flex-1 whitespace-nowrap text-center">{children}</span>

            {!isLoading && rightIcon && (
              <span
                aria-hidden="true"
                className="group-hover:translate-x-0.5 transition-transform duration-200 motion-reduce:transform-none flex items-center shrink-0"
              >
                {rightIcon}
              </span>
            )}
          </span>
        </button>
      </div>
    );
  }
);

export { Button as EliteButton };
Button.displayName = "EliteButton";
