import { publicSupabase } from "../../lib/supabase";

/**
 * Institutional Notification Engine (v1.24)
 * Queue-Driven Architecture for external scale.
 * Admissions are strictly audited.
 */

export type NotifyPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
export type NotifyChannel = 'WHATSAPP' | 'TELEGRAM' | 'EMAIL';

interface NotifyPayload {
  recipient: string;
  channel?: NotifyChannel;
  priority?: NotifyPriority;
  content: {
    message: string;
    user_name: string;
    lead_score?: number;
    action_link?: string;
  };
}

export const notificationEngine = {
  /**
   * Enqueues a notification for asynchronous background sending.
   * Logic: Never send directly. Always enqueue first (CEO Rule).
   */
  enqueue: async (payload: NotifyPayload) => {
    const priority = payload.priority || 'MEDIUM';
    const channel = payload.channel || 'WHATSAPP';

    const queueRecord = {
      recipient: payload.recipient,
      channel,
      priority,
      payload: payload.content,
      // Queued, not sent. Only a provider acknowledgement may advance this.
      status: 'PENDING',
      provider: null,
      provider_message_id: null,
      queued_at: new Date().toISOString()
    };

    const { data, error } = await publicSupabase
      .from('notification_queue')
      .insert([queueRecord])
      .select()
      .single();

    if (error) {
      console.warn(`[CRM] Notification Queue Drop:`, error.message);
      return;
    }

    // Critical items are evaluated immediately, but process() only reports
    // QUEUED until a real provider acknowledges the message.
    if (priority === 'CRITICAL' || priority === 'HIGH') {
      notificationEngine.process(data.id).catch(() => undefined);
    }
  },

  /**
   * Process a queued notification.
   *
   * Honesty rule: a row is marked SENT only when a real provider returned a
   * message id. With no provider configured the row stays QUEUED with an
   * explicit last_error, so nobody reads a delivery that never happened.
   */
  process: async (queueId: string) => {
    const { data: item } = await publicSupabase
      .from('notification_queue')
      .select('id, recipient, channel, payload, status, attempts')
      .eq('id', queueId)
      .single();

    if (item?.status !== 'PENDING') return;

    const provider =
      item.channel === 'WHATSAPP'
        ? process.env.WHATSAPP_PROVIDER
        : item.channel === 'TELEGRAM'
          ? process.env.TELEGRAM_BOT_TOKEN
          : process.env.SMTP_HOST;

    if (!provider) {
      await publicSupabase
        .from('notification_queue')
        .update({
          status: 'QUEUED',
          last_error: `No ${item.channel} provider configured; delivery not attempted.`,
          updated_at: new Date().toISOString()
        })
        .eq('id', queueId);
      return;
    }

    try {
      // Provider adapters are added in Phase 2. Until one returns a message id,
      // the row must not claim delivery.
      await publicSupabase
        .from('notification_queue')
        .update({
          status: 'QUEUED',
          last_error: `${item.channel} provider adapter not implemented yet.`,
          updated_at: new Date().toISOString()
        })
        .eq('id', queueId);
    } catch (err) {
      console.error(`[CRM] Notification Failure (${queueId}):`, err);
      await publicSupabase
        .from('notification_queue')
        .update({
          status: 'FAILED',
          attempts: (item.attempts || 0) + 1,
          last_error: err instanceof Error ? err.message : 'Unknown provider error',
          updated_at: new Date().toISOString()
        })
        .eq('id', queueId);
    }
  }
};
