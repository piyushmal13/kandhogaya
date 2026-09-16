/**
 * iFXTrades OS — Mock Shadow Providers
 * Location: /ifx-os/engine/distribution/providers/shadowProviders.ts
 * 
 * Mock implementations for deterministic testing of rate limits,
 * provider errors, and shadow acceptance without external dependencies.
 */

import { v4 as uuidv4 } from 'uuid';
import {
  DispatchAttempt,
  DistributionChannel,
  MessagePreview,
  NormalizedDistributionPayload,
  ProviderSimulationStatus
} from '../../../contracts/distribution';
import { DistributionSafetyGuard } from '../safety/distributionSafetyGuard';
import { ChannelProvider, ProviderHealthReport } from './channelProvider';

export class MockTelegramShadowProvider implements ChannelProvider {
  readonly channel: DistributionChannel = 'TELEGRAM';
  readonly providerName = 'Mock Telegram Shadow Provider';

  public simulatedStatus: ProviderSimulationStatus = 'SHADOW_ACCEPTED';
  public simulatedError: string | null = null;
  public callsReceived: NormalizedDistributionPayload[] = [];

  async validateConfiguration(): Promise<{ valid: boolean; errors: string[] }> {
    return { valid: true, errors: [] };
  }

  async previewMessage(payload: NormalizedDistributionPayload): Promise<MessagePreview> {
    return {
      channel: 'TELEGRAM',
      target_name: payload.recipient_or_target,
      preview_text: payload.formatted_text,
      character_count: payload.formatted_text.length,
      source_links: payload.source_links,
      disclaimer: payload.disclaimer,
      parse_mode: payload.parse_mode || 'HTML'
    };
  }

  async sendMessage(payload: NormalizedDistributionPayload, authorization?: import('../../../contracts/distribution').DispatchAuthorizationToken): Promise<DispatchAttempt> {
    // Must trigger the safety guard check
    DistributionSafetyGuard.assertDispatchAllowed('TELEGRAM', authorization);
    throw new Error('Unreachable: MockTelegramShadowProvider.sendMessage executed without safety guard authorization.');
  }

  async simulateSend(payload: NormalizedDistributionPayload): Promise<DispatchAttempt> {
    this.callsReceived.push(payload);
    return {
      attempt_id: uuidv4(),
      distribution_id: uuidv4(),
      channel: 'TELEGRAM',
      mode: 'SHADOW',
      timestamp: new Date().toISOString(),
      provider_status: this.simulatedStatus,
      provider_request_id: `mock_tg_${uuidv4().slice(0, 8)}`,
      simulated_latency_ms: 10,
      error_message: this.simulatedError,
      payload_snapshot: payload
    };
  }

  async healthCheck(): Promise<ProviderHealthReport> {
    return {
      healthy: true,
      channel: 'TELEGRAM',
      provider_name: this.providerName,
      latency_ms: 10,
      mode: 'SHADOW'
    };
  }
}

export class MockWhatsAppShadowProvider implements ChannelProvider {
  readonly channel: DistributionChannel = 'WHATSAPP';
  readonly providerName = 'Mock WhatsApp Shadow Provider';

  public simulatedStatus: ProviderSimulationStatus = 'SHADOW_ACCEPTED';
  public simulatedError: string | null = null;
  public callsReceived: NormalizedDistributionPayload[] = [];

  async validateConfiguration(): Promise<{ valid: boolean; errors: string[] }> {
    return { valid: true, errors: [] };
  }

  async previewMessage(payload: NormalizedDistributionPayload): Promise<MessagePreview> {
    return {
      channel: 'WHATSAPP',
      target_name: payload.recipient_or_target,
      preview_text: payload.formatted_text,
      character_count: payload.formatted_text.length,
      source_links: payload.source_links,
      disclaimer: payload.disclaimer,
      parse_mode: payload.parse_mode || 'None'
    };
  }

  async sendMessage(payload: NormalizedDistributionPayload, authorization?: import('../../../contracts/distribution').DispatchAuthorizationToken): Promise<DispatchAttempt> {
    // Must trigger the safety guard check
    DistributionSafetyGuard.assertDispatchAllowed('WHATSAPP', authorization);
    throw new Error('Unreachable: MockWhatsAppShadowProvider.sendMessage executed without safety guard authorization.');
  }

  async simulateSend(payload: NormalizedDistributionPayload): Promise<DispatchAttempt> {
    this.callsReceived.push(payload);
    return {
      attempt_id: uuidv4(),
      distribution_id: uuidv4(),
      channel: 'WHATSAPP',
      mode: 'SHADOW',
      timestamp: new Date().toISOString(),
      provider_status: this.simulatedStatus,
      provider_request_id: `mock_wa_${uuidv4().slice(0, 8)}`,
      simulated_latency_ms: 12,
      error_message: this.simulatedError,
      payload_snapshot: payload
    };
  }

  async healthCheck(): Promise<ProviderHealthReport> {
    return {
      healthy: true,
      channel: 'WHATSAPP',
      provider_name: this.providerName,
      latency_ms: 12,
      mode: 'SHADOW'
    };
  }
}
