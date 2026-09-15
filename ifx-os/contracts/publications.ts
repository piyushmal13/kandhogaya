/**
 * iFXTrades OS — Channel Publication Data Contracts
 * Location: /ifx-os/contracts/publications.ts
 */

import { TargetChannel } from './content';

export type PublicationStatus =
  | 'queued'
  | 'publishing'
  | 'published'
  | 'failed'
  | 'cancelled';

export interface IfxChannelPublication {
  id: string; // UUID
  event_id: string; // Foreign key linking to IfxEvent
  channel: TargetChannel;
  content_variant_id: string; // Foreign key linking to IfxContentVariant

  status: PublicationStatus;
  external_message_id?: string;
  external_post_id?: string;

  queued_at: string;
  published_at?: string;

  attempt_count: number;
  max_attempts: number;
  last_attempt_at?: string;
  next_retry_at?: string;

  error_code?: string;
  error_message?: string;

  created_at: string;
  updated_at: string;
}
