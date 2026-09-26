/**
 * iFXTrades OS — Distribution Orchestrator
 * Location: /ifx-os/engine/distribution/distributionOrchestrator.ts
 * 
 * End-to-end pipeline executing:
 * Canonical Event -> Phase 6 Variant -> Distribution Policy -> Audience Eligibility
 * -> Channel Formatter -> Safety Gate -> Shadow Queue -> Provider Simulation -> Audit Record
 * -> ZERO EXTERNAL SEND.
 */

import { v4 as uuidv4 } from 'uuid';
import {
  Audience,
  DistributionAuditRecord,
  DistributionChannel,
  DistributionJob,
  NormalizedDistributionPayload
} from '../../contracts/distribution';
import { ChannelVariant } from '../../contracts/editorial';
import { IfxEvent } from '../../contracts/events';
import { DistributionCostGuard } from './policy/costGuard';
import { generateDistributionKey, generateMessageHash } from './policy/deduplication';
import { DistributionPolicyEngine } from './policy/distributionPolicyEngine';
import { DistributionRateLimiter } from './policy/rateLimiter';
import { ChannelProvider } from './providers/channelProvider';
import { TelegramProvider } from './providers/telegramProvider';
import { WhatsAppProvider } from './providers/whatsAppProvider';
import { DistributionRepository, InMemoryDistributionRepository, getDefaultDistributionRepository } from './repository/distributionRepository';
import { DistributionSafetyGuard } from './safety/distributionSafetyGuard';

export interface DistributionOrchestratorConfig {
  repository?: DistributionRepository;
  policyEngine?: DistributionPolicyEngine;
  telegramProvider?: ChannelProvider;
  whatsAppProvider?: ChannelProvider;
  rateLimiter?: DistributionRateLimiter;
  costGuard?: DistributionCostGuard;
}

export class DistributionOrchestrator {
  private repository: DistributionRepository;
  private policyEngine: DistributionPolicyEngine;
  private telegramProvider: ChannelProvider;
  private whatsAppProvider: ChannelProvider;
  private rateLimiter: DistributionRateLimiter;
  private costGuard: DistributionCostGuard;

  constructor(config?: DistributionOrchestratorConfig) {
    this.repository = config?.repository ?? getDefaultDistributionRepository();
    this.policyEngine = config?.policyEngine ?? new DistributionPolicyEngine();
    this.telegramProvider = config?.telegramProvider ?? new TelegramProvider();
    this.whatsAppProvider = config?.whatsAppProvider ?? new WhatsAppProvider();
    this.rateLimiter = config?.rateLimiter ?? new DistributionRateLimiter();
    this.costGuard = config?.costGuard ?? new DistributionCostGuard();
  }

  /**
   * Formats a Phase 6 ChannelVariant into a normalized provider payload.
   */
  formatPayload(variant: ChannelVariant, audience: Audience, channel: DistributionChannel): NormalizedDistributionPayload {
    const sourceLinks = (variant.sources ?? [])
      .map(s => s.url)
      .filter(url => typeof url === 'string' && url.startsWith('http'));

    const disclaimer = variant.disclaimer || 'Institutional macro research for informational purposes only. Not financial advice.';

    if (channel === 'TELEGRAM') {
      const sourcesHtml = sourceLinks.length > 0
        ? `\n\n<b>Sources:</b> ${sourceLinks.map((url, i) => `<a href="${url}">[${i + 1}]</a>`).join(' ')}`
        : '';
      const formatted = `<b>${variant.headline}</b>\n\n${variant.body}${sourcesHtml}\n\n<i>${disclaimer}</i>`;

      return {
        channel: 'TELEGRAM',
        recipient_or_target: audience.target_identifier,
        text: `${variant.headline}\n\n${variant.body}`,
        formatted_text: formatted,
        parse_mode: 'HTML',
        message_type: 'TEXT',
        source_links: sourceLinks,
        disclaimer,
        character_count: formatted.length,
        disable_notification: false
      };
    }

    // WHATSAPP
    const sourcesText = sourceLinks.length > 0
      ? `\n\n*Verified Sources:* ${sourceLinks.join('\n')}`
      : '';
    const formatted = `*${variant.headline}*\n\n${variant.body}${sourcesText}\n\n_${disclaimer}_`;

    return {
      channel: 'WHATSAPP',
      recipient_or_target: audience.target_identifier,
      text: `${variant.headline}\n\n${variant.body}`,
      formatted_text: formatted,
      parse_mode: 'None',
      message_type: 'TEXT',
      source_links: sourceLinks,
      disclaimer,
      character_count: formatted.length,
      disable_notification: false
    };
  }

  /**
   * Processes a distribution job through the complete shadow lifecycle.
   */
  async processVariant(event: IfxEvent, variant: ChannelVariant, audience: Audience): Promise<DistributionJob> {
    const channel = variant.channel as DistributionChannel;
    if (channel !== 'TELEGRAM' && channel !== 'WHATSAPP') {
      throw new Error(`DistributionOrchestrator only supports TELEGRAM and WHATSAPP variants. Received: ${variant.channel}`);
    }

    const distributionId = uuidv4();
    const policyVersion = 'v1.0.0';

    // 1. Generate Deterministic Distribution Key (Lineage Integrity)
    const distributionKey = generateDistributionKey({
      eventId: event.id,
      editorialVersion: variant.editorial_key,
      variantVersion: variant.variant_key,
      channel,
      audienceId: audience.id,
      policyVersion
    });

    // 2. Check for Duplicate Distribution Key (Idempotency)
    const existingKeyJob = await this.repository.getJobByDistributionKey(distributionKey);
    if (existingKeyJob) {
      await this.recordAudit({
        audit_id: uuidv4(),
        distribution_id: existingKeyJob.distribution_id,
        event_id: event.id,
        editorial_id: variant.editorial_id,
        channel,
        audience_id: audience.id,
        decision: 'DUPLICATE_SUPPRESSED',
        reason: 'Duplicate distribution_key detected; idempotent replay avoided.',
        policy_version: policyVersion,
        message_hash: existingKeyJob.message_hash,
        timestamp: new Date().toISOString(),
        shadow_status: 'SHADOWED',
        metadata: { distribution_key: distributionKey }
      });
      return existingKeyJob;
    }

    // 3. Render Normalized Payload
    const renderedPayload = this.formatPayload(variant, audience, channel);

    // 4. Generate Message Hash
    const messageHash = generateMessageHash({
      channel,
      recipientOrTarget: audience.target_identifier,
      text: renderedPayload.formatted_text,
      sourceLinks: renderedPayload.source_links
    });

    // 5. Check for Material Duplicate Hash
    const existingHashJob = await this.repository.getJobByMessageHash(messageHash);
    if (existingHashJob) {
      const duplicateJob: DistributionJob = {
        distribution_id: distributionId,
        distribution_key: distributionKey,
        event_id: event.id,
        event_key: event.event_key,
        intelligence_id: event.id,
        editorial_id: variant.editorial_id,
        variant_id: variant.variant_id,
        channel,
        audience,
        priority: 'NORMAL',
        status: 'SUPPRESSED',
        eligibility: { is_eligible: false, reasons: ['Materially identical payload already processed'] },
        suppression_reason: 'DUPLICATE_MESSAGE_HASH',
        message_hash: messageHash,
        rendered_payload: renderedPayload,
        provider_simulation: null,
        policy_version: policyVersion,
        created_at: new Date().toISOString(),
        shadowed_at: null,
        updated_at: new Date().toISOString()
      };
      await this.repository.saveJob(duplicateJob);
      await this.recordAudit({
        audit_id: uuidv4(),
        distribution_id: distributionId,
        event_id: event.id,
        editorial_id: variant.editorial_id,
        channel,
        audience_id: audience.id,
        decision: 'SUPPRESSED',
        reason: 'Duplicate message_hash detected.',
        policy_version: policyVersion,
        message_hash: messageHash,
        timestamp: new Date().toISOString(),
        shadow_status: 'SUPPRESSED',
        metadata: { original_distribution_id: existingHashJob.distribution_id }
      });
      return duplicateJob;
    }

    // 6. Evaluate Policy & Eligibility
    const since24h = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const dailyCount = await this.repository.getDailyChannelCount(channel, since24h);

    const decision = await this.policyEngine.evaluate({
      event,
      variant,
      audience,
      channel,
      dailyChannelSentCount: dailyCount
    });

    // 7. Handle Policy Suppression
    if (decision.decision === 'SHOULD_SUPPRESS') {
      const suppressedJob: DistributionJob = {
        distribution_id: distributionId,
        distribution_key: distributionKey,
        event_id: event.id,
        event_key: event.event_key,
        intelligence_id: event.id,
        editorial_id: variant.editorial_id,
        variant_id: variant.variant_id,
        channel,
        audience,
        priority: decision.priority,
        status: 'SUPPRESSED',
        eligibility: { is_eligible: false, reasons: [decision.notes] },
        suppression_reason: decision.suppression_reason,
        message_hash: messageHash,
        rendered_payload: renderedPayload,
        provider_simulation: null,
        policy_version: policyVersion,
        created_at: new Date().toISOString(),
        shadowed_at: null,
        updated_at: new Date().toISOString()
      };

      await this.repository.saveJob(suppressedJob);
      await this.recordAudit({
        audit_id: uuidv4(),
        distribution_id: distributionId,
        event_id: event.id,
        editorial_id: variant.editorial_id,
        channel,
        audience_id: audience.id,
        decision: 'SUPPRESSED',
        reason: decision.notes,
        policy_version: policyVersion,
        message_hash: messageHash,
        timestamp: new Date().toISOString(),
        shadow_status: 'SUPPRESSED',
        metadata: { suppression_reason: decision.suppression_reason }
      });

      return suppressedJob;
    }

    // 8. Rate Limiter Check
    const rateCheck = this.rateLimiter.checkLimit(channel, audience.target_identifier);
    if (!rateCheck.allowed) {
      const rateLimitedJob: DistributionJob = {
        distribution_id: distributionId,
        distribution_key: distributionKey,
        event_id: event.id,
        event_key: event.event_key,
        intelligence_id: event.id,
        editorial_id: variant.editorial_id,
        variant_id: variant.variant_id,
        channel,
        audience,
        priority: decision.priority,
        status: 'SUPPRESSED',
        eligibility: { is_eligible: false, reasons: ['Channel rate limit exceeded'] },
        suppression_reason: 'RATE_LIMITED',
        message_hash: messageHash,
        rendered_payload: renderedPayload,
        provider_simulation: null,
        policy_version: policyVersion,
        created_at: new Date().toISOString(),
        shadowed_at: null,
        updated_at: new Date().toISOString()
      };
      await this.repository.saveJob(rateLimitedJob);
      return rateLimitedJob;
    }

    // Consume rate limit token
    this.rateLimiter.consume(channel, audience.target_identifier);

    // 9. Budget Accounting (Cost Guard)
    this.costGuard.recordSimulatedDispatch(channel, 1);

    // 10. Execute Provider Simulation (MANDATORY SHADOW MODE — ZERO NETWORK TRANSMISSION)
    const provider = channel === 'TELEGRAM' ? this.telegramProvider : this.whatsAppProvider;
    const simulationAttempt = await provider.simulateSend(renderedPayload);
    simulationAttempt.distribution_id = distributionId;

    // Record attempt
    await this.repository.recordAttempt(simulationAttempt);

    // 11. Create Terminal SHADOWED Job (Never SENT in Phase 8)
    const shadowedJob: DistributionJob = {
      distribution_id: distributionId,
      distribution_key: distributionKey,
      event_id: event.id,
      event_key: event.event_key,
      intelligence_id: event.id,
      editorial_id: variant.editorial_id,
      variant_id: variant.variant_id,
      channel,
      audience,
      priority: decision.priority,
      status: 'SHADOWED',
      eligibility: { is_eligible: true, reasons: [decision.notes] },
      suppression_reason: null,
      message_hash: messageHash,
      rendered_payload: renderedPayload,
      provider_simulation: simulationAttempt,
      policy_version: policyVersion,
      created_at: new Date().toISOString(),
      shadowed_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };

    await this.repository.saveJob(shadowedJob);

    // 12. Record Audit Record
    await this.recordAudit({
      audit_id: uuidv4(),
      distribution_id: distributionId,
      event_id: event.id,
      editorial_id: variant.editorial_id,
      channel,
      audience_id: audience.id,
      decision: 'SHADOWED',
      reason: `Successfully simulated in SHADOW mode. Provider: ${provider.providerName}. Would send: YES. Real send: BLOCKED.`,
      policy_version: policyVersion,
      message_hash: messageHash,
      timestamp: new Date().toISOString(),
      shadow_status: 'SHADOWED',
      metadata: {
        priority: decision.priority,
        character_count: renderedPayload.character_count,
        simulated_request_id: simulationAttempt.provider_request_id
      }
    });

    return shadowedJob;
  }

  private async recordAudit(audit: DistributionAuditRecord): Promise<void> {
    await this.repository.recordAudit(audit);
  }

  getRepository(): DistributionRepository {
    return this.repository;
  }

  getCostGuard(): DistributionCostGuard {
    return this.costGuard;
  }
}
