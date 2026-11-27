import React, { forwardRef } from "react";
import { AlertCircle, CheckCircle2, ChevronDown, Loader2 } from "lucide-react";
import { cn } from "../../utils/cn";

export interface IfxFormCardProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
}

export const IfxFormCard: React.FC<IfxFormCardProps> = ({
  children,
  className,
  ...props
}) => (
  <div
    className={cn(
      "rounded-2xl border border-[#D4AF37]/25 bg-[#0D121D] p-5 sm:p-7 shadow-[0_24px_60px_rgba(0,0,0,0.65)]",
      className
    )}
    {...props}
  >
    {children}
  </div>
);

export interface IfxFieldLabelProps
  extends React.LabelHTMLAttributes<HTMLLabelElement> {
  requiredMark?: boolean;
  rightSlot?: React.ReactNode;
}

export const IfxFieldLabel: React.FC<IfxFieldLabelProps> = ({
  children,
  requiredMark,
  rightSlot,
  className,
  ...props
}) => (
  <div className="mb-1.5 flex items-center justify-between gap-2">
    <label
      className={cn(
        "block text-xs font-semibold tracking-wide text-[#CBD5E1]",
        className
      )}
      {...props}
    >
      <span>{children}</span>
      {requiredMark ? (
        <span className="ml-1 text-[#D4AF37]" aria-hidden="true">
          *
        </span>
      ) : null}
    </label>
    {rightSlot ? <div className="shrink-0">{rightSlot}</div> : null}
  </div>
);

const BASE_CONTROL_CLASSES =
  "w-full min-h-[44px] rounded-xl border bg-[#06080D] px-3.5 py-2.5 text-base sm:text-sm text-[#F8FAFC] placeholder:text-[#94A3B8]/80 outline-none transition-colors focus:border-[#D4AF37] focus:ring-1 focus:ring-[#D4AF37]/40 disabled:cursor-not-allowed disabled:opacity-50";

export interface IfxInputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {
  leftIcon?: React.ReactNode;
  error?: string;
}

export const IfxInput = forwardRef<HTMLInputElement, IfxInputProps>(
  ({ leftIcon, error, className, ...props }, ref) => (
    <div className="w-full">
      <div className="relative">
        {leftIcon ? (
          <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#94A3B8]">
            {leftIcon}
          </span>
        ) : null}
        <input
          ref={ref}
          aria-invalid={Boolean(error) || undefined}
          className={cn(
            BASE_CONTROL_CLASSES,
            error ? "border-rose-500/60" : "border-white/15 hover:border-white/25",
            leftIcon ? "pl-10" : "",
            className
          )}
          {...props}
        />
      </div>
      {error ? (
        <p className="mt-1 text-xs text-rose-400" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  )
);
IfxInput.displayName = "IfxInput";

export interface IfxSelectProps
  extends React.SelectHTMLAttributes<HTMLSelectElement> {
  error?: string;
}

export const IfxSelect = forwardRef<HTMLSelectElement, IfxSelectProps>(
  ({ error, className, children, ...props }, ref) => (
    <div className="w-full">
      <div className="relative">
        <select
          ref={ref}
          aria-invalid={Boolean(error) || undefined}
          className={cn(
            BASE_CONTROL_CLASSES,
            "appearance-none pr-10 [&>option]:bg-[#0D121D] [&>option]:text-[#F8FAFC]",
            error ? "border-rose-500/60" : "border-white/15 hover:border-white/25",
            className
          )}
          {...props}
        >
          {children}
        </select>
        <ChevronDown
          aria-hidden="true"
          className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#CBD5E1]"
        />
      </div>
      {error ? (
        <p className="mt-1 text-xs text-rose-400" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  )
);
IfxSelect.displayName = "IfxSelect";

export interface IfxTextareaProps
  extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  error?: string;
}

export const IfxTextarea = forwardRef<HTMLTextAreaElement, IfxTextareaProps>(
  ({ error, className, rows = 3, ...props }, ref) => (
    <div className="w-full">
      <textarea
        ref={ref}
        rows={rows}
        aria-invalid={Boolean(error) || undefined}
        className={cn(
          BASE_CONTROL_CLASSES,
          "min-h-[96px] resize-y",
          error ? "border-rose-500/60" : "border-white/15 hover:border-white/25",
          className
        )}
        {...props}
      />
      {error ? (
        <p className="mt-1 text-xs text-rose-400" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  )
);
IfxTextarea.displayName = "IfxTextarea";

export interface IfxSubmitButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  loading?: boolean;
  loadingLabel?: string;
}

export const IfxSubmitButton: React.FC<IfxSubmitButtonProps> = ({
  children,
  loading = false,
  loadingLabel = "Submitting...",
  disabled,
  className,
  type = "submit",
  ...props
}) => (
  <button
    type={type}
    disabled={disabled || loading}
    className={cn(
      "inline-flex w-full min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#D4AF37] px-5 py-3 text-sm font-bold tracking-wide text-[#06080D] shadow-[0_10px_28px_rgba(212,175,55,0.2)] transition hover:bg-[#E5C65C] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-55",
      className
    )}
    {...props}
  >
    {loading ? (
      <>
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        <span>{loadingLabel}</span>
      </>
    ) : (
      children
    )}
  </button>
);

export interface IfxFormStatusProps {
  variant: "success" | "error";
  title?: string;
  message: string;
  className?: string;
}

export const IfxFormStatus: React.FC<IfxFormStatusProps> = ({
  variant,
  title,
  message,
  className,
}) => {
  const isError = variant === "error";
  return (
    <div
      role={isError ? "alert" : "status"}
      className={cn(
        "flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-xs leading-relaxed",
        isError
          ? "border-rose-500/35 bg-rose-500/10 text-rose-200"
          : "border-[#10B981]/35 bg-[#10B981]/10 text-[#F8FAFC]",
        className
      )}
    >
      {isError ? (
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />
      ) : (
        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#10B981]" aria-hidden="true" />
      )}
      <div className="min-w-0">
        {title ? <p className="font-semibold text-[#F8FAFC]">{title}</p> : null}
        <p className="text-[#CBD5E1]">{message}</p>
      </div>
    </div>
  );
};
