/**
 * iFXTrades OS - Hook for Homepage Intelligence Data
 * Location: /src/hooks/useHomepageIntelligence.ts
 */

import { useCallback, useState } from 'react';
import type { HomepageIntelligence } from '../../ifx-os/website/contracts/types';
import { useVisibilityInterval } from './useVisibilityInterval';

const EMPTY_HOMEPAGE_INTELLIGENCE = (): HomepageIntelligence => ({
  top_driver: null,
  live_pulse: [],
  upcoming_releases: [],
  featured_research: [],
  market_snapshot: [],
  as_of: new Date().toISOString(),
});

export function useHomepageIntelligence(): {
  data: HomepageIntelligence | null;
  isLoading: boolean;
  error: Error | null;
  refetch: () => Promise<void>;
} {
  const [data, setData] = useState<HomepageIntelligence | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const fetchData = useCallback(async () => {
    try {
      setIsLoading(true);
      if (typeof window !== 'undefined' && window.location.pathname) {
        try {
          const res = await fetch('/api/intelligence/home');
          if (res.ok) {
            const json = await res.json();
            setData((json?.data || json) as HomepageIntelligence);
            setIsLoading(false);
            return;
          }
        } catch {
          // Fall through to adapter
        }
      }

      // Keep the browser fallback client-safe. The canonical adapter owns
      // server repositories and must never be bundled into the public app.
      setData(EMPTY_HOMEPAGE_INTELLIGENCE());
    } catch (err: any) {
      setError(err instanceof Error ? err : new Error(String(err)));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useVisibilityInterval(fetchData, 120_000, { minFocusGapMs: 45_000 });

  return {
    data,
    isLoading,
    error,
    refetch: fetchData
  };
}
