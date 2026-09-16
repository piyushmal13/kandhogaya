/**
 * iFXTrades OS — Channel Provider Interface
 * Location: /ifx-os/engine/distribution/providers/channelProvider.ts
 * 
 * Provider-neutral interface for external messaging channels.
 * Separates vendor API contracts, endpoints, and credential formats
 * from core editorial and distribution logic.
 */

import {
  DispatchAttempt,
  DistributionChannel,
  ExecutionMode,
  MessagePreview,
  NormalizedDistributionPayload,
  DispatchAuthorizationToken
} from '../../../contracts/distribution';

export interface ProviderHealthReport {
  healthy: boolean;
  channel: DistributionChannel;
  provider_name: string;
  latency_ms: number;
  mode: ExecutionMode;
  rate_limit_remaining?: number;
  error?: string;
  destination_verification_supported?: boolean;
}

export interface ChannelProvider {
  /** The channel this provider implements */
  readonly channel: DistributionChannel;

  /** Human-readable provider name */
  readonly providerName: string;

  /** Validates that provider configuration/environment is sound */
  validateConfiguration(): Promise<{ valid: boolean; errors: string[] }>;

  /** Generates a human/system readable message preview without sending */
  previewMessage(payload: NormalizedDistributionPayload): Promise<MessagePreview>;

  /**
   * Dispatches a message to the external network.
   * In Phase 10, this MUST call DistributionSafetyGuard.assertDispatchAllowed()
   * and pass the required DispatchAuthorizationToken.
   */
  sendMessage(payload: NormalizedDistributionPayload, authorization?: DispatchAuthorizationToken): Promise<DispatchAttempt>;

  /**
   * Simulates a message dispatch in SHADOW mode.
   * Never makes an external network call. Returns simulated result.
   */
  simulateSend(payload: NormalizedDistributionPayload): Promise<DispatchAttempt>;

  /** Checks health and connectivity of provider (e.g. getMe for Telegram) */
  healthCheck(): Promise<ProviderHealthReport>;
}
