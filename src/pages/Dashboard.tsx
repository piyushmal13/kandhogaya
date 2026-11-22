import React from 'react';
import { DashboardLayout } from '@/components/institutional/DashboardLayout';
import { PortfolioValue } from '@/components/institutional/PortfolioValue';
import { DashboardPromo } from '@/components/institutional/DashboardPromo';
import { QuickActions } from '@/components/institutional/QuickActions';
import { AffiliateSnapshot } from '@/components/institutional/AffiliateSnapshot';
import { RecentActivity } from '@/components/institutional/RecentActivity';
import { WebinarAccessPanel } from '@/components/institutional/WebinarAccessPanel';
import { LicenseVault } from '@/components/institutional/LicenseVault';
import { PendingOrders } from '@/components/institutional/PendingOrders';
import { PageMeta } from '@/components/site/PageMeta';
import { tracker } from '@/core/tracker';
import { BloombergTerminal } from '@/components/dashboard/BloombergTerminal';
import { cn } from '@/utils/cn';
import { ErrorBoundary } from '@/components/ui/ErrorBoundary';

const DashboardModuleBoundary = ({ children }: { children: React.ReactNode }) => (
  <ErrorBoundary fallback={
    <div role="status" className="rounded-2xl border border-[#D4AF37]/15 bg-[#0D121D]/70 p-5 text-sm text-slate-400">
      <span className="block text-[10px] font-bold uppercase tracking-[0.16em] text-[#D4AF37] mb-2">Module paused</span>
      This dashboard module is temporarily unavailable. Other modules remain active.
    </div>
  }>
    {children}
  </ErrorBoundary>
);

/**
 * Dashboard (v2.0) - The Client Portal
 * 
 * Centralized hub for clients to manage their assets, active licenses,
 * pending orders, and affiliate program statistics.
 */
export const Dashboard = () => {
  const [viewMode, setViewMode] = React.useState<"standard" | "terminal">("standard");

  React.useEffect(() => {
    tracker.track("page_view", { surface: "client_portal_dashboard" });
  }, []);

  return (
    <>
      <PageMeta 
        title="Client Portal | IFX Trades"
        description="Your institutional hub for asset management, performance tracking, and partnership tools."
        path="/dashboard"
      />
      
      <DashboardLayout>
        {/* Terminal / Standard Toggle Selection Bar */}
        <div className="flex justify-end mb-8">
          <div className="inline-flex p-1 bg-white/[0.01] border border-white/5 rounded-2xl backdrop-blur-xl relative z-20">
            <button
              onClick={() => setViewMode("standard")}
              className={cn(
                "px-6 py-2.5 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all duration-500",
                viewMode === "standard"
                  ? "bg-blue-500 text-black shadow-xl shadow-blue-500/10"
                  : "text-gray-500 hover:text-white"
              )}
            >
              Standard Grid
            </button>
            <button
              onClick={() => setViewMode("terminal")}
              className={cn(
                "px-6 py-2.5 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all duration-500",
                viewMode === "terminal"
                  ? "bg-amber-500 text-black shadow-xl shadow-amber-500/10"
                  : "text-gray-500 hover:text-white"
              )}
            >
              Bloomberg Terminal
            </button>
          </div>
        </div>

        {viewMode === "standard" ? (
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-8">
            {/* PRIMARY SURFACE (2/3) */}
            <div className="xl:col-span-2 space-y-8">
              <DashboardModuleBoundary><PendingOrders /></DashboardModuleBoundary>
              <DashboardModuleBoundary><PortfolioValue /></DashboardModuleBoundary>
              <DashboardModuleBoundary><DashboardPromo /></DashboardModuleBoundary>
            </div>
            
            {/* RIGHT RAIL (1/3) */}
            <div className="space-y-8">
              <DashboardModuleBoundary><QuickActions /></DashboardModuleBoundary>
              <DashboardModuleBoundary><AffiliateSnapshot /></DashboardModuleBoundary>
              <DashboardModuleBoundary><WebinarAccessPanel /></DashboardModuleBoundary>
              <DashboardModuleBoundary><LicenseVault /></DashboardModuleBoundary>
              <DashboardModuleBoundary><RecentActivity /></DashboardModuleBoundary>
            </div>
          </div>
        ) : (
          <DashboardModuleBoundary><BloombergTerminal /></DashboardModuleBoundary>
        )}
      </DashboardLayout>
    </>
  );
};

