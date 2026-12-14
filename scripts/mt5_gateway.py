#!/usr/bin/env python3
"""IFXTrades MT5 Read-Only Python Gateway (Investor Password)."""

import argparse
import sys
import time
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List

import MetaTrader5 as mt5
import requests


def _to_dict(item: Any) -> Dict[str, Any]:
    if item is None:
        return {}
    if hasattr(item, "_asdict"):
        return dict(item._asdict())
    return dict(item)


def _fetch_snapshot(login: int, investor_password: str, server: str, days: int) -> Dict[str, Any]:
    try:
        if not mt5.initialize(login=login, password=investor_password, server=server):
            raise RuntimeError(f"mt5.initialize failed: {mt5.last_error()}")

        account_info = mt5.account_info()
        if account_info is None:
            raise RuntimeError(f"mt5.account_info failed: {mt5.last_error()}")

        to_date = datetime.now(timezone.utc)
        from_date = to_date - timedelta(days=days)

        positions = mt5.positions_get() or ()
        deals = mt5.history_deals_get(from_date, to_date) or ()

        return {
            "account": _to_dict(account_info),
            "open_positions": [_to_dict(p) for p in positions],
            "deals": [_to_dict(d) for d in deals],
        }
    finally:
        mt5.shutdown()


def _post_snapshot(api_url: str, sync_token: str, payload: Dict[str, Any]) -> None:
    resp = requests.post(
        api_url,
        json=payload,
        headers={
            "Content-Type": "application/json",
            "X-IFX-Sync-Token": sync_token,
        },
        timeout=30,
    )
    resp.raise_for_status()


def main() -> int:
    parser = argparse.ArgumentParser(description="IFXTrades MT5 Read-Only Python Gateway")
    parser.add_argument("--login", type=int, required=True, help="MT5 account login")
    parser.add_argument("--investor-password", required=True, help="Read-only investor password")
    parser.add_argument("--server", required=True, help="Broker server name")
    parser.add_argument("--sync-token", required=True, help="IFXTrades X-IFX-Sync-Token")
    parser.add_argument(
        "--api-url",
        default="https://api.ifxtrades.com/api/journal/ingest-mt5",
        help="Ingest endpoint URL",
    )
    parser.add_argument("--days", type=int, default=30, help="History lookback window in days")
    parser.add_argument("--once", action="store_true", help="Run a single sync and exit")
    parser.add_argument("--interval", type=int, default=60, help="Polling interval in seconds")
    args = parser.parse_args()

    while True:
        try:
            payload = _fetch_snapshot(
                args.login, args.investor_password, args.server, args.days
            )
            _post_snapshot(args.api_url, args.sync_token, payload)
            print(
                f"[mt5_gateway] synced account={args.login} "
                f"positions={len(payload['open_positions'])} deals={len(payload['deals'])}"
            )
            if args.once:
                return 0
        except Exception as exc:
            print(f"[mt5_gateway] error: {exc}", file=sys.stderr)
            if args.once:
                return 1
        time.sleep(max(1, args.interval))


if __name__ == "__main__":
    raise SystemExit(main())
