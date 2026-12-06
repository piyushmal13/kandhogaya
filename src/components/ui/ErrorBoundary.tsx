import React, { Component, ErrorInfo } from "react";
import { RefreshCw, AlertTriangle } from "lucide-react";
import { Sentry } from "../../lib/sentry";

interface ErrorBoundaryProps { children: React.ReactNode; fallback?: React.ReactNode; }
interface State { hasError: boolean; errorId: string | null; }

/** Isolates rendering failures and presents a recoverable institutional state. */
export class ErrorBoundary extends Component<ErrorBoundaryProps, State> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorId: null };
  }
  static getDerivedStateFromError(): State {
    const errorId = "ERR-" + Date.now().toString(36).toUpperCase();
    return { hasError: true, errorId };
  }
  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    if (import.meta.env.DEV) console.error("[ErrorBoundary] Caught:", error, errorInfo);
    Sentry.captureException(error, { extra: errorInfo as any });
  }
  private readonly handleReload = () => {
    this.setState({ hasError: false, errorId: null });
    globalThis.location.reload();
  };
  render() {
    if (this.state.hasError) {
      if (this.props.fallback) return this.props.fallback;
      return (
        <main
          role="alert"
          aria-live="assertive"
          className="min-h-[70vh] bg-[var(--fi-canvas)] text-[var(--fi-ink)] flex items-center justify-center px-5 py-16"
        >
          <div className="max-w-md w-full text-center rounded-3xl border border-[var(--fi-border)] bg-[var(--fi-surface)] p-8 shadow-2xl">
            <div className="w-14 h-14 rounded-2xl bg-[#D4AF37]/12 border border-[#D4AF37]/25 flex items-center justify-center mx-auto mb-6">
              <AlertTriangle className="w-7 h-7 text-[var(--fi-gold)]" aria-hidden="true" />
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-[var(--fi-ink)] tracking-tight mb-3">
              This view needs a refresh
            </h1>
            <p className="text-[var(--fi-ink-soft)] text-sm leading-relaxed mb-3">
              An unexpected rendering issue interrupted this section. Your other account and site areas remain available.
            </p>
            {this.state.errorId && (
              <p className="text-[10px] font-mono text-[var(--fi-ink-muted)] mb-7">
                Reference: {this.state.errorId}
              </p>
            )}
            <button
              type="button"
              onClick={this.handleReload}
              className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 px-6 py-3 bg-[#D4AF37] text-[#05070B] font-bold rounded-xl hover:bg-[#E6C25A] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#D4AF37] transition-colors text-sm"
            >
              <RefreshCw className="w-4 h-4" aria-hidden="true" /> Reload view
            </button>
            <a
              href="/"
              className="block mt-5 text-xs text-[var(--fi-ink-muted)] hover:text-[var(--fi-gold)] transition-colors"
            >
              Back to IFXTrades home
            </a>
          </div>
        </main>
      );
    }
    return this.props.children;
  }
}
