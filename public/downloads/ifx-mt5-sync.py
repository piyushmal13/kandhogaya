#!/usr/bin/env python3
"""
IFXTrades Free Local / VPS MT5 Investor-Password Auto-Sync Bridge
------------------------------------------------------------------
Zero-cost ($0) continuous tradebook sync using the official MetaTrader5 Python package.
Works with a Read-Only Investor Password or your currently running MT5 terminal.

Quick Setup:
  1. pip install MetaTrader5 requests
  2. python ifx-mt5-sync.py --token YOUR_SYNC_TOKEN --days 30
     (Optional Investor Password login: --login 123456 --password YOUR_INV_PASS --server Broker-Live)
"""

import argparse
import os
import time
from datetime import datetime, timedelta, timezone

import MetaTrader5 as mt5
import requests

DEFAULT_API = "https://www.ifxtrades.com/api/journal/ingest-mt5"


def parse_args():
    parser = argparse.ArgumentParser(description="IFXTrades Free MT5 Tradebook Sync")
    parser.add_argument("--token", default=os.getenv("IFX_SYNC_TOKEN", ""), help="Webhook Sync Token from /journal")
    parser.add_argument("--api", default=os.getenv("IFX_API_URL", DEFAULT_API), help="IFXTrades ingest-mt5 endpoint URL")
    parser.add_argument("--login", type=int, default=None, help="Optional MT5 account number")
    parser.add_argument("--password", default=None, help="Optional Read-Only Investor Password")
    parser.add_argument("--server", default=None, help="Optional MT5 broker server name")
    parser.add_argument("--days", type=int, default=30, help="Lookback window in days (default: 30)")
    parser.add_argument("--interval", type=int, default=30, help="Polling interval in seconds (default: 30)")
    parser.add_argument("--once", action="store_true", help="Sync once and exit")
    return parser.parse_args()


def to_iso(ts: int) -> str:
    return datetime.fromtimestamp(ts, tz=timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def collect_closed_trades(days: int):
    end = datetime.now(timezone.utc) + timedelta(hours=12)
    start = datetime.now(timezone.utc) - timedelta(days=days)
    deals = mt5.history_deals_get(start, end)
    if not deals:
        return []

    by_position = {}
    for d in deals:
        if d.type not in (mt5.DEAL_TYPE_BUY, mt5.DEAL_TYPE_SELL):
            continue
        pos_id = str(d.position_id or d.order or d.ticket)
        by_position.setdefault(pos_id, []).append(d)

    trades = []
    for pos_id, pos_deals in by_position.items():
        entries = [x for x in pos_deals if x.entry == mt5.DEAL_ENTRY_IN]
        exits = [x for x in pos_deals if x.entry in (mt5.DEAL_ENTRY_OUT, mt5.DEAL_ENTRY_OUT_BY, mt5.DEAL_ENTRY_INOUT)]
        if not exits:
            continue
        open_deal = entries[0] if entries else pos_deals[0]
        close_deal = exits[-1]
        total_pnl = sum(float(x.profit) for x in exits)
        total_comm = sum(float(x.commission) for x in pos_deals)
        total_swap = sum(float(x.swap) for x in pos_deals)
        total_lots = sum(float(x.volume) for x in exits)
        direction = "BUY" if open_deal.type == mt5.DEAL_TYPE_BUY else "SELL"

        trades.append({
            "ticket": pos_id,
            "symbol": str(open_deal.symbol).upper(),
            "direction": direction,
            "lots": round(total_lots, 4),
            "open_time": to_iso(int(open_deal.time)),
            "close_time": to_iso(int(close_deal.time)),
            "open_price": float(open_deal.price),
            "close_price": float(close_deal.price),
            "commission": round(total_comm, 2),
            "swap": round(total_swap, 2),
            "pnl": round(total_pnl, 2),
        })
    return trades


def main():
    args = parse_args()
    if not args.token or len(args.token.strip()) < 8:
        raise SystemExit("Error: pass --token YOUR_SYNC_TOKEN from https://www.ifxtrades.com/journal")

    init_ok = mt5.initialize(login=args.login, password=args.password, server=args.server) if args.login else mt5.initialize()
    if not init_ok:
        raise SystemExit(f"MetaTrader5 initialization failed: {mt5.last_error()}")

    info = mt5.account_info()
    print(f"[IFXTrades Sync] Connected to MT5 #{info.login if info else 'local'} ({info.server if info else 'terminal'})")
    sent_tickets = set()

    try:
        while True:
            trades = collect_closed_trades(args.days)
            fresh = [t for t in trades if f"{t['ticket']}:{t['close_time']}" not in sent_tickets]
            if fresh:
                for idx in range(0, len(fresh), 50):
                    batch = fresh[idx:idx + 50]
                    res = requests.post(
                        args.api,
                        headers={
                            "Content-Type": "application/json",
                            "x-sync-token": args.token.strip(),
                        },
                        json={
                            "sync_token": args.token.strip(),
                            "platform": "MT5",
                            "account_login": str(info.login) if info else "",
                            "broker_server": str(info.server) if info else "",
                            "trades": batch,
                        },
                        timeout=15,
                    )
                    if res.ok:
                        for t in batch:
                            sent_tickets.add(f"{t['ticket']}:{t['close_time']}")
                        print(f"[IFXTrades Sync] Pushed {len(batch)} closed trade(s).")
                    else:
                        print(f"[IFXTrades Sync] Server returned HTTP {res.status_code}: {res.text[:200]}")
            if args.once:
                break
            time.sleep(max(10, args.interval))
    finally:
        mt5.shutdown()


if __name__ == "__main__":
    main()
