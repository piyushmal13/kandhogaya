/**
 * iFXTrades OS - Hook for Homepage Intelligence Data
 * Location: /src/hooks/useHomepageIntelligence.ts
 */

import { useCallback, useState } from 'react';
import { HomepageIntelligence } from '../../ifx-os/website/contracts/types';
import { websiteIntelligenceAdapter } from '../../ifx-os/website/adapters/websiteAdapter';
import { useVisibilityInterval } from './useVisibilityInterval';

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
            setData(json);
            setIsLoading(false);
            return;
          }
        } catch {
          // Fall through to adapter
        }
      }

      const directData = await websiteIntelligenceAdapter.getHomepageIntelligence();
      setData(directData);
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
