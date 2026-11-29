/**
 * iFXTrades OS  -  React Hook for Phase 7 Feature Flags
 * Location: /src/hooks/useIfxFlags.ts
 */

import { useState, useEffect } from 'react';
import { getIfxFlags, IfxOsFeatureFlags } from '../config/ifxFlags';

export function useIfxFlags(): {
  flags: IfxOsFeatureFlags;
  isWebsiteEnabled: boolean;
  isHomeIntelligenceEnabled: boolean;
  isMarketDataEnabled: boolean;
  isEditorialEnabled: boolean;
  isEconomicCalendarEnabled: boolean;
  isLegacySimulationsDisabled: boolean;
} {
  const [flags, setFlags] = useState<IfxOsFeatureFlags>(() => getIfxFlags());

  useEffect(() => {
    // Re-evaluate on query string changes or popstate
    const update = () => setFlags(getIfxFlags());
    window.addEventListener('popstate', update);
    return () => window.removeEventListener('popstate', update);
  }, []);

  return {
    flags,
    isWebsiteEnabled: flags.IFX_OS_WEBSITE,
    isHomeIntelligenceEnabled: flags.IFX_OS_WEBSITE && flags.IFX_OS_HOME_INTELLIGENCE,
    isMarketDataEnabled: flags.IFX_OS_MARKET_DATA,
    isEditorialEnabled: flags.IFX_OS_EDITORIAL,
    isEconomicCalendarEnabled: flags.IFX_OS_ECONOMIC_CALENDAR,
    isLegacySimulationsDisabled: flags.IFX_OS_LEGACY_SIMULATIONS_DISABLED
  };
}
