import { describe, expect, it } from 'vitest';
import {
  COMMUNITY_SAFETY_DISCLOSURE,
  createHumanCommunityVoice,
  type CommunityEmotion
} from '../humanCommunityVoice';

const base = {
  headline: 'US inflation data puts the next policy decision in focus',
  summary: 'The latest release is now part of the evidence traders are weighing. The next step is to separate the confirmed data from the market reaction.',
  catalyst: 'A scheduled macroeconomic release',
  assetFocus: 'US dollar and gold',
  sessionContext: 'Liquidity may differ around the data window.',
  riskContext: 'Fast repricing and wider spreads can make execution less predictable.',
  takeaways: ['Wait for the release details to be confirmed.', 'Compare the reaction across related markets.'],
  sourceAttribution: 'Verified source material supplied with the editorial item.'
};

describe('Human community voice engine', () => {
  it.each<[CommunityEmotion, string]>([
    ['calm_authority', 'central bank'],
    ['urgent_alert', 'CPI volatility'],
    ['tactical_insight', 'gold liquidity sweep'],
    ['community_pulse', 'community check-in']
  ])('supports the %s emotional register', (emotion, catalyst) => {
    const result = createHumanCommunityVoice({ ...base, emotion, catalyst });
    expect(result.emotion).toBe(emotion);
    expect(result.telegram).toContain(base.headline);
    expect(result.whatsapp).toContain(base.summary);
    expect(result.telegram).toContain(COMMUNITY_SAFETY_DISCLOSURE);
    expect(result.whatsapp).toContain(COMMUNITY_SAFETY_DISCLOSURE);
  });

  it('infers calm authority for central-bank policy catalysts', () => {
    expect(createHumanCommunityVoice({ ...base, catalystCategory: 'central bank policy' }).emotion)
      .toBe('calm_authority');
  });

  it('infers urgent alert for high-impact macro catalysts', () => {
    expect(createHumanCommunityVoice({ ...base, catalystCategory: 'CPI', impact: 'critical' }).emotion)
      .toBe('urgent_alert');
  });

  it('infers tactical insight for technical liquidity structure', () => {
    expect(createHumanCommunityVoice({ ...base, catalystCategory: 'gold liquidity sweep' }).emotion)
      .toBe('tactical_insight');
  });

  it('defaults to a community pulse when catalyst context is not specific', () => {
    expect(createHumanCommunityVoice({ ...base }).emotion).toBe('community_pulse');
  });

  it('formats Telegram as a structured brief and WhatsApp as a concise mobile note', () => {
    const result = createHumanCommunityVoice({ ...base, emotion: 'tactical_insight' });
    expect(result.telegram).toContain('<b>Key takeaways</b>');
    expect(result.telegram).toContain('<b>Session context:</b>');
    expect(result.whatsapp).toContain('*In focus:*');
    expect(result.whatsapp.length).toBeLessThan(result.telegram.length);
    expect(result.telegram).not.toBe(result.whatsapp);
  });

  it('ends both channel variants with a conversation prompt and disclosure', () => {
    const result = createHumanCommunityVoice({ ...base, communityPrompt: 'What confirmation matters most to you?' });
    expect(result.telegram).toContain('What confirmation matters most to you?');
    expect(result.whatsapp).toContain('What confirmation matters most to you?');
    expect(result.telegram.endsWith(COMMUNITY_SAFETY_DISCLOSURE)).toBe(true);
    expect(result.whatsapp).toContain(COMMUNITY_SAFETY_DISCLOSURE);
  });

  it.each([
    'A guaranteed profit setup with zero risk.',
    'This is a 100% sure outcome.',
    'Buy now for easy money.'
  ])('blocks prohibited hype or financial claims: %s', unsafe => {
    expect(() => createHumanCommunityVoice({ ...base, summary: unsafe })).toThrow(/safety policy/i);
  });

  it('preserves operator copy verbatim and appends only the safety disclosure', () => {
    const manual = 'Desk note — checked and edited by a human.\nKeep the original wording, punctuation, and spacing.';
    const result = createHumanCommunityVoice({
      ...base,
      humanTakeover: true,
      manualOverrideText: manual
    });
    expect(result.humanTakeover).toBe(true);
    expect(result.telegram).toBe(manual + '\n\n' + COMMUNITY_SAFETY_DISCLOSURE);
    expect(result.whatsapp).toBe(manual + '\n\n' + COMMUNITY_SAFETY_DISCLOSURE);
    expect(result.telegram.slice(0, manual.length)).toBe(manual);
  });

  it('treats an explicit manual override as a takeover latch', () => {
    const manual = 'Operator-approved community note with no generated edits.';
    const result = createHumanCommunityVoice({ ...base, manualOverrideText: manual });
    expect(result.humanTakeover).toBe(true);
    expect(result.telegram.startsWith(manual)).toBe(true);
  });

  it('fails closed when the takeover latch has no manual copy', () => {
    expect(() => createHumanCommunityVoice({ ...base, humanTakeover: true })).toThrow(/manualOverrideText/);
  });

  it('requires a verified headline and summary', () => {
    expect(() => createHumanCommunityVoice({ ...base, headline: '' })).toThrow(/required/);
  });
});
