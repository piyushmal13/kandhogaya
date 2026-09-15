/**
 * iFXTrades OS — Telegram Channel Provider
 * Location: /ifx-os/engine/distribution/providers/telegramProvider.ts
 * 
 * Telegram Bot API abstraction. Normalizes chat/channel targets, HTML entities,
 * and bot rate constraints.
 * 
 * SAFETY INVARIANT: sendMessage() is hard-blocked by DistributionSafetyGuard.
 */

import { v4 as uuidv4 } from 'uuid';
import {
  DispatchAttempt,
  DistributionChannel,
  ExecutionMode,
  MessagePreview,
  NormalizedDistributionPayload,
  ProviderSimulationStatus
} from '../../../contracts/distribution';
import { DistributionSafetyGuard } from '../safety/distributionSafetyGuard';
import { ChannelProvider, ProviderHealthReport } from './channelProvider';

export interface TelegramProviderConfig {
  botToken?: string;
  defaultChannelId?: string;
  maxCharacterLimit?: number;
  simulatedLatencyMs?: number;
}

export class TelegramProvider implements ChannelProvider {
  readonly channel: DistributionChannel = 'TELEGRAM';
  readonly providerName = 'Telegram Bot API';

  private botToken?: string;
  private defaultChannelId: string;
  private maxCharacterLimit: number;
  private simulatedLatencyMs: number;

  constructor(config?: TelegramProviderConfig) {
    this.botToken = config?.botToken ?? process.env.TELEGRAM_BOT_TOKEN;
    this.defaultChannelId = config?.defaultChannelId ?? process.env.TELEGRAM_CHANNEL_ID ?? '@ifxtrades_desk';
    this.maxCharacterLimit = config?.maxCharacterLimit ?? 4000; // Telegram hard limit is 4096
    this.simulatedLatencyMs = config?.simulatedLatencyMs ?? 65;
  }

  /**
   * Validates provider configuration.
   */
  async validateConfiguration(): Promise<{ valid: boolean; errors: string[] }> {
    const errors: string[] = [];
    if (!this.botToken) {
      errors.push('TELEGRAM_BOT_TOKEN is not configured in environment.');
    } else if (this.botToken.length < 20 || !this.botToken.includes(':')) {
      errors.push('TELEGRAM_BOT_TOKEN does not match valid Telegram Bot API token format (e.g. 123456:ABC-DEF).');
    }

    if (!this.defaultChannelId) {
      errors.push('TELEGRAM_CHANNEL_ID is not configured.');
    }

    return {
      valid: errors.length === 0,
      errors
    };
  }

  /**
   * Generates a preview of the rendered Telegram message.
   */
  async previewMessage(payload: NormalizedDistributionPayload): Promise<MessagePreview> {
    return {
      channel: 'TELEGRAM',
      target_name: payload.recipient_or_target || this.defaultChannelId,
      preview_text: payload.formatted_text || payload.text,
      character_count: (payload.formatted_text || payload.text).length,
      source_links: payload.source_links,
      disclaimer: payload.disclaimer,
      parse_mode: payload.parse_mode
    };
  }

  /**
   * Dispatches message to Telegram Bot API.
   * HARD-BLOCKED by DistributionSafetyGuard during Phase 8.
   */
  async sendMessage(payload: NormalizedDistributionPayload): Promise<DispatchAttempt> {
    // 1. Absolute Publication Lock
    DistributionSafetyGuard.assertDispatchAllowed('TELEGRAM');

    // Dead code path during Phase 8; guard above guarantees throw.
    throw new Error('Unreachable: TelegramProvider.sendMessage executed without safety guard authorization.');
  }

  /**
   * Simulates dispatching to Telegram without any network transmission.
   */
  async simulateSend(payload: NormalizedDistributionPayload): Promise<DispatchAttempt> {
    const charCount = (payload.formatted_text || payload.text).length;

    // Simulate constraint checks
    let status: ProviderSimulationStatus = 'SHADOW_ACCEPTED';
    let errorMessage: string | null = null;

    if (charCount > 4096) {
      status = 'SHADOW_PROVIDER_ERROR';
      errorMessage = `Telegram payload exceeds 4096 character limit (got ${charCount}).`;
    }

    return {
      attempt_id: uuidv4(),
      distribution_id: uuidv4(),
      channel: 'TELEGRAM',
      mode: DistributionSafetyGuard.getExecutionMode(),
      timestamp: new Date().toISOString(),
      provider_status: status,
      provider_request_id: `tg_sim_${Date.now()}_${Math.floor(Math.random() * 10000)}`,
      simulated_latency_ms: this.simulatedLatencyMs,
      error_message: errorMessage,
      payload_snapshot: {
        chat_id: payload.recipient_or_target || this.defaultChannelId,
        text: payload.formatted_text || payload.text,
        parse_mode: payload.parse_mode,
        disable_notification: payload.disable_notification,
        source_links: payload.source_links,
        character_count: charCount
      }
    };
  }

  /**
   * Health check reporting provider configuration and simulation capability.
   */
  async healthCheck(): Promise<ProviderHealthReport> {
    const mode = DistributionSafetyGuard.getExecutionMode();
    const configValid = Boolean(this.botToken && this.botToken.includes(':'));

    return {
      healthy: true, // Always healthy in shadow simulation
      channel: 'TELEGRAM',
      provider_name: this.providerName,
      latency_ms: this.simulatedLatencyMs,
      mode,
      rate_limit_remaining: 30, // Telegram standard ~30 msg/sec
      error: configValid ? undefined : 'Running in SHADOW mode (Credentials not configured or required)'
    };
  }
}
