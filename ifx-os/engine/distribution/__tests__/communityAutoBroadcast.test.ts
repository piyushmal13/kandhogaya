import { describe, expect, it, vi } from 'vitest';
import type { DispatchAttempt, NormalizedDistributionPayload } from '../../../contracts/distribution';
import {
  CommunityAutoBroadcast,
  InMemoryCommunityBroadcastStore,
  communityHeadlineKey,
  subscribeToPublishedWebHeadlines,
  type CommunityChannelSimulator,
  type PublishedWebHeadline
} from '../communityAutoBroadcast';

const headline: PublishedWebHeadline = {
  id: 'web-article-1',
  channel: 'WEBSITE',
  status: 'PUBLISHED',
  headline: 'Central bank keeps policy settings unchanged',
  summary: 'The policy statement leaves the current settings unchanged. Traders are assessing the language and the next scheduled data points.',
  sourceUrl: 'https://example.com/research/policy-update',
  sourceName: 'Verified Editorial Desk',
  contentType: 'CENTRAL_BANK_UPDATE',
  priority: 'HIGH',
  catalystCategory: 'central bank policy',
  impact: 'moderate',
  assetFocus: 'Major FX pairs and gold',
  takeaways: ['Read the full statement before drawing conclusions.']
};

function makeAttempt(channel: 'TELEGRAM' | 'WHATSAPP'): DispatchAttempt {
  return {
    attempt_id: `attempt-${channel}`,
    distribution_id: `distribution-${channel}`,
    channel,
    mode: 'SHADOW',
    timestamp: '2026-01-01T00:00:00.000Z',
    provider_status: 'SHADOW_ACCEPTED',
    provider_request_id: `shadow-${channel}`,
    simulated_latency_ms: 0,
    error_message: null,
    payload_snapshot: {}
  };
}

function simulator(channel: 'TELEGRAM' | 'WHATSAPP') {
  const simulateSend = vi.fn(async (_payload: NormalizedDistributionPayload) => makeAttempt(channel));
  return { simulateSend } as CommunityChannelSimulator & { simulateSend: ReturnType<typeof vi.fn> };
}

const store = () => new InMemoryCommunityBroadcastStore();

describe('Community auto-broadcast pipeline', () => {
  it('formats eligible published web news into distinct Telegram and WhatsApp shadow payloads', async () => {
    const telegram = simulator('TELEGRAM');
    const whatsapp = simulator('WHATSAPP');
    const pipeline = new CommunityAutoBroadcast({
      store: store(),
      humanTakeoverPaused: false,
      telegram: { target: '@ifxtrades_main', simulator: telegram },
      whatsapp: { target: '+919999999999', simulator: whatsapp }
    });

    const result = await pipeline.handlePublishedHeadline(headline);
    expect(result.status).toBe('PROCESSED');
    expect(result.channels.map(channel => channel.status)).toEqual(['SIMULATED', 'SIMULATED']);
    expect(telegram.simulateSend).toHaveBeenCalledOnce();
    expect(whatsapp.simulateSend).toHaveBeenCalledOnce();
    const tgPayload = telegram.simulateSend.mock.calls[0][0] as NormalizedDistributionPayload;
    const waPayload = whatsapp.simulateSend.mock.calls[0][0] as NormalizedDistributionPayload;
    expect(tgPayload.formatted_text).toContain('<b>');
    expect(waPayload.formatted_text).toContain('*');
    expect(tgPayload.formatted_text).not.toBe(waPayload.formatted_text);
    expect(tgPayload.source_links).toEqual([headline.sourceUrl]);
  });

  it('deduplicates repeated headlines even when the upstream article id changes', async () => {
    const telegram = simulator('TELEGRAM');
    const pipeline = new CommunityAutoBroadcast({
      store: store(),
      humanTakeoverPaused: false,
      telegram: { target: '@ifxtrades_main', simulator: telegram }
    });
    const first = await pipeline.handlePublishedHeadline(headline);
    const second = await pipeline.handlePublishedHeadline({ ...headline, id: 'different-cms-id' });
    expect(first.channels[0].status).toBe('SIMULATED');
    expect(second.channels[0].status).toBe('DUPLICATE');
    expect(telegram.simulateSend).toHaveBeenCalledOnce();
    expect(communityHeadlineKey(headline.headline)).toBe(communityHeadlineKey(`  ${headline.headline.toUpperCase()}  `));
  });

  it('holds all channels behind the default human-takeover pause latch', async () => {
    const telegram = simulator('TELEGRAM');
    const pipeline = new CommunityAutoBroadcast({
      store: store(),
      telegram: { target: '@ifxtrades_main', simulator: telegram }
    });
    const result = await pipeline.handlePublishedHeadline(headline);
    expect(result.status).toBe('PAUSED');
    expect(telegram.simulateSend).not.toHaveBeenCalled();
  });

  it('supports one-item operator approval with verbatim manual override copy', async () => {
    const telegram = simulator('TELEGRAM');
    const pipeline = new CommunityAutoBroadcast({
      store: store(),
      telegram: { target: '@ifxtrades_main', simulator: telegram }
    });
    const manual = 'Operator-approved wording.\nKeep this exact line break.';
    const result = await pipeline.handlePublishedHeadline(headline, {
      operatorApproved: true,
      manualOverrideText: manual
    });
    expect(result.channels[0].status).toBe('SIMULATED');
    expect(result.channels[0].payload?.formatted_text.startsWith(manual)).toBe(true);
    expect(result.channels[0].payload?.formatted_text).toContain('not financial advice');
  });

  it('allows the global pause latch to be engaged and released explicitly', async () => {
    const pipeline = new CommunityAutoBroadcast({ store: store(), humanTakeoverPaused: false });
    expect(pipeline.isHumanTakeoverPaused()).toBe(false);
    pipeline.setHumanTakeoverPaused(true);
    expect(pipeline.isHumanTakeoverPaused()).toBe(true);
    expect((await pipeline.handlePublishedHeadline(headline)).status).toBe('PAUSED');
    pipeline.setHumanTakeoverPaused(false);
    expect((await pipeline.handlePublishedHeadline(headline)).status).toBe('PROCESSED');
  });

  it('returns a safe unconfigured-channel fallback without attempting a provider call', async () => {
    const result = await new CommunityAutoBroadcast({ store: store(), humanTakeoverPaused: false })
      .handlePublishedHeadline(headline);
    expect(result.channels).toEqual([
      expect.objectContaining({ channel: 'TELEGRAM', status: 'UNCONFIGURED' }),
      expect.objectContaining({ channel: 'WHATSAPP', status: 'UNCONFIGURED' })
    ]);
  });

  it('ignores non-published, non-website, and non-top-priority content', async () => {
    const telegram = simulator('TELEGRAM');
    const pipeline = new CommunityAutoBroadcast({
      store: store(),
      humanTakeoverPaused: false,
      telegram: { target: '@ifxtrades_main', simulator: telegram }
    });
    const result = await pipeline.handlePublishedHeadline({ ...headline, priority: 'NORMAL', contentType: 'DAILY_BRIEF' });
    expect(result.status).toBe('IGNORED');
    expect(telegram.simulateSend).not.toHaveBeenCalled();
  });

  it('subscribes to CMS publish events and returns an unsubscribe function', async () => {
    const telegram = simulator('TELEGRAM');
    const pipeline = new CommunityAutoBroadcast({
      store: store(),
      humanTakeoverPaused: false,
      telegram: { target: '@ifxtrades_main', simulator: telegram }
    });
    let listener: ((item: PublishedWebHeadline) => void) | undefined;
    const unsubscribe = subscribeToPublishedWebHeadlines(
      callback => { listener = callback; return () => { listener = undefined; }; },
      pipeline
    );
    listener?.(headline);
    await Promise.resolve();
    await Promise.resolve();
    expect(telegram.simulateSend).toHaveBeenCalledOnce();
    unsubscribe();
    expect(listener).toBeUndefined();
  });

  it('uses an atomic claim contract that can be replaced by a persistent store', async () => {
    const claims = store();
    const key = 'headline:one';
    expect(await claims.claim(key)).toBe(true);
    expect(await claims.claim(key)).toBe(false);
  });
});
