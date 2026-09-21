/**
 * iFXTrades OS — Distribution Policy Engine
 * Location: /ifx-os/engine/distribution/policy/distributionPolicyEngine.ts
 * 
 * Deterministic eligibility, priority ranking, and suppression evaluation.
 * Guarantees that LLMs never determine operational send eligibility.
 */

import {
  Audience,
  DispatchDecision,
  DistributionChannel,
  DistributionPolicyConfig,
  DistributionPriority,
  SuppressionReason
} from '../../../contracts/distribution';
import { ChannelVariant } from '../../../contracts/editorial';
import { IfxEvent } from '../../../contracts/events';
import { DistributionSafetyGuard } from '../safety/distributionSafetyGuard';

export const DEFAULT_DISTRIBUTION_POLICY_CONFIG: DistributionPolicyConfig = {
  policy_version: 'v1.0.0',
  telegram: {
    enabled: true,
    dailyHighImpactLimit: 8,
    maxCharacters: 4000,
    rateLimitPerSec: 30,
    allowedAudienceTypes: ['TELEGRAM_CHANNEL', 'TELEGRAM_GROUP', 'DIRECT_SUBSCRIBER']
  },
  whatsapp: {
    enabled: true,
    dailyBroadcastLimit: 3,
    maxCharacters: 1024,
    rateLimitPerSec: 10,
    allowedAudienceTypes: ['WHATSAPP_BROADCAST', 'WHATSAPP_COMMUNITY', 'WHATSAPP_GROUP', 'DIRECT_SUBSCRIBER']
  },
  quiet_hours: {
    enabled: true,
    start_hour_utc: 17, // 22:30 IST
    end_hour_utc: 1,    // 06:30 IST
    allow_critical_override: true
  },
  thresholds: {
    critical_min_impact: 8.5,
    high_min_impact: 7.0,
    normal_min_impact: 5.0
  }
};

const PROHIBITED_WORDS = [
  'guaranteed',
  '100% win',
  'zero risk',
  'risk-free',
  'double your money',
  'instant profit',
  'sure shot'
];

export interface PolicyEvaluationInput {
  event: IfxEvent;
  variant: ChannelVariant;
  audience: Audience;
  channel: DistributionChannel;
  dailyChannelSentCount: number;
  evaluationTimeUtc?: Date;
}

export class DistributionPolicyEngine {
  private config: DistributionPolicyConfig;

  constructor(customConfig?: Partial<DistributionPolicyConfig>) {
    this.config = {
      ...DEFAULT_DISTRIBUTION_POLICY_CONFIG,
      ...customConfig,
      telegram: { ...DEFAULT_DISTRIBUTION_POLICY_CONFIG.telegram, ...(customConfig?.telegram ?? {}) },
      whatsapp: { ...DEFAULT_DISTRIBUTION_POLICY_CONFIG.whatsapp, ...(customConfig?.whatsapp ?? {}) },
      quiet_hours: { ...DEFAULT_DISTRIBUTION_POLICY_CONFIG.quiet_hours, ...(customConfig?.quiet_hours ?? {}) },
      thresholds: { ...DEFAULT_DISTRIBUTION_POLICY_CONFIG.thresholds, ...(customConfig?.thresholds ?? {}) }
    };
  }

  /**
   * Calculates deterministic priority based on impact score.
   */
  calculatePriority(impactScore: number): DistributionPriority {
    if (impactScore >= this.config.thresholds.critical_min_impact) {
      return 'CRITICAL';
    }
    if (impactScore >= this.config.thresholds.high_min_impact) {
      return 'HIGH';
    }
    if (impactScore >= this.config.thresholds.normal_min_impact) {
      return 'NORMAL';
    }
    return 'LOW';
  }

  /**
   * Checks if a given UTC time falls within configured quiet hours.
   */
  isQuietHour(utcDate: Date): boolean {
    if (!this.config.quiet_hours.enabled) {
      return false;
    }
    const hour = utcDate.getUTCHours();
    const { start_hour_utc, end_hour_utc } = this.config.quiet_hours;

    if (start_hour_utc > end_hour_utc) {
      // Overnight span (e.g. 17 to 1)
      return hour >= start_hour_utc || hour < end_hour_utc;
    }
    return hour >= start_hour_utc && hour < end_hour_utc;
  }

  /**
   * Evaluates complete policy eligibility for a candidate message.
   */
  async evaluate(input: PolicyEvaluationInput): Promise<DispatchDecision> {
    const { event, variant, audience, channel, dailyChannelSentCount } = input;
    const now = input.evaluationTimeUtc ?? new Date();

    // 1. Calculate Priority
    const priority = this.calculatePriority(event.impact_score);

    // 2. Global Kill Switch Check
    if (await DistributionSafetyGuard.isGlobalKillSwitchActive()) {
      return {
        decision: 'SHOULD_SUPPRESS',
        priority,
        is_eligible: false,
        suppression_reason: 'GLOBAL_KILL_SWITCH',
        notes: 'Suppressed: IFX_GLOBAL_KILL_SWITCH is active.'
      };
    }

    // 3. Channel Enabled in Policy
    const channelConfig = channel === 'TELEGRAM' ? this.config.telegram : this.config.whatsapp;
    if (!channelConfig.enabled) {
      return {
        decision: 'SHOULD_SUPPRESS',
        priority,
        is_eligible: false,
        suppression_reason: 'CHANNEL_DISABLED',
        notes: `Suppressed: Channel ${channel} is disabled in policy configuration.`
      };
    }

    // 4. Audience Consent State
    if (audience.consent_state === 'OPTED_OUT') {
      return {
        decision: 'SHOULD_SUPPRESS',
        priority,
        is_eligible: false,
        suppression_reason: 'OPT_OUT',
        notes: `Suppressed: Audience '${audience.name}' has explicitly opted out.`
      };
    }
    if (audience.consent_state === 'BLOCKED') {
      return {
        decision: 'SHOULD_SUPPRESS',
        priority,
        is_eligible: false,
        suppression_reason: 'BLOCKED',
        notes: `Suppressed: Audience '${audience.name}' is flagged as blocked.`
      };
    }
    if (audience.consent_state !== 'OPTED_IN') {
      return {
        decision: 'SHOULD_SUPPRESS',
        priority,
        is_eligible: false,
        suppression_reason: 'UNVERIFIED_CONSENT',
        notes: `Suppressed: Audience consent state is '${audience.consent_state}'. Explicit OPTED_IN required.`
      };
    }

    // 5. Audience Type Compatibility
    if (!channelConfig.allowedAudienceTypes.includes(audience.type)) {
      return {
        decision: 'SHOULD_SUPPRESS',
        priority,
        is_eligible: false,
        suppression_reason: 'INVALID_PAYLOAD',
        notes: `Suppressed: Audience type '${audience.type}' not supported on channel ${channel}.`
      };
    }

    // 6. Editorial Approval Status
    if (variant.variant_status !== 'APPROVED') {
      return {
        decision: 'SHOULD_SUPPRESS',
        priority,
        is_eligible: false,
        suppression_reason: 'CONTENT_NOT_APPROVED',
        notes: `Suppressed: Editorial variant status is '${variant.variant_status}'. Only APPROVED variants can dispatch.`
      };
    }

    // 7. Quality Gate: Prohibited Certainty Language
    const textToCheck = `${variant.headline} ${variant.body}`.toLowerCase();
    for (const phrase of PROHIBITED_WORDS) {
      if (textToCheck.includes(phrase)) {
        return {
          decision: 'SHOULD_SUPPRESS',
          priority,
          is_eligible: false,
          suppression_reason: 'PROHIBITED_CLAIM',
          notes: `Suppressed: Content contains prohibited certainty claim '${phrase}'.`
        };
      }
    }

    // 8. Quality Gate: Canonical Source Requirement
    if (!variant.sources || variant.sources.length === 0) {
      return {
        decision: 'SHOULD_SUPPRESS',
        priority,
        is_eligible: false,
        suppression_reason: 'MISSING_SOURCE',
        notes: 'Suppressed: Content variant lacks verified canonical source citations.'
      };
    }

    // 9. Impact Filtering (Low Impact Suppressed from broadcast)
    if (priority === 'LOW') {
      return {
        decision: 'SHOULD_SUPPRESS',
        priority,
        is_eligible: false,
        suppression_reason: 'FREQUENCY_CAP_EXCEEDED',
        notes: `Suppressed: Event impact score (${event.impact_score}) is below broadcast threshold (${this.config.thresholds.normal_min_impact}).`
      };
    }

    // 10. Frequency Cap Evaluation
    const dailyLimit = channel === 'TELEGRAM' ? this.config.telegram.dailyHighImpactLimit : this.config.whatsapp.dailyBroadcastLimit;
    if (dailyChannelSentCount >= dailyLimit) {
      return {
        decision: 'SHOULD_SUPPRESS',
        priority,
        is_eligible: false,
        suppression_reason: 'FREQUENCY_CAP_EXCEEDED',
        notes: `Suppressed: Daily broadcast limit reached for ${channel} (${dailyChannelSentCount}/${dailyLimit}).`
      };
    }

    // 11. Quiet Hours Evaluation
    if (audience.quiet_hours_enabled && this.isQuietHour(now)) {
      if (priority === 'CRITICAL' && this.config.quiet_hours.allow_critical_override) {
        // Allowed via critical override
        return {
          decision: 'SHOULD_QUEUE',
          priority,
          is_eligible: true,
          suppression_reason: null,
          notes: 'Eligible (Quiet hours active but overridden by CRITICAL priority event).'
        };
      }
      return {
        decision: 'SHOULD_SUPPRESS',
        priority,
        is_eligible: false,
        suppression_reason: 'QUIET_HOURS',
        notes: 'Suppressed: Evaluation time falls within audience quiet hours window.'
      };
    }

    // All gates passed
    return {
      decision: 'SHOULD_QUEUE',
      priority,
      is_eligible: true,
      suppression_reason: null,
      notes: 'Eligible: Passed all distribution policy, consent, and frequency gates.'
    };
  }
}
