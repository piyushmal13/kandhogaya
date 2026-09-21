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
   * HARD-BLOCKED by DistributionSafetyGuard unless a valid LiveDispatchToken is provided and mode is LIVE.
   * Performs real HTTP POST to https://api.telegram.org/bot<token>/sendMessage under live authorization.
   */
  async sendMessage(
    payload: NormalizedDistributionPayload,
    authorization?: import('../../../contracts/distribution').DispatchAuthorizationToken
  ): Promise<DispatchAttempt> {
    // 1. Absolute Publication Lock & Authorization Check
    await DistributionSafetyGuard.assertDispatchAllowed('TELEGRAM', authorization);

    const targetChatId = payload.recipient_or_target || this.defaultChannelId;

    // 2. Exact Destination Scope Check
    if (authorization && authorization.destination !== targetChatId) {
      return {
        attempt_id: uuidv4(),
        distribution_id: uuidv4(),
        channel: 'TELEGRAM',
        mode: 'LIVE',
        timestamp: new Date().toISOString(),
        provider_status: 'FAILED',
        provider_request_id: `tg_dest_mismatch_${Date.now()}`,
        simulated_latency_ms: 0,
        error_message: `Destination mismatch: token allows ${authorization.destination} but target is ${targetChatId}`,
        error_category: 'DESTINATION',
        payload_snapshot: {
          chat_id: targetChatId
        }
      };
    }

    if (!this.botToken) {
      return {
        attempt_id: uuidv4(),
        distribution_id: uuidv4(),
        channel: 'TELEGRAM',
        mode: 'LIVE',
        timestamp: new Date().toISOString(),
        provider_status: 'FAILED',
        provider_request_id: `tg_auth_fail_${Date.now()}`,
        simulated_latency_ms: 0,
        error_message: 'TELEGRAM_BOT_TOKEN is not configured',
        error_category: 'AUTHENTICATION',
        payload_snapshot: {
          chat_id: targetChatId
        }
      };
    }

    // 3. Official Telegram Bot API Payload
    const text = payload.formatted_text || payload.text;
    const body: Record<string, any> = {
      chat_id: targetChatId,
      text
    };
    if (payload.parse_mode === 'HTML' || payload.parse_mode === 'MarkdownV2') {
      body.parse_mode = payload.parse_mode;
    }
    if (payload.disable_notification) {
      body.disable_notification = true;
    }

    // 4. AbortController with strict 5000ms timeout
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000);
    const startTime = Date.now();

    try {
      const url = `https://api.telegram.org/bot${this.botToken}/sendMessage`;
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(body),
        signal: controller.signal
      });

      clearTimeout(timeoutId);
      const latencyMs = Date.now() - startTime;
      const data: any = await response.json().catch(() => null);

      if (response.ok && data?.ok && data.result?.message_id) {
        return {
          attempt_id: uuidv4(),
          distribution_id: uuidv4(),
          channel: 'TELEGRAM',
          mode: 'LIVE',
          timestamp: new Date().toISOString(),
          provider_status: 'SENT',
          provider_request_id: String(data.result.message_id),
          simulated_latency_ms: latencyMs,
          error_message: null,
          payload_snapshot: {
            chat_id: targetChatId,
            text_length: text.length,
            parse_mode: body.parse_mode
          }
        };
      }

      // Map non-ok HTTP / Telegram API failure
      let errorCategory: import('../../../contracts/distribution').DispatchFailureCategory = 'PROVIDER';
      const status = response.status;
      const desc = data?.description || response.statusText || 'Unknown Telegram API error';

      if (status === 401 || status === 403) {
        errorCategory = 'AUTHENTICATION';
      } else if (status === 400) {
        if (/chat.*not found|chat_id/i.test(desc)) {
          errorCategory = 'DESTINATION';
        } else {
          errorCategory = 'PAYLOAD_VALIDATION';
        }
      } else if (status === 429) {
        errorCategory = 'RATE_LIMIT';
      } else if (status >= 500) {
        errorCategory = 'PROVIDER';
      }

      return {
        attempt_id: uuidv4(),
        distribution_id: uuidv4(),
        channel: 'TELEGRAM',
        mode: 'LIVE',
        timestamp: new Date().toISOString(),
        provider_status: 'FAILED',
        provider_request_id: `tg_fail_${Date.now()}`,
        simulated_latency_ms: latencyMs,
        error_message: `Telegram API Error (${status}): ${desc}`,
        error_category: errorCategory,
        payload_snapshot: {
          chat_id: targetChatId,
          text_length: text.length,
          status_code: status
        }
      };
    } catch (err: any) {
      clearTimeout(timeoutId);
      const latencyMs = Date.now() - startTime;

      let errorCategory: import('../../../contracts/distribution').DispatchFailureCategory = 'NETWORK';
      let providerStatus: import('../../../contracts/distribution').ProviderAttemptStatus = 'FAILED';

      if (err.name === 'AbortError' || err.message?.includes('aborted') || err.message?.includes('timeout')) {
        errorCategory = 'TIMEOUT';
        providerStatus = 'RECONCILIATION_REQUIRED'; // NEVER RETRY AMBIGUOUS SENDS AUTOMATICALLY
      }

      return {
        attempt_id: uuidv4(),
        distribution_id: uuidv4(),
        channel: 'TELEGRAM',
        mode: 'LIVE',
        timestamp: new Date().toISOString(),
        provider_status: providerStatus,
        provider_request_id: `tg_err_${Date.now()}`,
        simulated_latency_ms: latencyMs,
        error_message: err.name === 'AbortError' ? 'Telegram dispatch timed out after 5000ms' : `Network error: ${err.message}`,
        error_category: errorCategory,
        payload_snapshot: {
          chat_id: targetChatId,
          text_length: text.length
        }
      };
    }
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
      mode: await DistributionSafetyGuard.getExecutionMode(),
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
   * Health check reporting provider configuration and connectivity via getMe.
   */
  async healthCheck(): Promise<ProviderHealthReport> {
    const mode = await DistributionSafetyGuard.getExecutionMode();
    const configValid = Boolean(this.botToken && this.botToken.includes(':'));

    if (!configValid) {
      return {
        healthy: false,
        channel: 'TELEGRAM',
        provider_name: this.providerName,
        latency_ms: 0,
        mode,
        error: 'Telegram Bot Token is missing or invalid.',
        destination_verification_supported: true
      };
    }

    // Phase 10: Perform actual getMe against Telegram Bot API
    const start = Date.now();
    try {
      // Node.js native fetch (assuming Node 18+)
      const response = await fetch(`https://api.telegram.org/bot${this.botToken}/getMe`);
      const latency = Date.now() - start;

      if (!response.ok) {
        return {
          healthy: false,
          channel: 'TELEGRAM',
          provider_name: this.providerName,
          latency_ms: latency,
          mode,
          error: `Telegram API HTTP Error: ${response.status} ${response.statusText}`,
          destination_verification_supported: true
        };
      }

      const data = (await response.json()) as any;
      if (data && data.ok) {
        return {
          healthy: true,
          channel: 'TELEGRAM',
          provider_name: this.providerName,
          latency_ms: latency,
          mode,
          rate_limit_remaining: 30, // Default constant assumption
          destination_verification_supported: true
        };
      }

      return {
        healthy: false,
        channel: 'TELEGRAM',
        provider_name: this.providerName,
        latency_ms: latency,
        mode,
        error: `Telegram API responded with ok: false`,
        destination_verification_supported: true
      };
    } catch (err: any) {
      return {
        healthy: false,
        channel: 'TELEGRAM',
        provider_name: this.providerName,
        latency_ms: Date.now() - start,
        mode,
        error: `Network error during Telegram getMe: ${err.message}`,
        destination_verification_supported: true
      };
    }
  }
}
