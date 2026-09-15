/**
 * iFXTrades OS — Distribution Safety Guard Test Suite
 * Location: /ifx-os/engine/distribution/__tests__/safetyGuard.test.ts
 */

import { describe, expect, it, beforeEach, afterEach } from 'vitest';
import {
  DistributionSafetyGuard,
  DistributionSafetyViolationError
} from '../safety/distributionSafetyGuard';

describe('DistributionSafetyGuard (Absolute Publication Lock)', () => {
  beforeEach(() => {
    DistributionSafetyGuard.resetConfig();
  });

  afterEach(() => {
    DistributionSafetyGuard.resetConfig();
  });

  it('defaults to SHADOW mode in Phase 8', () => {
    expect(DistributionSafetyGuard.getExecutionMode()).toBe('SHADOW');
  });

  it('defaults to global kill switch being active', () => {
    expect(DistributionSafetyGuard.isGlobalKillSwitchActive()).toBe(true);
  });

  it('blocks dispatch when global kill switch is active', () => {
    DistributionSafetyGuard.setConfigOverride({
      globalKillSwitch: true,
      mode: 'SHADOW'
    });

    expect(() => DistributionSafetyGuard.assertDispatchAllowed('TELEGRAM')).toThrowError(
      DistributionSafetyViolationError
    );
    expect(() => DistributionSafetyGuard.assertDispatchAllowed('TELEGRAM')).toThrow(
      /GLOBAL_KILL_SWITCH is ACTIVE/
    );
  });

  it('blocks dispatch unconditionally in SHADOW mode even if kill switch is deactivated', () => {
    DistributionSafetyGuard.setConfigOverride({
      globalKillSwitch: false,
      mode: 'SHADOW',
      distributionEnabled: true,
      telegramEnabled: true
    });

    expect(() => DistributionSafetyGuard.assertDispatchAllowed('TELEGRAM')).toThrowError(
      DistributionSafetyViolationError
    );
    expect(() => DistributionSafetyGuard.assertDispatchAllowed('TELEGRAM')).toThrow(
      /mandatory SHADOW MODE/
    );
  });

  it('blocks dispatch when distribution is not enabled', () => {
    DistributionSafetyGuard.setConfigOverride({
      globalKillSwitch: false,
      mode: 'LIVE',
      distributionEnabled: false
    });

    expect(() => DistributionSafetyGuard.assertDispatchAllowed('WHATSAPP')).toThrow(
      /IFX_DISTRIBUTION_ENABLED is false/
    );
  });

  it('blocks dispatch when specific channel is not enabled', () => {
    DistributionSafetyGuard.setConfigOverride({
      globalKillSwitch: false,
      mode: 'LIVE',
      distributionEnabled: true,
      telegramEnabled: false,
      whatsappEnabled: false
    });

    expect(() => DistributionSafetyGuard.assertDispatchAllowed('TELEGRAM')).toThrow(
      /Channel TELEGRAM is not enabled/
    );
    expect(() => DistributionSafetyGuard.assertDispatchAllowed('WHATSAPP')).toThrow(
      /Channel WHATSAPP is not enabled/
    );
  });

  it('enforces Phase 8 Absolute Lock regardless of parameters', () => {
    // Even if an attacker configures all flags to true
    DistributionSafetyGuard.setConfigOverride({
      globalKillSwitch: false,
      mode: 'LIVE',
      distributionEnabled: true,
      telegramEnabled: true,
      whatsappEnabled: true
    });

    expect(() => DistributionSafetyGuard.assertDispatchAllowed('TELEGRAM', undefined as any)).toThrowError(
      /LIVE mode requires explicit DispatchAuthorizationToken/
    );
  });
});
