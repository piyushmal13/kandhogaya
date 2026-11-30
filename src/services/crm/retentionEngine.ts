import { publicSupabase, safeQuery } from "../../lib/supabase";

/**
 * Institutional Retention Engine (v1.24)
 * Detects inactivity and generates conversion hooks.
 * Admissions are strictly audited.
 */

export const retentionEngine = {
  /**
   * Scans for inactive leads and triggers re-engagement anchors.
   */
  detectInactivity: async () => {
    const threshold = new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString();
    
    // 1. Discover inactive prospects who haven't been re-engaged yet
    const leads = await safeQuery<any[]>(
      publicSupabase
        .from('leads')
        .select('id, email, last_action_at, score')
        .lt('last_action_at', threshold)
        .is('reengagement_triggered_at', null)
        .limit(20)
    );

    if (!leads || leads.length === 0) return;

    // 2. Build personalized discovery hooks
    for (const lead of leads) {
      await retentionEngine.generateHook(lead);
    }
  },

  /**
   * Marks a lead as re-engaged. Priority is derived from the stored lead score
   * only — never from invented "missed signals", which would put a fabricated
   * claim in front of a prospect (AGENTS.md: no fabricated telemetry).
   */
  generateHook: async (lead: { id: string; score?: number | null }) => {
    const score = typeof lead.score === 'number' ? lead.score : null;
    const priorityTag =
      score === null ? undefined : score >= 70 ? 'HIGH_INTENT' : score >= 40 ? 'WARM_INTENT' : 'NURTURE';

    await publicSupabase
      .from('leads')
      .update({
        reengagement_triggered_at: new Date().toISOString(),
        ...(priorityTag ? { priority_tag: priorityTag } : {}),
      })
      .eq('id', lead.id);
  }
};
