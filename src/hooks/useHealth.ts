import { useState, useCallback } from "react";
import { useVisibilityInterval } from "./useVisibilityInterval";

export interface HealthStatus {
  db_connected: boolean;
  api_latency: number;
  error_rate: number;
  status: "OPTIMAL" | "DEGRADED" | "DOWN";
}

/**
 * useHealth Hook
 * Visibility-gated system health probe routed through cached/lightweight API health endpoint.
 */
export const useHealth = () => {
  const [health, setHealth] = useState<HealthStatus>({
    db_connected: true,
    api_latency: 0,
    error_rate: 0,
    status: "OPTIMAL"
  });

  const checkHealth = useCallback(async () => {
    const start = Date.now();
    try {
      const res = await fetch("/api/health");
      const latency = Date.now() - start;

      if (!res.ok) throw new Error(`HTTP ${res.status}`);

      setHealth({
        db_connected: true,
        api_latency: latency,
        error_rate: 0,
        status: latency < 1500 ? "OPTIMAL" : "DEGRADED"
      });
    } catch {
      setHealth({
        db_connected: false,
        api_latency: 0,
        error_rate: 100,
        status: "DOWN"
      });
    }
  }, []);

  useVisibilityInterval(checkHealth, 180_000, { minFocusGapMs: 60_000 });

  return { health, refresh: checkHealth };
};
