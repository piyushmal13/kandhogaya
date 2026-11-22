import { supabase } from "../lib/supabase";
import type { TradeExecution } from "../lib/forexMath";

export interface JournalAccount {
  id: string;
  user_id: string;
  account_name: string;
  currency: string;
  starting_balance: number;
  created_at: string;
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

type TradeInput = Omit<TradeExecution, "id"> & { ticket?: string; accountCurrency?: string };

const accountColumns = "id,user_id,account_name,currency,starting_balance,created_at";
const tradeColumns = "id,account_id,user_id,ticket_number,symbol,direction,lots,open_time,close_time,open_price,close_price,stop_loss,take_profit,pnl,commission,swap,account_currency,setup_tag,notes";

async function requireUserId(): Promise<string> {
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) throw new Error("Please sign in to access your trading journal.");
  return data.user.id;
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
  if (createError) throw new Error(`Unable to create journal account: ${createError.message}`);
  return created as unknown as JournalAccount;
}

function toDatabaseTrade(trade: TradeInput, account: JournalAccount, userId: string) {
  return {
    account_id: account.id,
    user_id: userId,
    ticket_number: trade.ticket?.trim() || null,
    symbol: trade.symbol.trim().toUpperCase(),
    direction: trade.direction,
    lots: trade.lots,
    open_time: trade.openTime,
    close_time: trade.closeTime,
    open_price: trade.openPrice,
    close_price: trade.closePrice,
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
    pnl: Number(row.pnl), commission: Number(row.commission ?? 0),
    swap: Number(row.swap ?? 0), notes: row.notes ?? undefined,
    tag: row.setup_tag ?? undefined, account_currency: row.account_currency
  };
}

export async function fetchTrades(accountId?: string): Promise<JournalTrade[]> {
  const userId = await requireUserId();
  const account = accountId ? null : await fetchOrCreateDefaultAccount();
  let query = supabase.from("journal_trades").select(tradeColumns).eq("user_id", userId)
    .order("close_time", { ascending: true });
  query = query.eq("account_id", accountId || account!.id);
  const { data, error } = await query;
  if (error) throw new Error(`Unable to load journal trades: ${error.message}`);
  return (data || []).map(fromDatabaseTrade);
}

export async function createTrade(trade: TradeInput, accountId?: string): Promise<JournalTrade> {
  const userId = await requireUserId();
  const account = accountId ? { id: accountId, currency: trade.accountCurrency || "USD" } as JournalAccount : await fetchOrCreateDefaultAccount();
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

export async function bulkUpsertTrades(trades: TradeInput[], accountId?: string): Promise<{ inserted: number; skipped: number }> {
  if (!trades.length) return { inserted: 0, skipped: 0 };
  const userId = await requireUserId();
  const account = accountId ? { id: accountId, currency: trades[0].accountCurrency || "USD" } as JournalAccount : await fetchOrCreateDefaultAccount();
  const tickets = [...new Set(trades.map(t => t.ticket?.trim()).filter((v): v is string => Boolean(v)))];
  const existing = tickets.length
    ? await supabase.from("journal_trades").select("ticket_number").eq("user_id", userId).eq("account_id", account.id).in("ticket_number", tickets)
    : { data: [], error: null };
  if (existing.error) throw new Error(`Unable to check duplicate tickets: ${existing.error.message}`);
  const seen = new Set((existing.data || []).map((row: any) => row.ticket_number));
  const batchSeen = new Set<string>();
  const fresh = trades.filter(t => {
    const ticket = t.ticket?.trim();
    if (!ticket) return true;
    if (seen.has(ticket) || batchSeen.has(ticket)) return false;
    batchSeen.add(ticket);
    return true;
  });
  if (!fresh.length) return { inserted: 0, skipped: trades.length };
  const { error } = await supabase.from("journal_trades").insert(fresh.map(t => toDatabaseTrade(t, account, userId)));
  if (error) throw new Error(`Unable to import trades: ${error.message}`);
  return { inserted: fresh.length, skipped: trades.length - fresh.length };
}

export async function createAccount(input: {
  account_name: string; currency: string; starting_balance: number; broker_name?: string;
}): Promise<JournalAccount> {
  const userId = await requireUserId();
  const { data, error } = await supabase.from("journal_accounts")
    .insert({ ...input, user_id: userId }).select(accountColumns).single();
  if (error) throw new Error(`Unable to create journal account: ${error.message}`);
  return data as unknown as JournalAccount;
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

export const journalService = {
  fetchOrCreateDefaultAccount, createAccount, updateAccount, deleteAccount, fetchTrades, createTrade, updateTrade, deleteTrade, bulkUpsertTrades
};
