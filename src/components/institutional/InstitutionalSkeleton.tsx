import { Skeleton } from "../ui/Skeleton";

/**
 * Dual-Theme Institutional Route Loading State
 * Automatically adapts to OS light (Pearl) or dark (Obsidian) without flashing.
 */
export function InstitutionalSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading page"
      className="fi-skeleton-shell min-h-screen flex flex-col pt-24 pb-16"
    >
      <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 mb-10 flex items-center justify-between gap-4">
        <div className="space-y-3 min-w-0">
          <Skeleton height="12px" className="w-28 rounded-full" />
          <Skeleton height="36px" className="w-52 sm:w-72 rounded-xl" />
        </div>
        <Skeleton height="42px" className="w-24 sm:w-32 shrink-0 rounded-xl" />
      </div>
      <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 space-y-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-6">
            <Skeleton height="260px" className="rounded-2xl w-full" />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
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
