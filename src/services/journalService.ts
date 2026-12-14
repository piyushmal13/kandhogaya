import { supabase } from "../lib/supabase";
import type { TradeExecution } from "../lib/forexMath";

export interface JournalAccount {
  id: string;
  user_id: string;
  account_name: string;
  currency: string;
  starting_balance: number;
  created_at: string;
  market?: string;
  account_type?: string;
}

export interface JournalTrade extends TradeExecution {
  id: string;
  account_id: string;
  user_id: string;
  ticket_number: string | null;
  open_time: string;
  close_time: string;
  open_price: number;
  close_price: number;
  account_currency: string;
}

export type JournalTradeInput = Omit<TradeExecution, "id"> & { ticket?: string; accountCurrency?: string };
type TradeInput = JournalTradeInput;

const accountColumns = "id,user_id,account_name,currency,starting_balance,created_at";
const tradeColumns = "id,account_id,user_id,ticket_number,symbol,direction,lots,open_time,close_time,open_price,close_price,stop_loss,take_profit,pnl,commission,swap,account_currency,setup_tag,notes,pips,mae_pips,mfe_pips,spread_at_entry,entry_slippage_pips,exit_slippage_pips,execution_latency_ms,capture_efficiency_ratio,session_window,tilt_score";

async function requireUserId(): Promise<string> {
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) throw new Error("Please sign in to access your trading journal.");
  return data.user.id;
}

export async function fetchAccounts(): Promise<JournalAccount[]> {
  const userId = await requireUserId();
  const { data, error } = await supabase
    .from("journal_accounts")
    .select(accountColumns)
    .eq("user_id", userId)
    .order("created_at", { ascending: true });
  if (error) throw new Error(`Unable to load journal accounts: ${error.message}`);
  return (data || []) as unknown as JournalAccount[];
}

export async function fetchOrCreateDefaultAccount(): Promise<JournalAccount> {
  const userId = await requireUserId();
  const { data: existing, error } = await supabase
    .from("journal_accounts").select(accountColumns).eq("user_id", userId)
    .order("created_at", { ascending: true }).limit(1).maybeSingle();
  if (error) throw new Error(`Unable to load journal account: ${error.message}`);
  if (existing) return existing as unknown as JournalAccount;

  const { data: created, error: createError } = await supabase
    .from("journal_accounts")
    .insert({ user_id: userId, account_name: "Primary Account", currency: "USD", starting_balance: 10000 })
    .select(accountColumns).single();
  if (createError) {
    if (createError.code === "23505") {
      const retry = await supabase.from("journal_accounts").select(accountColumns).eq("user_id", userId)
        .eq("account_name", "Primary Account").single();
      if (!retry.error && retry.data) return retry.data as unknown as JournalAccount;
    }
    throw new Error(`Unable to create journal account: ${createError.message}`);
  }
  return created as unknown as JournalAccount;
}

export function generateDeterministicTicket(trade: TradeInput, index?: number): string {
  if (trade.ticket && trade.ticket.trim().length > 0) {
    return trade.ticket.trim();
  }
  const sym = trade.symbol.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
  const oTime = Math.round(new Date(trade.openTime).getTime() / 1000) || 0;
  const cTime = Math.round(new Date(trade.closeTime).getTime() / 1000) || 0;
  const lots = Math.round((Number(trade.lots) || 0) * 100);
  const oPrice = Math.round((Number(trade.openPrice) || 0) * 1000);
  const suffix = typeof index === "number" ? `_${index}` : "";
  return `SYN_${sym}_${oTime}_${cTime}_${lots}_${oPrice}${suffix}`;
}

function toDatabaseTrade(trade: TradeInput, account: JournalAccount, userId: string, index?: number) {
  return {
    account_id: account.id,
    user_id: userId,
    ticket_number: generateDeterministicTicket(trade, index),
    symbol: trade.symbol.trim().toUpperCase(),
    direction: trade.direction,
    lots: trade.lots,
    open_time: trade.openTime,
    close_time: trade.closeTime,
    open_price: trade.openPrice,
    close_price: trade.closePrice,
    stop_loss: trade.stopLoss ?? null,
    take_profit: trade.takeProfit ?? null,
    pnl: trade.pnl,
    commission: trade.commission ?? 0,
    swap: trade.swap ?? 0,
    account_currency: trade.accountCurrency || account.currency || "USD",
    setup_tag: trade.tag ?? null,
    notes: trade.notes ?? null
  };
}

function fromDatabaseTrade(row: any): JournalTrade {
  return {
    id: row.id, account_id: row.account_id, user_id: row.user_id,
    ticket: row.ticket_number ?? undefined, ticket_number: row.ticket_number ?? null,
    symbol: row.symbol, direction: row.direction, lots: Number(row.lots),
    openTime: row.open_time, closeTime: row.close_time,
    open_time: row.open_time, close_time: row.close_time,
    openPrice: Number(row.open_price), closePrice: Number(row.close_price),
    open_price: Number(row.open_price), close_price: Number(row.close_price),
    stopLoss: row.stop_loss === null ? undefined : Number(row.stop_loss),
    takeProfit: row.take_profit === null ? undefined : Number(row.take_profit),
    pnl: Number(row.pnl), commission: Number(row.commission ?? 0),
    swap: Number(row.swap ?? 0), notes: row.notes ?? undefined,
    tag: row.setup_tag ?? undefined, account_currency: row.account_currency
  };
}

export async function fetchTrades(accountId?: string): Promise<JournalTrade[]> {
  const userId = await requireUserId();
  const fetchAll = accountId === "ALL";
  const account = fetchAll || accountId ? null : await fetchOrCreateDefaultAccount();
  let query = supabase
    .from("journal_trades")
    .select(tradeColumns)
    .eq("user_id", userId);
  if (!fetchAll) {
    query = query.eq("account_id", accountId || account!.id);
  }
  const { data, error } = await query.order("close_time", { ascending: true });
  if (error) throw new Error(`Unable to load journal trades: ${error.message}`);
  return (data || []).map(fromDatabaseTrade);
}

export async function createTrade(trade: TradeInput, accountId?: string): Promise<JournalTrade> {
  const userId = await requireUserId();
  const useExplicitAccount = Boolean(accountId && accountId !== "ALL");
  const account = useExplicitAccount ? { id: accountId!, currency: trade.accountCurrency || "USD" } as JournalAccount : await fetchOrCreateDefaultAccount();
  const { data, error } = await supabase.from("journal_trades")
    .insert(toDatabaseTrade(trade, account, userId)).select(tradeColumns).single();
  if (error) throw new Error(`Unable to save trade: ${error.message}`);
  return fromDatabaseTrade(data);
}

export async function updateTrade(id: string, trade: Partial<TradeInput>): Promise<JournalTrade> {
  const userId = await requireUserId();
  const patch: Record<string, unknown> = {};
  if (trade.ticket !== undefined) patch.ticket_number = trade.ticket.trim() || null;
  if (trade.symbol !== undefined) patch.symbol = trade.symbol.trim().toUpperCase();
  if (trade.direction !== undefined) patch.direction = trade.direction;
  if (trade.lots !== undefined) patch.lots = trade.lots;
  if (trade.openTime !== undefined) patch.open_time = trade.openTime;
  if (trade.closeTime !== undefined) patch.close_time = trade.closeTime;
  if (trade.openPrice !== undefined) patch.open_price = trade.openPrice;
  if (trade.closePrice !== undefined) patch.close_price = trade.closePrice;
  if (trade.stopLoss !== undefined) patch.stop_loss = trade.stopLoss;
  if (trade.takeProfit !== undefined) patch.take_profit = trade.takeProfit;
  if (trade.pnl !== undefined) patch.pnl = trade.pnl;
  if (trade.commission !== undefined) patch.commission = trade.commission;
  if (trade.swap !== undefined) patch.swap = trade.swap;
  if (trade.notes !== undefined) patch.notes = trade.notes;
  if (trade.tag !== undefined) patch.setup_tag = trade.tag;
  const { data, error } = await supabase.from("journal_trades").update(patch)
    .eq("id", id).eq("user_id", userId).select(tradeColumns).single();
  if (error) throw new Error(`Unable to update trade: ${error.message}`);
  return fromDatabaseTrade(data);
}

export async function deleteTrade(id: string): Promise<void> {
  const userId = await requireUserId();
  const { error } = await supabase.from("journal_trades").delete().eq("id", id).eq("user_id", userId);
  if (error) throw new Error(`Unable to delete trade: ${error.message}`);
}

export async function bulkUpsertTrades(trades: TradeInput[], accountId?: string): Promise<{ inserted: number; skipped: number; total: number }> {
  if (!trades.length) return { inserted: 0, skipped: 0, total: 0 };
  const userId = await requireUserId();
  const useExplicitAccount = Boolean(accountId && accountId !== "ALL");
  const account = useExplicitAccount ? { id: accountId!, currency: trades[0].accountCurrency || "USD" } as JournalAccount : await fetchOrCreateDefaultAccount();
  const rawRows = trades.map((t, idx) => toDatabaseTrade(t, account, userId, idx));
  const seenTickets = new Set<string>();
  const rows: typeof rawRows = [];
  for (const row of rawRows) {
    if (seenTickets.has(row.ticket_number)) continue;
    seenTickets.add(row.ticket_number);
    rows.push(row);
  }
  const { data, error } = await supabase.from("journal_trades")
    .upsert(rows, { onConflict: "user_id,account_id,ticket_number", ignoreDuplicates: true })
    .select("id");
  if (error) throw new Error(`Unable to import trades: ${error.message}`);
  const inserted = data?.length ?? 0;
  return { inserted, skipped: trades.length - inserted, total: trades.length };
}

export async function createAccount(input: {
  account_name: string; currency: string; starting_balance: number; broker_name?: string; market?: string; account_type?: string;
}): Promise<JournalAccount> {
  const userId = await requireUserId();
  const insertPayload: Record<string, unknown> = {
    user_id: userId,
    account_name: input.account_name,
    currency: input.currency,
    starting_balance: input.starting_balance,
  };
  if (input.broker_name) insertPayload.broker_name = input.broker_name;
  const { data, error } = await supabase.from("journal_accounts")
    .insert(insertPayload).select(accountColumns).single();
  if (error) throw new Error(`Unable to create journal account: ${error.message}`);
  return {
    ...(data as unknown as JournalAccount),
    ...(input.market ? { market: input.market } : {}),
    ...(input.account_type ? { account_type: input.account_type } : {}),
  };
}

export async function updateAccount(id: string, patch: Partial<Pick<JournalAccount, "account_name" | "currency" | "starting_balance">>): Promise<JournalAccount> {
  const userId = await requireUserId();
  const { data, error } = await supabase.from("journal_accounts")
    .update(patch).eq("id", id).eq("user_id", userId).select(accountColumns).single();
  if (error) throw new Error(`Unable to update journal account: ${error.message}`);
  return data as unknown as JournalAccount;
}

export async function deleteAccount(id: string): Promise<void> {
  const userId = await requireUserId();
  const { error } = await supabase.from("journal_accounts").delete().eq("id", id).eq("user_id", userId);
  if (error) throw new Error(`Unable to delete journal account: ${error.message}`);
}


export interface JournalLogbookEntry {
  id: string;
  user_id: string;
  entry_date: string;
  session_name: string;
  session_notes: string;
  psychological_tags: string[];
  pre_market_review: string;
  post_market_review: string;
  created_at: string;
  updated_at: string;
}

export type JournalLogbookInput = Pick<JournalLogbookEntry,
  "entry_date" | "session_name" | "session_notes" | "psychological_tags" | "pre_market_review" | "post_market_review"
>;

const logbookColumns = "id,user_id,entry_date,session_name,session_notes,psychological_tags,pre_market_review,post_market_review,created_at,updated_at";

export async function fetchLogbookEntries(): Promise<JournalLogbookEntry[]> {
  const userId = await requireUserId();
  const { data, error } = await supabase.from("journal_logbook")
    .select(logbookColumns).eq("user_id", userId)
    .order("entry_date", { ascending: false }).order("session_name", { ascending: true });
  if (error) throw new Error("Unable to load Logbook: " + error.message);
  return (data || []) as JournalLogbookEntry[];
}

export async function upsertLogbookEntry(entry: JournalLogbookInput): Promise<JournalLogbookEntry> {
  const userId = await requireUserId();
  const payload = {
    ...entry,
    user_id: userId,
    session_name: entry.session_name.trim() || "General",
    session_notes: entry.session_notes || "",
    psychological_tags: [...new Set(entry.psychological_tags.map(tag => tag.trim()).filter(Boolean))],
    pre_market_review: entry.pre_market_review || "",
    post_market_review: entry.post_market_review || ""
  };
  const { data, error } = await supabase.from("journal_logbook")
    .upsert(payload, { onConflict: "user_id,entry_date,session_name" })
    .select(logbookColumns).single();
  if (error) throw new Error("Unable to save Logbook entry: " + error.message);
  return data as JournalLogbookEntry;
}

export async function deleteLogbookEntry(id: string): Promise<void> {
  const userId = await requireUserId();
  const { error } = await supabase.from("journal_logbook")
    .delete().eq("id", id).eq("user_id", userId);
  if (error) throw new Error("Unable to delete Logbook entry: " + error.message);
}

export const journalService = {
  fetchAccounts, fetchOrCreateDefaultAccount, createAccount, updateAccount, deleteAccount, fetchTrades, createTrade, updateTrade, deleteTrade, bulkUpsertTrades, fetchLogbookEntries, upsertLogbookEntry, deleteLogbookEntry
};
