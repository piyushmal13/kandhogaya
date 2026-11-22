/**
 * IFXTrades Human Community Voice Engine.
 *
 * Converts verified editorial inputs into channel-ready community dispatches.
 * This is a deterministic presentation layer: it never invents prices, outcomes,
 * sources, or market facts. It does not publish or call provider APIs.
 */
import { scanForProhibitedLanguage } from './policy/prohibitedLanguage';

export type CommunityEmotion =
  | 'calm_authority'
  | 'urgent_alert'
  | 'tactical_insight'
  | 'community_pulse';

export type CommunityChannel = 'TELEGRAM' | 'WHATSAPP';

export interface HumanCommunityVoiceInput {
  headline: string;
  summary: string;
  catalyst?: string;
  catalystCategory?: string;
  impact?: 'low' | 'moderate' | 'high' | 'critical';
  assetFocus?: string;
  sessionContext?: string;
  riskContext?: string;
  takeaways?: string[];
  sourceAttribution?: string;
  communityPrompt?: string;
  emotion?: CommunityEmotion;
  humanTakeover?: boolean;
  manualOverrideText?: string;
}

export interface HumanCommunityVoiceDispatch {
  emotion: CommunityEmotion;
  telegram: string;
  whatsapp: string;
  humanTakeover: boolean;
  safetyDisclosure: string;
}

export const COMMUNITY_SAFETY_DISCLOSURE =
  'For information and education only; this is not financial advice. Trading leveraged markets carries substantial risk of loss.';

const DEFAULT_PROMPTS: Record<CommunityEmotion, string> = {
  calm_authority: 'What policy detail are you watching most closely, and why?',
  urgent_alert: 'What are you monitoring first as conditions develop?',
  tactical_insight: 'Which level or confirmation would change your read?',
  community_pulse: 'How are you approaching the session, and what is on your mind?'
};

function inferEmotion(input: HumanCommunityVoiceInput): CommunityEmotion {
  if (input.emotion) return input.emotion;
  const category = `${input.catalystCategory ?? ''} ${input.catalyst ?? ''}`.toLowerCase();
  if (/central bank|fomc|federal reserve|ecb|boj|monetary policy|rate decision|policy shift/.test(category)) return 'calm_authority';
  if (input.impact === 'high' || input.impact === 'critical' ||
      /cpi|nfp|payroll|geopolit|shock|volatility|emergency/.test(category)) return 'urgent_alert';
  if (/technical|liquidity|sweep|support|resistance|structure|gold|index/.test(category)) return 'tactical_insight';
  return 'community_pulse';
}

function clean(value: string | undefined): string {
  return (value ?? '').trim();
}

function ensureSafe(copy: string): void {
  const result = scanForProhibitedLanguage(copy);
  if (!result.passed) {
    const terms = result.violations.map(item => item.matched).join(', ');
    throw new Error(`Community dispatch blocked by editorial safety policy: ${terms}`);
  }
}

/**
 * Build a human-sounding community note from already-verified facts.
 * Manual copy is returned byte-for-byte as supplied, with only the required
 * safety disclosure appended; channel formatting is intentionally bypassed.
 */
export function createHumanCommunityVoice(input: HumanCommunityVoiceInput): HumanCommunityVoiceDispatch {
  const headline = clean(input.headline);
  const summary = clean(input.summary);
  if (!headline || !summary) throw new Error('A verified headline and summary are required.');

  const manual = input.humanTakeover === true || input.manualOverrideText !== undefined;
  if (manual) {
    if (typeof input.manualOverrideText !== 'string' || input.manualOverrideText.length === 0) {
      throw new Error('Human takeover requires non-empty manualOverrideText.');
    }
    const preserved = input.manualOverrideText + '\n\n' + COMMUNITY_SAFETY_DISCLOSURE;
    ensureSafe(preserved);
    return {
      emotion: input.emotion ?? inferEmotion(input),
      telegram: preserved,
      whatsapp: preserved,
      humanTakeover: true,
      safetyDisclosure: COMMUNITY_SAFETY_DISCLOSURE
    };
  }

  const emotion = inferEmotion(input);
  const prompt = clean(input.communityPrompt) || DEFAULT_PROMPTS[emotion];
  const focus = clean(input.assetFocus);
  const catalyst = clean(input.catalyst);
  const session = clean(input.sessionContext);
  const risk = clean(input.riskContext);
  const source = clean(input.sourceAttribution);
  const takeaways = (input.takeaways ?? []).map(clean).filter(Boolean);

  const opening: Record<CommunityEmotion, string> = {
    calm_authority: 'A measured read on the policy backdrop:',
    urgent_alert: 'This is a session to slow things down and stay close to confirmed updates:',
    tactical_insight: 'A practical structure check before the next move:',
    community_pulse: 'A quick check-in with the desk and the wider trading community:'
  };

  const telegramLines = [
    `<b>${headline}</b>`, '',
    opening[emotion], summary,
    focus ? `<b>In focus:</b> ${focus}` : '',
    catalyst ? `<b>Catalyst:</b> ${catalyst}` : '',
    takeaways.length ? '<b>Key takeaways</b>' : '',
    ...takeaways.map(item => `• ${item}`),
    session ? `<b>Session context:</b> ${session}` : '',
    risk ? `<b>Risk to keep in view:</b> ${risk}` : '',
    source ? `<b>Source:</b> ${source}` : '',
    '', `<b>Community desk:</b> ${prompt}`, '', COMMUNITY_SAFETY_DISCLOSURE
  ].filter((line, index, all) => line !== '' || (index > 0 && all[index - 1] !== ''));

  const whatsappLines = [
    `*${headline}*`, '', summary,
    focus ? `*In focus:* ${focus}` : '',
    catalyst ? `*Why it matters:* ${catalyst}` : '',
    takeaways.length ? takeaways.map(item => `• ${item}`).join('\n') : '',
    session ? `*Session:* ${session}` : '',
    risk ? `*Keep in mind:* ${risk}` : '',
    source ? `Source: ${source}` : '',
    '', prompt, '', COMMUNITY_SAFETY_DISCLOSURE
  ].filter(Boolean);

  const telegram = telegramLines.join('\n');
  const whatsapp = whatsappLines.join('\n');
  ensureSafe(telegram);
  ensureSafe(whatsapp);

  return {
    emotion, telegram, whatsapp, humanTakeover: false,
    safetyDisclosure: COMMUNITY_SAFETY_DISCLOSURE
  };
}

export const formatHumanCommunityDispatch = createHumanCommunityVoice;
