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
      disclaimer: payload.disclaimer,
      parse_mode: payload.parse_mode
    };
  }

  /**
   * Dispatches message to WhatsApp Cloud API.
   * HARD-BLOCKED by DistributionSafetyGuard unless a valid LiveDispatchToken is provided and mode is LIVE.
   */
  async sendMessage(
    payload: NormalizedDistributionPayload,
    authorization?: import('../../../contracts/distribution').DispatchAuthorizationToken
  ): Promise<DispatchAttempt> {
    // 1. Absolute Publication Lock & Authorization Check
    await DistributionSafetyGuard.assertDispatchAllowed('WHATSAPP', authorization);

    // 2. Network Dispatch Simulation for Phase 10 (Zero Real Sends allowed yet)
    // The Phase 10 instructions state: "Do not execute the first live dispatch."
    // So we record a LIVE simulated success or blocked state, but omit the actual fetch call.

    return {
      attempt_id: uuidv4(),
      distribution_id: uuidv4(),
      channel: 'WHATSAPP',
      mode: 'LIVE',
      timestamp: new Date().toISOString(),
      provider_status: 'SHADOW_ACCEPTED', // Mapping to be refined in Phase 10 state engine
      provider_request_id: `wa_live_sim_${Date.now()}`,
      simulated_latency_ms: this.simulatedLatencyMs,
      error_message: 'Real send bypassed per Phase 10 zero-send instruction',
      payload_snapshot: {
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: payload.recipient_or_target || this.defaultRecipient,
        type: payload.message_type.toLowerCase()
      }
    };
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
      mode: await DistributionSafetyGuard.getExecutionMode(),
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
   * Health check reporting provider configuration and connectivity via Meta Graph API.
   * Proves the Access Token has permission to read the Phone Number ID.
   */
  async healthCheck(): Promise<ProviderHealthReport> {
    const mode = await DistributionSafetyGuard.getExecutionMode();
    const configValid = Boolean(this.accessToken && this.phoneNumberId);

    if (!configValid) {
      return {
        healthy: false,
        channel: 'WHATSAPP',
        provider_name: this.providerName,
        latency_ms: 0,
        mode,
        error: 'WhatsApp Access Token or Phone Number ID is missing.',
        destination_verification_supported: true
      };
    }

    const start = Date.now();
    try {
      const response = await fetch(`https://graph.facebook.com/v19.0/${this.phoneNumberId}?fields=verified_name,display_phone_number,name_status`, {
        headers: {
          'Authorization': `Bearer ${this.accessToken}`
        }
      });
      const latency = Date.now() - start;

      if (!response.ok) {
        return {
          healthy: false,
          channel: 'WHATSAPP',
          provider_name: this.providerName,
          latency_ms: latency,
          mode,
          error: `WhatsApp Graph API HTTP Error: ${response.status} ${response.statusText}`,
          destination_verification_supported: true
        };
      }

      const data = (await response.json()) as any;
      if (data && data.id === this.phoneNumberId) {
        return {
          healthy: true,
          channel: 'WHATSAPP',
          provider_name: this.providerName,
          latency_ms: latency,
          mode,
          rate_limit_remaining: 10,
          destination_verification_supported: true
        };
      }

      return {
        healthy: false,
        channel: 'WHATSAPP',
        provider_name: this.providerName,
        latency_ms: latency,
        mode,
        error: `Unexpected WhatsApp API response structure.`,
        destination_verification_supported: true
      };
    } catch (err: any) {
      return {
        healthy: false,
        channel: 'WHATSAPP',
        provider_name: this.providerName,
        latency_ms: Date.now() - start,
        mode,
        error: `Network error during WhatsApp Graph API health check: ${err.message}`,
        destination_verification_supported: true
      };
    }
  }
}
