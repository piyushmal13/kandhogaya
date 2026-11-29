/**
 * iFXTrades OS  -  Centralized Feature Flags & Safe Rollout Controls
 * Location: /src/config/ifxFlags.ts
 * 
 * Provides runtime and environment-based controls for Phase 7 website integration.
 * Guarantees zero-redeploy instant rollback to legacy components if required.
 */

export interface IfxOsFeatureFlags {
  /** Master toggle for all Phase 7 OS website experiences */
  IFX_OS_WEBSITE: boolean;
  /** Intelligence Pulse & Top Macro Driver section on homepage */
  IFX_OS_HOME_INTELLIGENCE: boolean;
  /** Genuine market data provider feed (zero synthetic jitter) */
  IFX_OS_MARKET_DATA: boolean;
  /** Canonical Phase 6 editorial research articles */
  IFX_OS_EDITORIAL: boolean;
  /** Canonical macroeconomic calendar releases */
  IFX_OS_ECONOMIC_CALENDAR: boolean;
  /** Disables legacy simulated elements (fake MT5, fake win-rates, fake testimonials) */
  IFX_OS_LEGACY_SIMULATIONS_DISABLED: boolean;
}

/**
 * Default safe baseline configuration.
 * When VITE_IFX_OS_WEBSITE is not set, defaults to true in development,
 * respecting safe fallback logic.
 */
const DEFAULT_FLAGS: IfxOsFeatureFlags = {
  IFX_OS_WEBSITE: true,
  IFX_OS_HOME_INTELLIGENCE: true,
  IFX_OS_MARKET_DATA: true,
  IFX_OS_EDITORIAL: true,
  IFX_OS_ECONOMIC_CALENDAR: true,
  IFX_OS_LEGACY_SIMULATIONS_DISABLED: true
};

/**
 * Resolves an environment variable boolean safely.
 */
function resolveEnvBool(key: string, defaultValue: boolean): boolean {
  if (typeof import.meta === 'undefined' || !import.meta.env) {
    return defaultValue;
  }
  const val = import.meta.env[key];
  if (val === undefined || val === null || val === '') {
    return defaultValue;
  }
  if (val === 'false' || val === '0' || val === false) {
    return false;
  }
  if (val === 'true' || val === '1' || val === true) {
    return true;
  }
  return defaultValue;
}

/**
 * Resolves query parameter overrides for internal reviewer inspection.
 * Example: ?ifx_legacy=true forces legacy UI for testing rollback.
 */
function resolveUrlOverride(): Partial<IfxOsFeatureFlags> {
  if (typeof window === 'undefined' || !window.location) {
    return {};
  }
  try {
    const params = new URLSearchParams(window.location.search);
    const overrides: Partial<IfxOsFeatureFlags> = {};

    if (params.get('ifx_legacy') === 'true') {
      overrides.IFX_OS_WEBSITE = false;
      overrides.IFX_OS_LEGACY_SIMULATIONS_DISABLED = false;
    }
    if (params.get('ifx_preview') === 'true') {
      overrides.IFX_OS_WEBSITE = true;
      overrides.IFX_OS_HOME_INTELLIGENCE = true;
      overrides.IFX_OS_MARKET_DATA = true;
      overrides.IFX_OS_EDITORIAL = true;
    }
    return overrides;
  } catch {
    return {};
  }
}

/**
 * Get the current resolved feature flags.
 */
export function getIfxFlags(): IfxOsFeatureFlags {
  const envFlags: IfxOsFeatureFlags = {
    IFX_OS_WEBSITE: resolveEnvBool('VITE_IFX_OS_WEBSITE', DEFAULT_FLAGS.IFX_OS_WEBSITE),
    IFX_OS_HOME_INTELLIGENCE: resolveEnvBool('VITE_IFX_OS_HOME_INTELLIGENCE', DEFAULT_FLAGS.IFX_OS_HOME_INTELLIGENCE),
    IFX_OS_MARKET_DATA: resolveEnvBool('VITE_IFX_OS_MARKET_DATA', DEFAULT_FLAGS.IFX_OS_MARKET_DATA),
    IFX_OS_EDITORIAL: resolveEnvBool('VITE_IFX_OS_EDITORIAL', DEFAULT_FLAGS.IFX_OS_EDITORIAL),
    IFX_OS_ECONOMIC_CALENDAR: resolveEnvBool('VITE_IFX_OS_ECONOMIC_CALENDAR', DEFAULT_FLAGS.IFX_OS_ECONOMIC_CALENDAR),
    IFX_OS_LEGACY_SIMULATIONS_DISABLED: resolveEnvBool(
      'VITE_IFX_OS_LEGACY_SIMULATIONS_DISABLED',
      DEFAULT_FLAGS.IFX_OS_LEGACY_SIMULATIONS_DISABLED
    )
  };

  const overrides = resolveUrlOverride();
  return { ...envFlags, ...overrides };
}

/**
 * Convenience accessor for a single flag.
 */
export function isIfxFlagEnabled(flag: keyof IfxOsFeatureFlags): boolean {
  const flags = getIfxFlags();
  return Boolean(flags[flag]);
}
