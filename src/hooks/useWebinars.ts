import { useQuery } from '@tanstack/react-query';
import { useFeatureFlag } from './useFeatureFlag';
import { webinarService } from '@/services/webinarService';

export function useWebinars() {
  const { isEnabled: enableRealtime } = useFeatureFlag('webinar_realtime_updates', true);

  return useQuery({
    queryKey: ['webinars'],
    queryFn: async () => {
      return await webinarService.getWebinars();
    },
    refetchInterval: enableRealtime ? 120000 : false,
    refetchIntervalInBackground: false,
    staleTime: 60000,
  });
}

export function useLiveWebinar() {
  return useQuery({
    queryKey: ['webinars', 'live'],
    queryFn: async () => {
      const webinars = await webinarService.getWebinars();
      return webinars.find(w => w.status === 'live') || null;
    },
    refetchInterval: 45000,
    refetchIntervalInBackground: false,
    staleTime: 30000,
  });
}

export function useWebinar(id: string | undefined) {
  return useQuery({
    queryKey: ['webinar', id],
    queryFn: async () => {
      if (!id) return null;
      return await webinarService.getWebinarById(id);
    },
    enabled: !!id,
    staleTime: 60000,
    refetchInterval: 60000,
    refetchIntervalInBackground: false,
  });
}
