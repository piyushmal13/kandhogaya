import { Skeleton } from "../ui/Skeleton";

/**
 * Dual-Theme Institutional Route Loading State
 * Automatically adapts to OS light (Pearl) or dark (Obsidian) without flashing.
 */
export function InstitutionalSkeleton() {
  return (
    <div className="fi-skeleton-shell min-h-screen flex flex-col pt-24">
      <div className="w-full max-w-7xl mx-auto px-6 mb-10 flex items-center justify-between gap-4">
        <div className="space-y-3">
          <Skeleton height="12px" width="120px" className="rounded-full" />
          <Skeleton height="36px" width="280px" className="rounded-xl" />
        </div>
        <Skeleton height="42px" width="120px" className="rounded-xl" />
      </div>
      <main className="flex-1 w-full max-w-7xl mx-auto px-6 space-y-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-6">
            <Skeleton height="260px" className="rounded-2xl w-full" />
            <div className="grid grid-cols-2 gap-6">
              <Skeleton height="110px" className="rounded-2xl" />
              <Skeleton height="110px" className="rounded-2xl" />
            </div>
          </div>
          <div className="space-y-6">
            <Skeleton height="320px" className="rounded-2xl w-full" />
          </div>
        </div>
      </main>
    </div>
  );
}
