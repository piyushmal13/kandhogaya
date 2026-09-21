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

  it('defaults to SHADOW mode in Phase 8', async () => {
    expect(await DistributionSafetyGuard.getExecutionMode()).toBe('SHADOW');
  });

  it('defaults to global kill switch being active', async () => {
    expect(await DistributionSafetyGuard.isGlobalKillSwitchActive()).toBe(true);
  });

  it('blocks dispatch when global kill switch is active', async () => {
    DistributionSafetyGuard.setConfigOverride({
      globalKillSwitch: true,
      mode: 'SHADOW'
    });

    await expect(DistributionSafetyGuard.assertDispatchAllowed('TELEGRAM')).rejects.toThrowError(
      DistributionSafetyViolationError
    );
    await expect(DistributionSafetyGuard.assertDispatchAllowed('TELEGRAM')).rejects.toThrow(
      /GLOBAL_KILL_SWITCH is ACTIVE/
    );
  });

  it('blocks dispatch unconditionally in SHADOW mode even if kill switch is deactivated', async () => {
    DistributionSafetyGuard.setConfigOverride({
      globalKillSwitch: false,
      mode: 'SHADOW',
      distributionEnabled: true,
      telegramEnabled: true
    });

    await expect(DistributionSafetyGuard.assertDispatchAllowed('TELEGRAM')).rejects.toThrowError(
      DistributionSafetyViolationError
    );
    await expect(DistributionSafetyGuard.assertDispatchAllowed('TELEGRAM')).rejects.toThrow(
      /mandatory SHADOW MODE/
    );
  });

  it('blocks dispatch when distribution is not enabled', async () => {
    DistributionSafetyGuard.setConfigOverride({
      globalKillSwitch: false,
      mode: 'LIVE',
      distributionEnabled: false
    });

    await expect(DistributionSafetyGuard.assertDispatchAllowed('WHATSAPP')).rejects.toThrow(
      /IFX_DISTRIBUTION_ENABLED is false/
    );
  });

  it('blocks dispatch when specific channel is not enabled', async () => {
    DistributionSafetyGuard.setConfigOverride({
      globalKillSwitch: false,
      mode: 'LIVE',
      distributionEnabled: true,
      telegramEnabled: false,
      whatsappEnabled: false
    });

    await expect(DistributionSafetyGuard.assertDispatchAllowed('TELEGRAM')).rejects.toThrow(
      /Channel TELEGRAM is not enabled/
    );
    await expect(DistributionSafetyGuard.assertDispatchAllowed('WHATSAPP')).rejects.toThrow(
      /Channel WHATSAPP is not enabled/
    );
  });

  it('enforces Phase 8 Absolute Lock regardless of parameters', async () => {
    // Even if an attacker configures all flags to true
    DistributionSafetyGuard.setConfigOverride({
      globalKillSwitch: false,
      mode: 'LIVE',
      distributionEnabled: true,
      telegramEnabled: true,
      whatsappEnabled: true
    });

    await expect(DistributionSafetyGuard.assertDispatchAllowed('TELEGRAM', undefined as any)).rejects.toThrowError(
      /LIVE mode requires explicit DispatchAuthorizationToken/
    );
  });
});
