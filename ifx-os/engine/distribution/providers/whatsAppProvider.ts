/**
 * iFXTrades OS — WhatsApp Channel Provider
 * Location: /ifx-os/engine/distribution/providers/whatsAppProvider.ts
 * 
 * Meta WhatsApp Business / Cloud API abstraction.
 * Normalizes recipients (E.164), message types (TEMPLATE, TEXT, MEDIA),
 * and Cloud API rate limits.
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

export interface WhatsAppProviderConfig {
  accessToken?: string;
  phoneNumberId?: string;
  businessAccountId?: string;
  defaultRecipient?: string;
  simulatedLatencyMs?: number;
}

export class WhatsAppProvider implements ChannelProvider {
  readonly channel: DistributionChannel = 'WHATSAPP';
  readonly providerName = 'WhatsApp Cloud API (Meta)';

  private accessToken?: string;
  private phoneNumberId?: string;
  private businessAccountId?: string;
  private defaultRecipient: string;
  private simulatedLatencyMs: number;

  constructor(config?: WhatsAppProviderConfig) {
    this.accessToken = config?.accessToken ?? process.env.WHATSAPP_ACCESS_TOKEN;
    this.phoneNumberId = config?.phoneNumberId ?? process.env.WHATSAPP_PHONE_NUMBER_ID;
    this.businessAccountId = config?.businessAccountId ?? process.env.WHATSAPP_BUSINESS_ACCOUNT_ID;
    this.defaultRecipient = config?.defaultRecipient ?? process.env.WHATSAPP_DEFAULT_RECIPIENT ?? '+919876543210';
    this.simulatedLatencyMs = config?.simulatedLatencyMs ?? 85;
  }

  /**
   * Normalizes a phone number to standard international E.164 digits without symbols.
   */
  static normalizePhoneNumber(phone: string): { valid: boolean; normalized: string; error?: string } {
    const cleaned = phone.replace(/[\s\-\(\)]/g, '');
    const digits = cleaned.startsWith('+') ? cleaned.slice(1) : cleaned;

    if (!/^\d{10,15}$/.test(digits)) {
      return {
        valid: false,
        normalized: digits,
        error: `Invalid phone format: '${phone}'. WhatsApp requires 10-15 international digits.`
      };
    }

    return {
      valid: true,
      normalized: digits
    };
  }

  /**
   * Validates provider configuration.
   */
  async validateConfiguration(): Promise<{ valid: boolean; errors: string[] }> {
    const errors: string[] = [];
    if (!this.accessToken) {
      errors.push('WHATSAPP_ACCESS_TOKEN is not configured in environment.');
    } else if (this.accessToken.length < 20) {
      errors.push('WHATSAPP_ACCESS_TOKEN appears truncated or malformed.');
    }

    if (!this.phoneNumberId) {
      errors.push('WHATSAPP_PHONE_NUMBER_ID is not configured.');
    }

    return {
      valid: errors.length === 0,
      errors
    };
  }

  /**
   * Generates a preview of the rendered WhatsApp message.
   */
  async previewMessage(payload: NormalizedDistributionPayload): Promise<MessagePreview> {
    return {
      channel: 'WHATSAPP',
      target_name: payload.recipient_or_target || this.defaultRecipient,
      preview_text: payload.formatted_text || payload.text,
      character_count: (payload.formatted_text || payload.text).length,
      source_links: payload.source_links,
      disclaimer: payload.disclaimer
    };
  }

  /**
   * Dispatches message to WhatsApp Cloud API.
   * HARD-BLOCKED by DistributionSafetyGuard during Phase 8.
   */
  async sendMessage(payload: NormalizedDistributionPayload): Promise<DispatchAttempt> {
    // 1. Absolute Publication Lock
    DistributionSafetyGuard.assertDispatchAllowed('WHATSAPP');

    // Dead code path during Phase 8; guard above guarantees throw.
    throw new Error('Unreachable: WhatsAppProvider.sendMessage executed without safety guard authorization.');
  }

  /**
   * Simulates dispatching to WhatsApp without any network transmission.
   */
  async simulateSend(payload: NormalizedDistributionPayload): Promise<DispatchAttempt> {
    const target = payload.recipient_or_target || this.defaultRecipient;
    const phoneCheck = WhatsAppProvider.normalizePhoneNumber(target);

    let status: ProviderSimulationStatus = 'SHADOW_ACCEPTED';
    let errorMessage: string | null = null;

    if (!phoneCheck.valid) {
      status = 'SHADOW_PROVIDER_ERROR';
      errorMessage = phoneCheck.error ?? 'Invalid recipient phone number';
    } else if (payload.message_type === 'TEMPLATE' && !payload.template_name) {
      status = 'SHADOW_PROVIDER_ERROR';
      errorMessage = 'WhatsApp TEMPLATE message requires a non-empty template_name.';
    }

    const charCount = (payload.formatted_text || payload.text).length;

    return {
      attempt_id: uuidv4(),
      distribution_id: uuidv4(),
      channel: 'WHATSAPP',
      mode: DistributionSafetyGuard.getExecutionMode(),
      timestamp: new Date().toISOString(),
      provider_status: status,
      provider_request_id: `wa_sim_${Date.now()}_${Math.floor(Math.random() * 10000)}`,
      simulated_latency_ms: this.simulatedLatencyMs,
      error_message: errorMessage,
      payload_snapshot: {
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: phoneCheck.normalized,
        type: payload.message_type.toLowerCase(),
        template: payload.template_name ? { name: payload.template_name, language: { code: 'en' } } : undefined,
        text: payload.message_type === 'TEXT' ? { body: payload.formatted_text || payload.text } : undefined,
        character_count: charCount,
        source_links: payload.source_links
      }
    };
  }

  /**
   * Health check reporting provider configuration and simulation capability.
   */
  async healthCheck(): Promise<ProviderHealthReport> {
    const mode = DistributionSafetyGuard.getExecutionMode();
    const configValid = Boolean(this.accessToken && this.phoneNumberId);

    return {
      healthy: true, // Always healthy in shadow simulation
      channel: 'WHATSAPP',
      provider_name: this.providerName,
      latency_ms: this.simulatedLatencyMs,
      mode,
      rate_limit_remaining: 10, // WhatsApp Cloud standard ~10 msg/sec
      error: configValid ? undefined : 'Running in SHADOW mode (Credentials not configured or required)'
    };
  }
}
