/**
 * iFXTrades OS  -  Hook for Homepage Intelligence Data
 * Location: /src/hooks/useHomepageIntelligence.ts
 */

import { useState, useEffect } from 'react';
import { HomepageIntelligence } from '../../ifx-os/website/contracts/types';
import { websiteIntelligenceAdapter } from '../../ifx-os/website/adapters/websiteAdapter';

export function useHomepageIntelligence(): {
  data: HomepageIntelligence | null;
  isLoading: boolean;
  error: Error | null;
  refetch: () => Promise<void>;
} {
  const [data, setData] = useState<HomepageIntelligence | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const fetchData = async () => {
    try {
      setIsLoading(true);
      // In SPA environment, query via website intelligence adapter directly or fetch from /api/intelligence/home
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
  };

  useEffect(() => {
    fetchData();
    // Poll every 45 seconds for fresh macro intelligence
    const interval = setInterval(fetchData, 45000);
    return () => clearInterval(interval);
  }, []);

  return {
    data,
    isLoading,
    error,
    refetch: fetchData
  };
}
