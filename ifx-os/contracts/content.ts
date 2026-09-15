/**
 * iFXTrades OS — Content Variant & Editorial Data Contracts
 * Location: /ifx-os/contracts/content.ts
 */

export type TargetChannel =
  | 'website'
  | 'telegram'
  | 'whatsapp'
  | 'linkedin'
  | 'instagram'
  | 'email';

export type VariantType =
  | 'article'
  | 'breaking_alert'
  | 'daily_brief'
  | 'market_wrap'
  | 'carousel_script'
  | 'reel_script'
  | 'newsletter_note';

export type ContentOrigin = 'automatic' | 'manual' | 'hybrid';

export interface InstagramSlide {
  slide_number: number;
  header: string;
  bullet_points: string[];
  visual_prompt_notes?: string;
}

export interface IfxContentVariant {
  id: string; // UUID
  event_id: string; // Foreign key linking to IfxEvent
  channel: TargetChannel;
  variant_type: VariantType;

  title: string;
  body: string;
  summary?: string;
  payload?: {
    slides?: InstagramSlide[];
    hashtags?: string[];
    deep_link?: string;
    cta_text?: string;
    media_url?: string;
  };

  word_count: number;
  model_name: string;
  prompt_version: string;
  status: 'draft' | 'approved' | 'rejected' | 'published';

  created_at: string;
  updated_at: string;
}
