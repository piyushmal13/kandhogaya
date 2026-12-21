const source = "ifx_tradebook_local_trades_v1";
const archive = "ifx_tradebook_quarantined_drafts_v1";

// Never assign unowned rows to the current account. Keep the exact serialized
// batch so retry after a storage error cannot duplicate it or round trade IDs.
export function isolateGuestDrafts(storage: Storage): "none" | "retained" | "archived" {
  try {
    const raw = storage.getItem(source);
    if (!raw) return "none";
    const rows = JSON.parse(raw);
    if (!Array.isArray(rows)) return "retained";
    if (!rows.length) return "none";
    const prior = storage.getItem(archive);
    const previous = prior === null ? {rows: [], count: 0} : JSON.parse(prior);
    if (!previous || !Array.isArray(previous.rows)) return "retained";
    const batches: string[] = previous.batches ?? [];
    if (!Array.isArray(batches) || !batches.every(v => typeof v === "string")) return "retained";
    if (!batches.includes(raw)) {
      const next = JSON.stringify({...previous, batches: [...batches, raw],
        count: previous.rows.length + batches.reduce((n,b) => n + JSON.parse(b).length, 0) + rows.length,
        quarantinedAt: new Date().toISOString()});
      if (storage.getItem(archive) !== prior) return "retained";
      storage.setItem(archive, next);
      if (storage.getItem(archive) !== next) return "retained";
    }
    if (storage.getItem(source) !== raw) return "retained";
    storage.removeItem(source);
    return "archived";
  } catch {
    return "retained";
  }
}
