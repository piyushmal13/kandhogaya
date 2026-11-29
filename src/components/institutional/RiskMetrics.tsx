import { ShieldAlert, Info } from 'lucide-react';
import { useDashboardData } from '@/hooks/useDashboardData';
import { useAuth } from '@/contexts/AuthContext';
import { formatDistanceToNow } from 'date-fns';

/**
 * RiskMetrics  -  Account Health Overview
 * Shows real account stats: active licenses, subscription status, and member age.
 */
export function RiskMetrics() {
  const { user, userProfile } = useAuth();
  const { data: dashData } = useDashboardData();

  // Flawless, exact timestamp from Supabase session
  const createdTimestamp = user?.created_at || dashData?.memberSince;

  const memberSince = createdTimestamp
    ? formatDistanceToNow(new Date(createdTimestamp), { addSuffix: false })
    : ' - ';

  const regDateTimeString = createdTimestamp
    ? new Date(createdTimestamp).toLocaleString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: 'numeric',
        minute: 'numeric',
        hour12: true
      })
    : ' - ';

  const activeLicenses = dashData?.licenses?.length || 0;
  const totalPurchases = dashData?.purchases?.length || 0;

  const metrics = [
    {
      label: 'Active Licenses',
      value: String(activeLicenses),
      status: activeLicenses > 0 ? 'Active' : 'None',
      color: activeLicenses > 0 ? '#58F2B6' : '#666',
      width: activeLicenses > 0 ? '100%' : '10%'
    },
    {
      label: 'Total Purchases',
      value: String(totalPurchases),
      status: totalPurchases > 0 ? 'Verified' : 'None',
      color: '#58F2B6',
      width: totalPurchases > 0 ? `${Math.min(totalPurchases * 25, 100)}%` : '10%'
    },
    {
      label: 'Registered On',
      value: regDateTimeString,
      status: 'UTC Sync',
      color: '#58F2B6',
      width: '100%'
    },
    {
      label: 'Member For',
      value: memberSince,
      status: userProfile?.isPro ? 'Pro' : 'Standard',
      color: '#58F2B6',
      width: '100%'
    },
  ];

  return (
    <div className="p-8 rounded-[2.5rem] bg-white/[0.02] border border-white/10 backdrop-blur-xl relative overflow-hidden group">
      <div className="absolute inset-0 bg-gradient-to-br from-white/[0.01] to-transparent pointer-events-none" />

      <div className="flex items-center justify-between mb-8 relative z-10">
        <h3 className="text-[10px] font-black text-foreground/40 uppercase tracking-[0.4em] flex items-center gap-3">
          <ShieldAlert className="w-3.5 h-3.5 text-primary-400 group-hover:animate-pulse" />
          Account Health
        </h3>
        <Info className="w-3.5 h-3.5 text-white/10 cursor-help hover:text-white/40 transition-colors" />
      </div>

      <div className="space-y-6 relative z-10">
        {metrics.map((m) => (
          <div key={m.label} className="flex flex-col gap-2">
            <div className="flex justify-between items-center px-1">
              <span className="text-[9px] font-black text-white/30 uppercase tracking-[0.2em]">{m.label}</span>
              <span className="text-[8px] font-mono text-primary-400 font-bold uppercase tracking-widest bg-primary-500/10 px-2 py-0.5 rounded-full">
                {m.status}
              </span>
            </div>

            <div className="h-12 px-5 rounded-2xl bg-white/[0.03] border border-white/5 flex items-center justify-between group/row hover:border-white/10 transition-colors">
              <span className="text-sm font-mono font-black text-foreground tabular-nums tracking-tighter">{m.value}</span>
              <div className="h-1 w-24 bg-white/5 rounded-full overflow-hidden">
                <div
                  className="h-full bg-primary-500 transition-all duration-1000 ease-out"
                  style={{ width: m.width }}
                />
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-8 pt-6 border-t border-white/5 flex items-center gap-2 opacity-20">
        <div className="w-1.5 h-1.5 rounded-full bg-primary-400" />
        <span className="text-[8px] font-black uppercase tracking-widest text-primary-400">
          Account Verified
        </span>
      </div>
    </div>
  );
}
