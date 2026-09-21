/**
 * iFXTrades OS — Distribution Safety Guard & Absolute Publication Lock
 * Location: /ifx-os/engine/distribution/safety/distributionSafetyGuard.ts
 * 
 * Enforces MANDATORY SHADOW MODE and hard-blocks any real external send.
 * Phase 8 Safety Rule: Zero network dispatch allowed under any circumstance.
 */

import fs from 'fs';
import path from 'path';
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
  private static freezeFilePath = path.join(process.cwd(), 'ifx-os', 'state', 'distribution_frozen.json');

  /**
   * Resolves current active execution mode.
   * Default in Phase 8 is strictly 'SHADOW'.
   */
  static getExecutionMode(): ExecutionMode {
    if (this.configOverride?.mode) {
      return this.configOverride.mode;
    }
    // Durable post-attempt freeze check
    if (fs.existsSync(this.freezeFilePath)) {
      return 'SHADOW';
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
    // Durable post-attempt freeze check
    if (fs.existsSync(this.freezeFilePath)) {
      return true;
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
   * In Phase 10, LIVE dispatch is permitted ONLY if an exact-scope 
   * DispatchAuthorizationToken is provided and all other safety checks pass.
   */
  static assertDispatchAllowed(channel: DistributionChannel, authorization?: import('../../../contracts/distribution').DispatchAuthorizationToken): void {
    const mode = this.getExecutionMode();

    // 1. Global Kill Switch Check (Absolute Override)
    if (this.isGlobalKillSwitchActive()) {
      throw new DistributionSafetyViolationError(
        'Dispatch blocked: IFX_GLOBAL_KILL_SWITCH is ACTIVE. External communication prohibited.',
        'GLOBAL_KILL_SWITCH_ACTIVE',
        channel,
        mode
      );
    }

    // 2. Disabled Mode Check
    if (mode === 'DISABLED') {
      throw new DistributionSafetyViolationError(
        'Dispatch blocked: System execution mode is DISABLED.',
        'DISTRIBUTION_MODE_DISABLED',
        channel,
        mode
      );
    }

    // 3. Distribution & Channel Flags Check
    if (!this.isDistributionEnabled()) {
      throw new DistributionSafetyViolationError(
        'Dispatch blocked: IFX_DISTRIBUTION_ENABLED is false.',
        'DISTRIBUTION_NOT_ENABLED',
        channel,
        mode
      );
    }
    if (!this.isChannelEnabled(channel)) {
      throw new DistributionSafetyViolationError(
        `Dispatch blocked: Channel ${channel} is not enabled.`,
        'CHANNEL_NOT_ENABLED',
        channel,
        mode
      );
    }

    // 4. Mode-Specific Dispatch Lock
    if (mode === 'SHADOW' || mode === 'PREVIEW') {
      if (authorization) {
        throw new DistributionSafetyViolationError(
          `Dispatch blocked: Cannot execute LIVE authorization token in ${mode} mode.`,
          'AUTHORIZATION_IN_SHADOW_MODE',
          channel,
          mode
        );
      }
      throw new DistributionSafetyViolationError(
        `Dispatch blocked: System is running in mandatory ${mode} MODE. Real dispatch is strictly forbidden.`,
        'SHADOW_MODE_HARD_BLOCK',
        channel,
        mode
      );
    }

    // 5. LIVE Mode Authorization Check
    if (mode === 'LIVE') {
      if (!authorization) {
        throw new DistributionSafetyViolationError(
          'Dispatch blocked: LIVE mode requires explicit DispatchAuthorizationToken.',
          'MISSING_AUTHORIZATION_TOKEN',
          channel,
          mode
        );
      }
      if (authorization.channel !== channel) {
        throw new DistributionSafetyViolationError(
          `Dispatch blocked: Token channel mismatch. Expected ${authorization.channel}, got ${channel}.`,
          'AUTHORIZATION_CHANNEL_MISMATCH',
          channel,
          mode
        );
      }
      if (new Date(authorization.expires_at) < new Date()) {
        throw new DistributionSafetyViolationError(
          'Dispatch blocked: Authorization token has expired.',
          'AUTHORIZATION_EXPIRED',
          channel,
          mode
        );
      }
      // If we reach here, LIVE dispatch is authorized by the token and safety guard.
      return;
    }

    // Fallback block
    throw new DistributionSafetyViolationError(
      'Dispatch blocked: Unknown execution mode or unhandled safety state.',
      'UNKNOWN_SAFETY_STATE',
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
   * Freezes live dispatch immediately across the system.
   * Forces execution mode back to SHADOW and activates the global kill switch.
   * Ensures zero further network sends can occur.
   */
  static freezeLiveDispatch(): void {
    this.configOverride = {
      ...this.configOverride,
      mode: 'SHADOW',
      globalKillSwitch: true
    };
    process.env.IFX_DISTRIBUTION_MODE = 'SHADOW';
    process.env.IFX_GLOBAL_KILL_SWITCH = 'true';

    try {
      const dir = path.dirname(this.freezeFilePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      fs.writeFileSync(
        this.freezeFilePath,
        JSON.stringify({
          frozen: true,
          timestamp: new Date().toISOString(),
          reason: 'Physical live dispatch executed or failed — system permanently frozen to SHADOW'
        }, null, 2),
        'utf8'
      );
    } catch {
      // Best effort filesystem persistence
    }
  }

  /**
   * Resets configuration overrides and removes test freeze state.
   */
  static resetConfig(): void {
    this.configOverride = null;
    try {
      if (fs.existsSync(this.freezeFilePath)) {
        fs.unlinkSync(this.freezeFilePath);
      }
    } catch {
      // Ignore cleanup error
    }
  }
}
