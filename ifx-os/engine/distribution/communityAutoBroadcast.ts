/**
 * IFXTrades Web-to-Community broadcast planner.
 *
 * Consumes already-published WEBSITE editorial events and prepares channel
 * payloads. Deliberately shadow-only: injected providers expose simulateSend,
 * never sendMessage. Production must inject an atomic persistent claim store.
 */
import {
  COMMUNITY_SAFETY_DISCLOSURE,
  createHumanCommunityVoice,
  type HumanCommunityVoiceInput
} from '../editorial/humanCommunityVoice';
import type {
  DispatchAttempt,
  NormalizedDistributionPayload
} from '../../contracts/distribution';

export type CommunityBroadcastChannel = 'TELEGRAM' | 'WHATSAPP';

export interface PublishedWebHeadline {
  id: string;
  channel: 'WEBSITE' | string;
  status: 'PUBLISHED' | string;
  headline: string;
  summary: string;
  sourceUrl: string;
  sourceName?: string;
  contentType?: string;
  priority?: string;
  catalyst?: string;
  catalystCategory?: string;
  impact?: 'low' | 'moderate' | 'high' | 'critical';
  assetFocus?: string;
  sessionContext?: string;
  riskContext?: string;
  takeaways?: string[];
  communityPrompt?: string;
  publishedAt?: string;
}

export interface CommunityChannelSimulator {
  /** Shadow simulation only. No live-send method is accepted by this pipeline. */
  simulateSend(payload: NormalizedDistributionPayload): Promise<DispatchAttempt>;
}

export interface CommunityBroadcastChannelConfig {
  target: string;
  simulator: CommunityChannelSimulator;
}

export interface CommunityBroadcastStore {
  /** Must be an atomic, durable claim for cross-process/restart idempotency. */
  claim(key: string): Promise<boolean>;
}

/** Process-local store for tests and local development only. */
export class InMemoryCommunityBroadcastStore implements CommunityBroadcastStore {
  private readonly claimed = new Set<string>();

  async claim(key: string): Promise<boolean> {
    if (this.claimed.has(key)) return false;
    this.claimed.add(key);
    return true;
  }
}

export interface CommunityAutoBroadcastConfig {
  telegram?: CommunityBroadcastChannelConfig;
  whatsapp?: CommunityBroadcastChannelConfig;
  /** Required: production should use a database-backed unique-key implementation. */
  store: CommunityBroadcastStore;
  /** Defaults to true: every item is held for a human before simulation. */
  humanTakeoverPaused?: boolean;
}

export interface CommunityBroadcastApproval {
  /** Explicit one-item approval from an operator while the global latch is paused. */
  operatorApproved?: boolean;
  /** Optional operator-written copy; when supplied, generated copy is bypassed. */
  manualOverrideText?: string;
}

export interface CommunityChannelDispatchResult {
  channel: CommunityBroadcastChannel;
  status: 'SIMULATED' | 'DUPLICATE' | 'UNCONFIGURED' | 'FAILED';
  payload?: NormalizedDistributionPayload;
  attempt?: DispatchAttempt;
  reason?: string;
}

export interface CommunityBroadcastResult {
  headlineKey: string;
  status: 'IGNORED' | 'PAUSED' | 'PROCESSED';
  reason?: string;
  channels: CommunityChannelDispatchResult[];
}

const normalizeHeadline = (headline: string): string =>
  headline.normalize('NFKC').toLocaleLowerCase('en')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .replace(/\s+/g, ' ');

export function communityHeadlineKey(headline: string): string {
  const normalized = normalizeHeadline(headline);
  if (!normalized) throw new Error('A non-empty headline is required for idempotency.');
  return `community-headline:${normalized}`;
}

function isValidHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:';
  } catch {
    return false;
  }
}

function isTopPublishedWebHeadline(item: PublishedWebHeadline): boolean {
  if (item.channel !== 'WEBSITE' || item.status !== 'PUBLISHED') return false;
  if (!item.headline.trim() || !item.summary.trim() || !isValidHttpUrl(item.sourceUrl)) return false;
  return item.priority === 'BREAKING' || item.priority === 'HIGH' ||
    item.contentType === 'BREAKING_NEWS' || item.contentType === 'MARKET_ALERT';
}

export class CommunityAutoBroadcast {
  private readonly store: CommunityBroadcastStore;
  private paused: boolean;

  constructor(private readonly config: CommunityAutoBroadcastConfig) {
    this.store = config.store;
    this.paused = config.humanTakeoverPaused ?? true;
  }

  /** One-click global human-takeover/pause latch. */
  setHumanTakeoverPaused(paused: boolean): void {
    this.paused = paused;
  }

  isHumanTakeoverPaused(): boolean {
    return this.paused;
  }

  async handlePublishedHeadline(
    item: PublishedWebHeadline,
    approval: CommunityBroadcastApproval = {}
  ): Promise<CommunityBroadcastResult> {
    const headlineKey = communityHeadlineKey(item.headline);
    if (!isTopPublishedWebHeadline(item)) {
      return { headlineKey, status: 'IGNORED', reason: 'Only verified, top-priority published WEBSITE headlines are eligible.', channels: [] };
    }

    if (this.paused && approval.operatorApproved !== true) {
      return { headlineKey, status: 'PAUSED', reason: 'Human takeover latch is active; operator approval is required.', channels: [] };
    }
    if (approval.manualOverrideText !== undefined && !approval.operatorApproved) {
      return { headlineKey, status: 'PAUSED', reason: 'Manual copy requires explicit operator approval.', channels: [] };
    }

    const voiceInput: HumanCommunityVoiceInput = {
      headline: item.headline,
      summary: item.summary,
      catalyst: item.catalyst,
      catalystCategory: item.catalystCategory ?? item.contentType,
      impact: item.impact,
      assetFocus: item.assetFocus,
      sessionContext: item.sessionContext,
      riskContext: item.riskContext,
      takeaways: item.takeaways,
      sourceAttribution: item.sourceName ? `${item.sourceName} — ${item.sourceUrl}` : item.sourceUrl,
      communityPrompt: item.communityPrompt,
      humanTakeover: approval.manualOverrideText !== undefined,
      manualOverrideText: approval.manualOverrideText
    };
    const voice = createHumanCommunityVoice(voiceInput);

    const channels: CommunityChannelDispatchResult[] = [];
    for (const channel of ['TELEGRAM', 'WHATSAPP'] as const) {
      const channelConfig = channel === 'TELEGRAM' ? this.config.telegram : this.config.whatsapp;
      if (!channelConfig?.target.trim() || !channelConfig.simulator) {
        channels.push({ channel, status: 'UNCONFIGURED', reason: 'Channel target or shadow simulator is not configured; no dispatch attempted.' });
        continue;
      }

      const claimed = await this.store.claim(`${headlineKey}:${channel}`);
      if (!claimed) {
        channels.push({ channel, status: 'DUPLICATE', reason: 'This headline has already been claimed for this channel.' });
        continue;
      }

      const formattedText = channel === 'TELEGRAM' ? voice.telegram : voice.whatsapp;
      const payload: NormalizedDistributionPayload = {
        channel,
        recipient_or_target: channelConfig.target.trim(),
        text: formattedText,
        formatted_text: formattedText,
        parse_mode: channel === 'TELEGRAM' ? 'HTML' : 'None',
        message_type: 'TEXT',
        source_links: [item.sourceUrl],
        disclaimer: COMMUNITY_SAFETY_DISCLOSURE,
        character_count: formattedText.length,
        disable_notification: false
      };

      try {
        const attempt = await channelConfig.simulator.simulateSend(payload);
        const failed = attempt.provider_status === 'SHADOW_PROVIDER_ERROR' ||
          attempt.provider_status === 'FAILED' || Boolean(attempt.error_message);
        channels.push({
          channel,
          status: failed ? 'FAILED' : 'SIMULATED',
          payload,
          attempt,
          reason: failed ? (attempt.error_message ?? 'Shadow provider rejected the payload.') : 'Prepared and simulated; live transmission is disabled.'
        });
      } catch (error) {
        channels.push({
          channel,
          status: 'FAILED',
          payload,
          reason: error instanceof Error ? error.message : 'Shadow simulation failed.'
        });
      }
    }

    return { headlineKey, status: 'PROCESSED', channels };
  }
}

/**
 * Adapter for a CMS/editorial publish event emitter. The source should emit
 * lifecycle changes; eligibility filtering remains inside the pipeline.
 */
export function subscribeToPublishedWebHeadlines(
  subscribe: (listener: (item: PublishedWebHeadline) => void) => () => void,
  pipeline: CommunityAutoBroadcast
): () => void {
  return subscribe(item => {
    void pipeline.handlePublishedHeadline(item);
  });
}
