/**
 * iFXTrades OS — Distribution Safety Guard & Absolute Publication Lock
 * Location: /ifx-os/engine/distribution/safety/distributionSafetyGuard.ts
 * 
 * Enforces MANDATORY SHADOW MODE and hard-blocks any real external send.
 * Phase 10.2.1 Safety Rule: PostgreSQL is the single source of truth for the control plane.
 */

import { DistributionChannel, ExecutionMode } from '../../../contracts/distribution';
import { getControlPlaneDb } from '../../persistence/controlPlaneDb';
import { resetDefaultDistributionRepository } from '../repository/distributionRepository';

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

export interface ControlStateRecord {
  mode: ExecutionMode;
  global_kill_switch: boolean;
  frozen: boolean;
  first_live_latch_state: 'ARMED' | 'CONSUMED';
}

export class DistributionSafetyGuard {
  private static configOverride: Partial<DistributionGuardConfig> | null = null;
  // Resolve the service-role client only when authoritative state is read.
  // Importing this safety module must not initialize network credentials at module load.
  private static get db() {
    return getControlPlaneDb();
  }

  /**
   * Safe retrieval of authoritative DB state.
   */
  static async getControlState(): Promise<ControlStateRecord> {
    try {
      const { data, error } = await this.db
        .from('ifx_distribution_control_state')
        .select('mode, global_kill_switch, frozen, first_live_latch_state')
        .eq('id', 1)
        .single();

      if (error || !data) {
        // Fail-closed fallback
        return { mode: 'SHADOW', global_kill_switch: true, frozen: true, first_live_latch_state: 'CONSUMED' };
      }
      return data as ControlStateRecord;
    } catch {
      // DB unreachable: Fail-closed
      return { mode: 'SHADOW', global_kill_switch: true, frozen: true, first_live_latch_state: 'CONSUMED' };
    }
  }

  /**
   * Resolves current active execution mode asynchronously from DB.
   */
  static async getExecutionMode(): Promise<ExecutionMode> {
    if (this.configOverride?.mode && process.env.NODE_ENV === 'test') {
      return this.configOverride.mode;
    }
    
    const state = await this.getControlState();
    if (state.frozen) {
      return 'SHADOW';
    }
    
    return state.mode;
  }

  /**
   * Evaluates if global kill switch is active asynchronously from DB.
   */
  static async isGlobalKillSwitchActive(): Promise<boolean> {
    if (this.configOverride?.globalKillSwitch !== undefined && process.env.NODE_ENV === 'test') {
      return this.configOverride.globalKillSwitch;
    }

    const state = await this.getControlState();
    if (state.frozen) {
      return true;
    }

    return state.global_kill_switch;
  }

  /**
   * Checks if distribution engine is enabled (Sync - Reads Env)
   */
  static isDistributionEnabled(): boolean {
    if (this.configOverride?.distributionEnabled !== undefined) {
      return this.configOverride.distributionEnabled;
    }
    return process.env.IFX_DISTRIBUTION_ENABLED === 'true';
  }

  /**
   * Checks if specific channel is enabled (Sync - Reads Env)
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
   */
  static async assertDispatchAllowed(channel: DistributionChannel, authorization?: import('../../../contracts/distribution').DispatchAuthorizationToken): Promise<void> {
    const mode = await this.getExecutionMode();

    // 1. Global Kill Switch Check (Absolute Override)
    const killSwitch = await this.isGlobalKillSwitchActive();
    if (killSwitch) {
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
   * STRICTLY limits behavior to test environments to prevent bypassing production DB controls.
   */
  static setConfigOverride(override: Partial<DistributionGuardConfig> | null): void {
    if (override !== null && process.env.NODE_ENV !== 'test') {
      throw new Error('DISTRIBUTION SAFETY LOCK: Test overrides are strictly forbidden in production environments.');
    }
    this.configOverride = override;
  }

  private static testDb: any = null;

  /**
   * For testing isolation only: injects mock DB client in test environment.
   */
  static setDbForTesting(client: any): void {
    if (process.env.NODE_ENV !== 'test') {
      throw new Error('DISTRIBUTION SAFETY LOCK: Test DB override is strictly forbidden in production.');
    }
    this.testDb = client;
  }

  /**
   * Freezes live dispatch immediately across the system by mutating DB state.
   * Forces execution mode back to SHADOW and activates the global kill switch.
   * Ensures zero further network sends can occur.
   */
  static async freezeLiveDispatch(): Promise<void> {
    // A configured test override represents an isolated in-memory safety fixture.
    // Return before resolving the production-only service-role database client.
    if (process.env.NODE_ENV === 'test' && this.configOverride && !this.testDb) {
      this.configOverride.mode = 'SHADOW';
      this.configOverride.globalKillSwitch = true;
      return;
    }

    const dbClient = (process.env.NODE_ENV === 'test' && this.testDb) ? this.testDb : this.db;

    // 1. Execute DB UPDATE.
    const { error: updateError } = await dbClient
      .from('ifx_distribution_control_state')
      .update({
        frozen: true,
        frozen_at: new Date().toISOString(),
        frozen_reason: 'Physical live dispatch executed or failed — system permanently frozen to SHADOW',
        mode: 'SHADOW',
        global_kill_switch: true
      })
      .eq('id', 1);

    // 2. Check error.
    if (updateError) {
      this.configOverride = { mode: 'SHADOW', globalKillSwitch: true };
      throw new Error(`CRITICAL: Database failure while attempting to freeze live dispatch: ${updateError.message}`);
    }

    // 3. Directly SELECT authoritative row.
    let selectResult: any;
    try {
      selectResult = await dbClient
        .from('ifx_distribution_control_state')
        .select('frozen, mode, global_kill_switch')
        .eq('id', 1)
        .single();
    } catch (err: any) {
      this.configOverride = { mode: 'SHADOW', globalKillSwitch: true };
      throw new Error(`CRITICAL: Failed to read authoritative control state after freeze: ${err.message}`);
    }

    const { data, error: selectError } = selectResult;

    // 4. Require all of: frozen === true, mode === 'SHADOW', global_kill_switch === true
    // 5. If SELECT fails: throw critical error, do not claim freeze succeeded.
    if (selectError || !data) {
      this.configOverride = { mode: 'SHADOW', globalKillSwitch: true };
      throw new Error(`CRITICAL: Failed to read authoritative control state after freeze: ${selectError?.message || 'No record returned'}`);
    }

    // 6. If values mismatch: throw critical error.
    if (data.frozen !== true || data.mode !== 'SHADOW' || data.global_kill_switch !== true) {
      this.configOverride = { mode: 'SHADOW', globalKillSwitch: true };
      throw new Error(
        `CRITICAL: Database state mismatch after freeze. Expected frozen=true, mode='SHADOW', global_kill_switch=true. Got frozen=${data.frozen}, mode=${data.mode}, global_kill_switch=${data.global_kill_switch}`
      );
    }

    // 7. Only return successfully when persistent state is confirmed.
    if (this.configOverride) {
      this.configOverride.mode = 'SHADOW';
      this.configOverride.globalKillSwitch = true;
    }
  }

  /**
   * Resets configuration overrides and removes test freeze state.
   */
  static async resetConfig(): Promise<void> {
    this.configOverride = null;
    this.testDb = null;
    resetDefaultDistributionRepository();
    
    // In tests, we reset the db to a clean, safe state if testDb is provided
    if (process.env.NODE_ENV === 'test' && this.testDb) {
      await this.testDb
        .from('ifx_distribution_control_state')
        .update({
          frozen: false,
          frozen_at: null,
          frozen_reason: null,
          mode: 'SHADOW',
          global_kill_switch: true
        })
        .eq('id', 1);
    }
  }
}
