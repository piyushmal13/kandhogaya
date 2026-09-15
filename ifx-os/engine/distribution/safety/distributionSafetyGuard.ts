/**
 * iFXTrades OS — Distribution Safety Guard & Absolute Publication Lock
 * Location: /ifx-os/engine/distribution/safety/distributionSafetyGuard.ts
 * 
 * Enforces MANDATORY SHADOW MODE and hard-blocks any real external send.
 * Phase 8 Safety Rule: Zero network dispatch allowed under any circumstance.
 */

import { DistributionChannel, ExecutionMode } from '../../../contracts/distribution';

export class DistributionSafetyViolationError extends Error {
  public readonly code: string;
  public readonly channel?: DistributionChannel;
  public readonly mode: ExecutionMode;

  constructor(message: string, code = 'DISTRIBUTION_SAFETY_VIOLATION', channel?: DistributionChannel, mode: ExecutionMode = 'SHADOW') {
    super(`[DISTRIBUTION SAFETY LOCK] ${message}`);
    this.name = 'DistributionSafetyViolationError';
    this.code = code;
    this.channel = channel;
    this.mode = mode;
    Object.setPrototypeOf(this, DistributionSafetyViolationError.prototype);
  }
}

export interface DistributionGuardConfig {
  mode: ExecutionMode;
  globalKillSwitch: boolean;
  distributionEnabled: boolean;
  telegramEnabled: boolean;
  whatsappEnabled: boolean;
}

export class DistributionSafetyGuard {
  private static configOverride: Partial<DistributionGuardConfig> | null = null;

  /**
   * Resolves current active execution mode.
   * Default in Phase 8 is strictly 'SHADOW'.
   */
  static getExecutionMode(): ExecutionMode {
    if (this.configOverride?.mode) {
      return this.configOverride.mode;
    }
    const envMode = process.env.IFX_DISTRIBUTION_MODE?.toUpperCase();
    if (envMode === 'LIVE' || envMode === 'PREVIEW' || envMode === 'DISABLED') {
      // In Phase 8, LIVE is forbidden unless explicit override is injected in testing
      return envMode as ExecutionMode;
    }
    return 'SHADOW';
  }

  /**
   * Evaluates if global kill switch is active.
   * In Phase 8, default is ACTIVE (true).
   */
  static isGlobalKillSwitchActive(): boolean {
    if (this.configOverride?.globalKillSwitch !== undefined) {
      return this.configOverride.globalKillSwitch;
    }
    // Default to true (safe) unless explicitly 'false'
    const envVal = process.env.IFX_GLOBAL_KILL_SWITCH;
    if (envVal === 'false' || envVal === '0') {
      return false;
    }
    return true; // Default kill switch active
  }

  /**
   * Checks if distribution engine is enabled.
   */
  static isDistributionEnabled(): boolean {
    if (this.configOverride?.distributionEnabled !== undefined) {
      return this.configOverride.distributionEnabled;
    }
    return process.env.IFX_DISTRIBUTION_ENABLED === 'true';
  }

  /**
   * Checks if specific channel is enabled.
   */
  static isChannelEnabled(channel: DistributionChannel): boolean {
    if (channel === 'TELEGRAM') {
      if (this.configOverride?.telegramEnabled !== undefined) {
        return this.configOverride.telegramEnabled;
      }
      return process.env.IFX_TELEGRAM_ENABLED === 'true';
    }
    if (channel === 'WHATSAPP') {
      if (this.configOverride?.whatsappEnabled !== undefined) {
        return this.configOverride.whatsappEnabled;
      }
      return process.env.IFX_WHATSAPP_ENABLED === 'true';
    }
    return false;
  }

  /**
   * Absolute Publication Lock:
   * Asserts that external dispatch is allowed.
   * In Phase 8, this ALWAYS throws a DistributionSafetyViolationError.
   * 
   * This is called by every provider's sendMessage() before any network call.
   */
  static assertDispatchAllowed(channel?: DistributionChannel): void {
    const mode = this.getExecutionMode();

    // 1. Global Kill Switch Check
    if (this.isGlobalKillSwitchActive()) {
      throw new DistributionSafetyViolationError(
        'Dispatch blocked: IFX_GLOBAL_KILL_SWITCH is ACTIVE. External communication prohibited.',
        'GLOBAL_KILL_SWITCH_ACTIVE',
        channel,
        mode
      );
    }

    // 2. Execution Mode Check
    if (mode === 'SHADOW') {
      throw new DistributionSafetyViolationError(
        'Dispatch blocked: System is running in mandatory SHADOW MODE. Real dispatch is strictly forbidden.',
        'SHADOW_MODE_HARD_BLOCK',
        channel,
        mode
      );
    }

    if (mode === 'DISABLED') {
      throw new DistributionSafetyViolationError(
        'Dispatch blocked: System execution mode is DISABLED.',
        'DISTRIBUTION_MODE_DISABLED',
        channel,
        mode
      );
    }

    // 3. Distribution Enabled Check
    if (!this.isDistributionEnabled()) {
      throw new DistributionSafetyViolationError(
        'Dispatch blocked: IFX_DISTRIBUTION_ENABLED is false.',
        'DISTRIBUTION_NOT_ENABLED',
        channel,
        mode
      );
    }

    // 4. Channel Enabled Check
    if (channel && !this.isChannelEnabled(channel)) {
      throw new DistributionSafetyViolationError(
        `Dispatch blocked: Channel ${channel} is not enabled.`,
        'CHANNEL_NOT_ENABLED',
        channel,
        mode
      );
    }

    // In Phase 8, even if someone attempts to configure LIVE, Phase 8 hard-lock blocks it:
    throw new DistributionSafetyViolationError(
      'Dispatch blocked: Phase 8 Absolute Publication Lock is in effect. No live sends permitted under any configuration.',
      'PHASE_8_ABSOLUTE_LOCK',
      channel,
      mode
    );
  }

  /**
   * Testing hook to configure overrides for unit testing.
   */
  static setConfigOverride(override: Partial<DistributionGuardConfig> | null): void {
    this.configOverride = override;
  }

  /**
   * Resets configuration overrides.
   */
  static resetConfig(): void {
    this.configOverride = null;
  }
}
