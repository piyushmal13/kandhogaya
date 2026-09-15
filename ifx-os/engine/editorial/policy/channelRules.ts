/**
 * iFXTrades OS — Channel Editorial Rules & Constraints
 * Location: /ifx-os/engine/editorial/policy/channelRules.ts
 * 
 * Strict specifications for all 6 distribution channels.
 */

import { EditorialChannel } from '../../../contracts/editorial';

export interface ChannelPolicyRule {
  channel: EditorialChannel;
  minCharacters: number;
  maxCharacters: number;
  minWords: number;
  maxWords: number;
  requiresMediaBrief: boolean;
  requiresSeoMetadata: boolean;
  requiresSourceAttribution: boolean;
  maxHashtags?: number;
  maxSubjectLength?: number;
  maxPreviewTextLength?: number;
}

export const CHANNEL_POLICY_RULES: Record<EditorialChannel, ChannelPolicyRule> = {
  WEBSITE: {
    channel: 'WEBSITE',
    minCharacters: 500,
    maxCharacters: 15000,
    minWords: 80,
    maxWords: 2500,
    requiresMediaBrief: false,
    requiresSeoMetadata: true,
    requiresSourceAttribution: true
  },
  TELEGRAM: {
    channel: 'TELEGRAM',
    minCharacters: 100,
    maxCharacters: 4096,
    minWords: 20,
    maxWords: 700,
    requiresMediaBrief: false,
    requiresSeoMetadata: false,
    requiresSourceAttribution: true
  },
  WHATSAPP: {
    channel: 'WHATSAPP',
    minCharacters: 80,
    maxCharacters: 4096,
    minWords: 15,
    maxWords: 600,
    requiresMediaBrief: false,
    requiresSeoMetadata: false,
    requiresSourceAttribution: true
  },
  LINKEDIN: {
    channel: 'LINKEDIN',
    minCharacters: 200,
    maxCharacters: 3000,
    minWords: 40,
    maxWords: 500,
    requiresMediaBrief: false,
    requiresSeoMetadata: false,
    requiresSourceAttribution: true,
    maxHashtags: 5
  },
  INSTAGRAM: {
    channel: 'INSTAGRAM',
    minCharacters: 100,
    maxCharacters: 2200,
    minWords: 20,
    maxWords: 350,
    requiresMediaBrief: true, // Instagram requires a media brief for visual generation
    requiresSeoMetadata: false,
    requiresSourceAttribution: true,
    maxHashtags: 10
  },
  EMAIL: {
    channel: 'EMAIL',
    minCharacters: 250,
    maxCharacters: 20000,
    minWords: 50,
    maxWords: 3000,
    requiresMediaBrief: false,
    requiresSeoMetadata: false,
    requiresSourceAttribution: true,
    maxSubjectLength: 80,
    maxPreviewTextLength: 140
  }
};

export interface ChannelRuleValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

/**
 * Validates a text or variant against specific channel rules
 */
export function validateChannelRules(
  channel: EditorialChannel,
  data: {
    bodyText: string;
    characterCount: number;
    wordCount: number;
    hasMediaBrief?: boolean;
    hasSeoMetadata?: boolean;
    hasSources?: boolean;
    hashtagCount?: number;
    subjectLength?: number;
    previewTextLength?: number;
  }
): ChannelRuleValidationResult {
  const rule = CHANNEL_POLICY_RULES[channel];
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!rule) {
    return { valid: false, errors: [`Unknown channel: ${channel}`], warnings: [] };
  }

  // Character length checks
  if (data.characterCount < rule.minCharacters) {
    errors.push(`${channel} content character count (${data.characterCount}) is below minimum (${rule.minCharacters})`);
  }
  if (data.characterCount > rule.maxCharacters) {
    errors.push(`${channel} content character count (${data.characterCount}) exceeds maximum (${rule.maxCharacters})`);
  }

  // Word count checks
  if (data.wordCount < rule.minWords) {
    errors.push(`${channel} content word count (${data.wordCount}) is below minimum (${rule.minWords})`);
  }
  if (data.wordCount > rule.maxWords) {
    errors.push(`${channel} content word count (${data.wordCount}) exceeds maximum (${rule.maxWords})`);
  }

  // Media brief requirements
  if (rule.requiresMediaBrief && !data.hasMediaBrief) {
    errors.push(`${channel} requires a media_brief object for visual asset generation`);
  }

  // SEO metadata requirements
  if (rule.requiresSeoMetadata && !data.hasSeoMetadata) {
    errors.push(`${channel} requires seo_metadata object for indexing`);
  }

  // Source attribution requirements
  if (rule.requiresSourceAttribution && !data.hasSources) {
    warnings.push(`${channel} variant does not explicitly list source citations`);
  }

  // Hashtag bounds
  if (rule.maxHashtags !== undefined && (data.hashtagCount ?? 0) > rule.maxHashtags) {
    errors.push(`${channel} has ${(data.hashtagCount ?? 0)} hashtags, exceeding limit of ${rule.maxHashtags}`);
  }

  // Email specific bounds
  if (channel === 'EMAIL') {
    if (data.subjectLength !== undefined && rule.maxSubjectLength && data.subjectLength > rule.maxSubjectLength) {
      errors.push(`Email subject length (${data.subjectLength}) exceeds maximum of ${rule.maxSubjectLength} chars`);
    }
    if (data.previewTextLength !== undefined && rule.maxPreviewTextLength && data.previewTextLength > rule.maxPreviewTextLength) {
      errors.push(`Email preview text length (${data.previewTextLength}) exceeds maximum of ${rule.maxPreviewTextLength} chars`);
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings
  };
}
