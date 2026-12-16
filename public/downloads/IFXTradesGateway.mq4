//+------------------------------------------------------------------+
//|                                           IFXTradesGateway.mq4   |
//|                  IFXTrades MT4 Execution Forensics Gateway v1.00 |
//|                    Copyright 2026, IFXTrades (Est. 2018)         |
//|                                       https://www.ifxtrades.com  |
//+------------------------------------------------------------------+
#property copyright   "IFXTrades Quantitative Systems (Est. 2018)"
#property link        "https://www.ifxtrades.com"
#property version     "1.00"
#property description "Zero-cost MT4 Tradebook Auto-Sync via WebRequest"
#property description "Automatically transmits newly closed MT4 orders to your IFX Tradebook Pro."
#property strict

input string InpApiBaseUrl = "https://www.ifxtrades.com/api/journal"; // IFXTrades API Endpoint
input string InpSyncToken  = "";                                     // Webhook Sync Token (from /journal)
input int    InpPollSec    = 30;                                     // Sync check interval (seconds)

datetime g_LastSyncedClose = 0;

string FormatIsoUtc(datetime brokerTime)
{
   long offsetSec = (long)(TimeCurrent() - TimeGMT());
   datetime utcTime = (datetime)((long)brokerTime - offsetSec);
   return TimeToString(utcTime, TIME_DATE | TIME_SECONDS);
}

string ToIso8601(datetime brokerTime)
{
   string s = FormatIsoUtc(brokerTime);
   StringReplace(s, ".", "-");
   StringReplace(s, " ", "T");
   return s + "Z";
}

bool PushClosedOrder(int ticket, string symbol, string dir, double lots, datetime openT, datetime closeT, double openP, double closeP, double sl, double tp, double comm, double swap, double pnl)
{
   if(StringLen(InpSyncToken) < 8)
   {
      Print("[IFXGateway MT4] Set InpSyncToken from https://www.ifxtrades.com/journal before syncing.");
      return false;
   }

   string url = InpApiBaseUrl + "/ingest-mt5";
   string payload = StringFormat(
      "{\"sync_token\":\"%s\",\"platform\":\"MT4\",\"account_login\":\"%d\",\"broker_server\":\"%s\",\"trades\":[{\"ticket\":\"%d\",\"symbol\":\"%s\",\"direction\":\"%s\",\"lots\":%.2f,\"open_time\":\"%s\",\"close_time\":\"%s\",\"open_price\":%.5f,\"close_price\":%.5f,\"stop_loss\":%.5f,\"take_profit\":%.5f,\"commission\":%.2f,\"swap\":%.2f,\"pnl\":%.2f}]}",
      InpSyncToken,
      AccountNumber(),
      AccountServer(),
      ticket,
      symbol,
      dir,
      lots,
      ToIso8601(openT),
      ToIso8601(closeT),
      openP,
      closeP,
      sl,
      tp,
      comm,
      swap,
      pnl
   );

   char post[];
   char result[];
   string resultHeaders;
   StringToCharArray(payload, post, 0, StringLen(payload));
   string headers = "Content-Type: application/json\r\nx-sync-token: " + InpSyncToken + "\r\n";

   ResetLastError();
   int code = WebRequest("POST", url, headers, 8000, post, result, resultHeaders);
   if(code >= 200 && code < 300)
   {
      Print("[IFXGateway MT4] Synced ticket #", ticket, " (", symbol, ")");
      return true;
   }
   Print("[IFXGateway MT4] Sync error HTTP ", code, " err=", GetLastError(), " — ensure https://www.ifxtrades.com is in Tools -> Options -> Expert Advisors -> Allow WebRequest.");
   return false;
}

int OnInit()
{
   EventSetTimer(MathMax(10, InpPollSec));
   g_LastSyncedClose = TimeCurrent() - 86400 * 90; // Backfill last 90 days on attach
   OnTimer();
   return(INIT_SUCCEEDED);
}

void OnDeinit(const int reason)
{
   EventKillTimer();
}

void OnTimer()
{
   int total = OrdersHistoryTotal();
   datetime maxSeen = g_LastSyncedClose;

   for(int i = 0; i < total; i++)
   {
      if(!OrderSelect(i, SELECT_BY_POS, MODE_HISTORY)) continue;
      int type = OrderType();
      if(type != OP_BUY && type != OP_SELL) continue;
      datetime closeT = OrderCloseTime();
      if(closeT <= g_LastSyncedClose) continue;

      string dir = (type == OP_BUY) ? "BUY" : "SELL";
      bool ok = PushClosedOrder(
         OrderTicket(),
         OrderSymbol(),
         dir,
         OrderLots(),
         OrderOpenTime(),
         closeT,
         OrderOpenPrice(),
         OrderClosePrice(),
         OrderStopLoss(),
         OrderTakeProfit(),
         OrderCommission(),
         OrderSwap(),
         OrderProfit()
      );
      if(ok && closeT > maxSeen) maxSeen = closeT;
   }
   g_LastSyncedClose = maxSeen;
}

void OnTick() {}
//+------------------------------------------------------------------+
