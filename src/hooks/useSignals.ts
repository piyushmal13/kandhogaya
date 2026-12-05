import { useQuery } from '@tanstack/react-query';
import { signalService } from '../services/signalService';
import { Intelligence } from '../types';
export type { Intelligence };

/**
 * Atomic Intelligence Stream Hook
 * Fetches the latest algorithmic intelligence with a 5-second polling interval.
 */
export function useSignals() {
  return useQuery({
    queryKey: ['pulse_intelligence'],
    queryFn: () => signalService.getSignals(),
    // Visibility-gated polling: preserves fresh feed without saturating origin at 10k+ open tabs
    refetchInterval: 60000,
    refetchIntervalInBackground: false,
    staleTime: 45000,
    retry: 2,
    // Prevent UI crash on single node failure
    meta: {
      errorMessage: 'Failed to synchronize with Alpha Stream',
    },
  });
}
