import { Skeleton } from "../ui/Skeleton";

/**
 * Institutional Route Loading State (v2.0 - One Page Terminal)
 * Prevents navigation flashes by providing a mirrored loading state 
 * for the new 'Royale Noir' layout hierarchy.
 */
export function InstitutionalSkeleton() {
  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col pt-24">
      <div className="w-full max-w-7xl mx-auto px-6 mb-10 flex items-center justify-between">
         <div className="space-y-3">
            <Skeleton height="12px" width="120px" className="rounded-full bg-slate-200" />
            <Skeleton height="36px" width="280px" className="rounded-xl bg-slate-200" />
         </div>
         <Skeleton height="42px" width="120px" className="rounded-xl bg-slate-200" />
      </div>
      <main className="flex-1 w-full max-w-7xl mx-auto px-6 space-y-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-6">
            <Skeleton height="260px" className="rounded-2xl w-full bg-slate-200/80" />
            <div className="grid grid-cols-2 gap-6">
              <Skeleton height="110px" className="rounded-2xl bg-slate-200/70" />
              <Skeleton height="110px" className="rounded-2xl bg-slate-200/70" />
            </div>
          </div>
          <div className="space-y-6">
             <Skeleton height="320px" className="rounded-2xl w-full bg-slate-200/80" />
          </div>
        </div>
      </main>
    </div>
  );
}
