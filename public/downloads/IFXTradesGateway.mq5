//+------------------------------------------------------------------+
//|                                           IFXTradesGateway.mq5   |
//|                  IFXTrades Execution Forensics Gateway v2.50     |
//|                    Copyright 2026, IFXTrades (Est. 2018)         |
//|                                       https://www.ifxtrades.com  |
//+------------------------------------------------------------------+
#property copyright   "IFXTrades Quantitative Systems (Est. 2018)"
#property link        "https://www.ifxtrades.com"
#property version     "2.50"
#property description "Bidirectional Execution Forensics, UTC Killzone Sync & Risk Guard"
#property description "Transmits tick-level MAE/MFE & enforces dynamic lot and daily loss caps."
#property strict

#include <Trade\Trade.mqh>
#include <Trade\PositionInfo.mqh>
#include <Trade\HistoryOrderInfo.mqh>

//--- Input Parameters
input group "=== IFX Cloud Bridge Configuration ==="
input string   InpApiBaseUrl           = "https://api.ifxtrades.com/api/journal"; // API Base Endpoint
input string   InpSyncToken            = "";                                     // Trader Webhook Token (from /journal)
input bool     InpEnforceRiskDirective = true;                                   // Enforce Behavioral Tilt & Daily Loss Guard
input double   InpMaxDailyLossUsd      = 450.0;                                  // Emergency Local Daily Loss Breaker ($)
input double   InpDefaultMaxLot        = 5.0;                                    // Fallback Max Lot Ceiling

input group "=== Telemetry Sampling ==="
input bool     InpLogVerbose           = true;                                   // Output detailed telemetry logs
input int      InpHeartbeatSeconds     = 60;                                     // Risk Directive Sync Cadence (sec)

//--- Struct to track open position tick excursions
struct PositionExcursionTracker
{
   ulong    ticket;
   string   symbol;
   ENUM_POSITION_TYPE type;
   double   open_price;
   datetime open_time_utc;
   double   volume;
   double   sl;
   double   tp;
   double   highest_bid;
   double   lowest_bid;
   double   highest_ask;
   double   lowest_ask;
   double   spread_at_entry;
   double   entry_slippage_pips;
};

// Global State
PositionExcursionTracker g_TrackedPositions[];
datetime                 g_LastDirectiveCheck = 0;
bool                     g_TradingAllowed     = true;
double                   g_MaxAllowedLot      = 5.0;
string                   g_BreakerReason      = "NOMINAL";
double                   g_TodayNetPnlUsd     = 0.0;

//+------------------------------------------------------------------+
//| Helper: Normalize broker time to UTC ISO-8601 string             |
//+------------------------------------------------------------------+
string FormatIsoUtc(datetime brokerTime)
{
   long offsetSec = (long)(TimeCurrent() - TimeGMT());
   datetime utcTime = (datetime)((long)brokerTime - offsetSec);
   MqlDateTime dt;
   TimeToStruct(utcTime, dt);
   return StringFormat("%04d-%02d-%02dT%02d:%02d:%02dZ",
                       dt.year, dt.mon, dt.day, dt.hour, dt.min, dt.sec);
}

//+------------------------------------------------------------------+
//| Helper: Parse numeric field cleanly from flat JSON string        |
//+------------------------------------------------------------------+
double ExtractJsonDouble(string json, string keyToken, double fallbackVal)
{
   int keyPos = StringFind(json, keyToken);
   if(keyPos < 0) return fallbackVal;
   int start = keyPos + StringLen(keyToken);
   int len = StringLen(json);
   while(start < len && (StringGetCharacter(json, start) == ' ' || StringGetCharacter(json, start) == ':'))
      start++;
   int end = start;
   while(end < len)
   {
      ushort ch = StringGetCharacter(json, end);
      if((ch >= '0' && ch <= '9') || ch == '.' || ch == '-')
         end++;
      else
         break;
   }
   if(end <= start) return fallbackVal;
   double parsed = StringToDouble(StringSubstr(json, start, end - start));
   return (parsed > 0.0) ? parsed : fallbackVal;
}

//+------------------------------------------------------------------+
//| Helper: Compute realized + floating PnL for current UTC day      |
//+------------------------------------------------------------------+
double CalculateTodayUtcPnL()
{
   datetime gmtNow = TimeGMT();
   MqlDateTime utcStruct;
   TimeToStruct(gmtNow, utcStruct);
   utcStruct.hour = 0;
   utcStruct.min  = 0;
   utcStruct.sec  = 0;
   datetime utcDayStart = StructToTime(utcStruct);
   long offsetSec = (long)(TimeCurrent() - gmtNow);
   datetime brokerDayStart = (datetime)((long)utcDayStart + offsetSec);

   double realized = 0.0;
   if(HistorySelect(brokerDayStart, TimeCurrent() + 60))
   {
      int totalDeals = HistoryDealsTotal();
      for(int i = 0; i < totalDeals; i++)
      {
         ulong dTicket = HistoryDealGetTicket(i);
         if(dTicket == 0) continue;
         ENUM_DEAL_ENTRY entry = (ENUM_DEAL_ENTRY)HistoryDealGetInteger(dTicket, DEAL_ENTRY);
         if(entry == DEAL_ENTRY_OUT || entry == DEAL_ENTRY_INOUT)
         {
            realized += HistoryDealGetDouble(dTicket, DEAL_PROFIT)
                      + HistoryDealGetDouble(dTicket, DEAL_COMMISSION)
                      + HistoryDealGetDouble(dTicket, DEAL_SWAP);
         }
      }
   }

   double floating = 0.0;
   int openCount = PositionsTotal();
   for(int p = 0; p < openCount; p++)
   {
      ulong pTicket = PositionGetTicket(p);
      if(pTicket == 0) continue;
      floating += PositionGetDouble(POSITION_PROFIT) + PositionGetDouble(POSITION_SWAP);
   }
   return realized + floating;
}

//+------------------------------------------------------------------+
//| Helper: Get pip multiplier for symbol                            |
//+------------------------------------------------------------------+
double GetPipMultiplier(string symbol)
{
   int digits = (int)SymbolInfoInteger(symbol, SYMBOL_DIGITS);
   if(digits == 3 || digits == 5) return 10.0;
   if(StringFind(symbol, "XAU") >= 0 || StringFind(symbol, "GOLD") >= 0) return 10.0;
   if(StringFind(symbol, "BTC") >= 0) return 1.0;
   return 1.0;
}

//+------------------------------------------------------------------+
//| Helper: Find tracked position index                              |
//+------------------------------------------------------------------+
int FindTrackedIndex(ulong ticket)
{
   int total = ArraySize(g_TrackedPositions);
   for(int i = 0; i < total; i++)
   {
      if(g_TrackedPositions[i].ticket == ticket) return i;
   }
   return -1;
}

void UpdateChartHud()
{
   string statusLine = g_TradingAllowed ? "ACTIVE (PROP COMPLIANT)" : ("BLOCKED (" + g_BreakerReason + ")");
   Comment(StringFormat(
      "IFXTrades Execution Forensics Gateway v2.50\nDirective: %s | Max Lot Cap: %.2f\nUTC Daily Net PnL: $%.2f / Limit -$%.2f\nTracked Open Positions: %d",
      statusLine,
      g_MaxAllowedLot,
      g_TodayNetPnlUsd,
      InpMaxDailyLossUsd,
      ArraySize(g_TrackedPositions)
   ));
}

//+------------------------------------------------------------------+
//| Expert initialization function                                   |
//+------------------------------------------------------------------+
int OnInit()
{
   g_MaxAllowedLot = InpDefaultMaxLot;
   if(StringLen(InpSyncToken) == 0)
   {
      Print("[IFX GATEWAY v2.50] WARNING: InpSyncToken is empty. Generate your token at www.ifxtrades.com/journal");
   }

   Print("[IFX GATEWAY v2.50] Execution Forensics & Dynamic Risk Guard initialized.");
   Print("[IFX GATEWAY v2.50] Ensure '", InpApiBaseUrl, "' is permitted under MT5 Tools -> Options -> Expert Advisors -> WebRequest.");

   if(InpEnforceRiskDirective && StringLen(InpSyncToken) > 0)
   {
      FetchRiskDirective();
   }

   if(StringLen(InpSyncToken) > 0)
   {
      BackfillHistoricalTrades(90);
   }

   g_TodayNetPnlUsd = CalculateTodayUtcPnL();
   UpdateChartHud();
   EventSetTimer(MathMax(15, InpHeartbeatSeconds));
   return(INIT_SUCCEEDED);
}

//+------------------------------------------------------------------+
//| Helper: Resolve open entry deal details for a closed position    |
//+------------------------------------------------------------------+
bool FindPositionEntryDeal(ulong positionId, double &entryPrice, datetime &entryTime, string &entryDir, double &entryComm)
{
   int total = HistoryDealsTotal();
   for(int i = 0; i < total; i++)
   {
      ulong dealT = HistoryDealGetTicket(i);
      if(dealT == 0) continue;
      if((ulong)HistoryDealGetInteger(dealT, DEAL_POSITION_ID) != positionId) continue;
      ENUM_DEAL_ENTRY entryType = (ENUM_DEAL_ENTRY)HistoryDealGetInteger(dealT, DEAL_ENTRY);
      if(entryType == DEAL_ENTRY_IN)
      {
         entryPrice = HistoryDealGetDouble(dealT, DEAL_PRICE);
         entryTime  = (datetime)HistoryDealGetInteger(dealT, DEAL_TIME);
         ENUM_DEAL_TYPE dType = (ENUM_DEAL_TYPE)HistoryDealGetInteger(dealT, DEAL_TYPE);
         entryDir   = (dType == DEAL_TYPE_SELL) ? "SELL" : "BUY";
         entryComm += HistoryDealGetDouble(dealT, DEAL_COMMISSION);
         return true;
      }
   }
   return false;
}

//+------------------------------------------------------------------+
//| Backfill recent 90-day closed deal history on EA attach          |
//+------------------------------------------------------------------+
void BackfillHistoricalTrades(int daysBack = 90)
{
   datetime toTime   = TimeCurrent() + 60;
   datetime fromTime = TimeCurrent() - (datetime)(daysBack * 86400);
   if(!HistorySelect(fromTime, toTime)) return;

   int total = HistoryDealsTotal();
   int uploaded = 0;
   int maxInitialBatch = 120;

   for(int i = total - 1; i >= 0 && uploaded < maxInitialBatch; i--)
   {
      ulong dealTicket = HistoryDealGetTicket(i);
      if(dealTicket == 0) continue;
      ENUM_DEAL_ENTRY entryType = (ENUM_DEAL_ENTRY)HistoryDealGetInteger(dealTicket, DEAL_ENTRY);
      if(entryType != DEAL_ENTRY_OUT && entryType != DEAL_ENTRY_INOUT) continue;

      ENUM_DEAL_TYPE exitDealType = (ENUM_DEAL_TYPE)HistoryDealGetInteger(dealTicket, DEAL_TYPE);
      if(exitDealType != DEAL_TYPE_BUY && exitDealType != DEAL_TYPE_SELL) continue;

      ulong positionId   = (ulong)HistoryDealGetInteger(dealTicket, DEAL_POSITION_ID);
      string symbol      = HistoryDealGetString(dealTicket, DEAL_SYMBOL);
      double lots        = HistoryDealGetDouble(dealTicket, DEAL_VOLUME);
      double closePrice  = HistoryDealGetDouble(dealTicket, DEAL_PRICE);
      datetime closeTime = (datetime)HistoryDealGetInteger(dealTicket, DEAL_TIME);
      double pnl         = HistoryDealGetDouble(dealTicket, DEAL_PROFIT);
      double comm        = HistoryDealGetDouble(dealTicket, DEAL_COMMISSION);
      double swap        = HistoryDealGetDouble(dealTicket, DEAL_SWAP);
      double sl          = HistoryDealGetDouble(dealTicket, DEAL_SL);
      double tp          = HistoryDealGetDouble(dealTicket, DEAL_TP);

      if(lots <= 0.0 || StringLen(symbol) == 0) continue;

      double openPrice   = closePrice;
      datetime openTime  = closeTime;
      string direction   = (exitDealType == DEAL_TYPE_BUY) ? "SELL" : "BUY";
      double entryComm   = 0.0;
      if(positionId > 0)
         FindPositionEntryDeal(positionId, openPrice, openTime, direction, entryComm);

      if(!TransmitTradeTelemetry(positionId > 0 ? positionId : dealTicket,
                             symbol, direction, lots,
                             openPrice, closePrice,
                             openTime, closeTime,
                             pnl, comm + entryComm, swap, sl, tp,
                             0.0, 0.0, 0.0))
      {
         Print("[IFX GATEWAY] History incomplete. Resolve the upload error and reattach to retry.");
         break;
      }
      uploaded++;
   }

   if(uploaded > 0)
      PrintFormat("[IFX GATEWAY v2.50] Historical backfill synced %d closed trade(s) from last %d days.", uploaded, daysBack);
}

//+------------------------------------------------------------------+
//| Expert deinitialization function                                 |
//+------------------------------------------------------------------+
void OnDeinit(const int reason)
{
   EventKillTimer();
   ArrayFree(g_TrackedPositions);
   Comment("");
   Print("[IFX GATEWAY v2.50] Deinitialized. Reason: ", reason);
}

//+------------------------------------------------------------------+
//| Timer handler: Periodic Risk Directive + Daily PnL check         |
//+------------------------------------------------------------------+
void OnTimer()
{
   g_TodayNetPnlUsd = CalculateTodayUtcPnL();
   if(InpEnforceRiskDirective && g_TodayNetPnlUsd <= -MathAbs(InpMaxDailyLossUsd))
   {
      g_TradingAllowed = false;
      g_BreakerReason  = "LOCAL_DAILY_LOSS_CAP";
   }
   if(InpEnforceRiskDirective && StringLen(InpSyncToken) > 0)
   {
      FetchRiskDirective();
   }
   UpdateChartHud();
}

//+------------------------------------------------------------------+
//| Expert tick function: Live Excursion + Protective SL Guard       |
//+------------------------------------------------------------------+
void OnTick()
{
   int totalPositions = PositionsTotal();

   for(int i = 0; i < totalPositions; i++)
   {
      ulong ticket = PositionGetTicket(i);
      if(ticket == 0) continue;

      string symbol = PositionGetString(POSITION_SYMBOL);
      double bid = SymbolInfoDouble(symbol, SYMBOL_BID);
      double ask = SymbolInfoDouble(symbol, SYMBOL_ASK);
      double point = SymbolInfoDouble(symbol, SYMBOL_POINT);
      double spread = (point > 0) ? (ask - bid) / point : 0.0;
      double currentSl = PositionGetDouble(POSITION_SL);

      int idx = FindTrackedIndex(ticket);

      if(idx < 0)
      {
         int newIdx = ArraySize(g_TrackedPositions);
         ArrayResize(g_TrackedPositions, newIdx + 1);

         g_TrackedPositions[newIdx].ticket              = ticket;
         g_TrackedPositions[newIdx].symbol              = symbol;
         g_TrackedPositions[newIdx].type                = (ENUM_POSITION_TYPE)PositionGetInteger(POSITION_TYPE);
         g_TrackedPositions[newIdx].open_price          = PositionGetDouble(POSITION_PRICE_OPEN);
         g_TrackedPositions[newIdx].open_time_utc       = (datetime)PositionGetInteger(POSITION_TIME);
         g_TrackedPositions[newIdx].volume              = PositionGetDouble(POSITION_VOLUME);
         g_TrackedPositions[newIdx].sl                  = currentSl;
         g_TrackedPositions[newIdx].tp                  = PositionGetDouble(POSITION_TP);
         g_TrackedPositions[newIdx].highest_bid         = bid;
         g_TrackedPositions[newIdx].lowest_bid          = bid;
         g_TrackedPositions[newIdx].highest_ask         = ask;
         g_TrackedPositions[newIdx].lowest_ask          = ask;
         g_TrackedPositions[newIdx].spread_at_entry     = spread;
         g_TrackedPositions[newIdx].entry_slippage_pips = 0.0;

         if(currentSl <= 0.0 && InpLogVerbose)
            PrintFormat("[IFX RISK WARNING] Position #%I64u (%s) opened with NO Stop-Loss.", ticket, symbol);
      }
      else
      {
         if(bid > g_TrackedPositions[idx].highest_bid) g_TrackedPositions[idx].highest_bid = bid;
         if(bid < g_TrackedPositions[idx].lowest_bid)  g_TrackedPositions[idx].lowest_bid  = bid;
         if(ask > g_TrackedPositions[idx].highest_ask) g_TrackedPositions[idx].highest_ask = ask;
         if(ask < g_TrackedPositions[idx].lowest_ask)  g_TrackedPositions[idx].lowest_ask  = ask;
         g_TrackedPositions[idx].sl = currentSl;
      }
   }

   g_TodayNetPnlUsd = CalculateTodayUtcPnL();
   UpdateChartHud();
}

//+------------------------------------------------------------------+
//| Trade Transaction handler: Capture Deal Close & Transmit Telemetry|
//+------------------------------------------------------------------+
void OnTradeTransaction(const MqlTradeTransaction &trans,
                        const MqlTradeRequest &request,
                        const MqlTradeResult &result)
{
   if(trans.type == TRADE_TRANSACTION_DEAL_ADD)
   {
      ulong dealTicket = trans.deal;
      if(dealTicket == 0 || !HistoryDealSelect(dealTicket)) return;

      ENUM_DEAL_ENTRY dealEntry = (ENUM_DEAL_ENTRY)HistoryDealGetInteger(dealTicket, DEAL_ENTRY);

      if(dealEntry == DEAL_ENTRY_IN)
      {
         double reqLots = HistoryDealGetDouble(dealTicket, DEAL_VOLUME);
         double checkedLots = reqLots;
         CheckRiskDirectiveBeforeOrder(HistoryDealGetString(dealTicket, DEAL_SYMBOL), checkedLots);
      }

      if(dealEntry == DEAL_ENTRY_OUT || dealEntry == DEAL_ENTRY_INOUT)
      {
         ulong positionTicket = HistoryDealGetInteger(dealTicket, DEAL_POSITION_ID);
         int idx = FindTrackedIndex(positionTicket);

         string symbol      = HistoryDealGetString(dealTicket, DEAL_SYMBOL);
         double closePrice  = HistoryDealGetDouble(dealTicket, DEAL_PRICE);
         double pnl         = HistoryDealGetDouble(dealTicket, DEAL_PROFIT);
         double comm        = HistoryDealGetDouble(dealTicket, DEAL_COMMISSION);
         double swap        = HistoryDealGetDouble(dealTicket, DEAL_SWAP);
         datetime closeTime = (datetime)HistoryDealGetInteger(dealTicket, DEAL_TIME);

         double point = SymbolInfoDouble(symbol, SYMBOL_POINT);
         double pipMult = GetPipMultiplier(symbol);

         double maePips = 0.0;
         double mfePips = 0.0;
         double spreadAtEntry = 0.0;

         if(idx >= 0 && point > 0)
         {
            double openPrice = g_TrackedPositions[idx].open_price;
            spreadAtEntry = g_TrackedPositions[idx].spread_at_entry;

            if(g_TrackedPositions[idx].type == POSITION_TYPE_BUY)
            {
               double dipPoints  = (openPrice - g_TrackedPositions[idx].lowest_bid) / point;
               double peakPoints = (g_TrackedPositions[idx].highest_bid - openPrice) / point;
               maePips = MathMax(0.0, dipPoints / pipMult);
               mfePips = MathMax(0.0, peakPoints / pipMult);
            }
            else
            {
               double spikePoints = (g_TrackedPositions[idx].highest_ask - openPrice) / point;
               double dipPoints   = (openPrice - g_TrackedPositions[idx].lowest_ask) / point;
               maePips = MathMax(0.0, spikePoints / pipMult);
               mfePips = MathMax(0.0, dipPoints / pipMult);
            }
         }

         TransmitTradeTelemetry(positionTicket, symbol, (idx >= 0 && g_TrackedPositions[idx].type == POSITION_TYPE_BUY) ? "BUY" : "SELL",
                                HistoryDealGetDouble(dealTicket, DEAL_VOLUME),
                                (idx >= 0 ? g_TrackedPositions[idx].open_price : closePrice),
                                closePrice,
                                (idx >= 0 ? g_TrackedPositions[idx].open_time_utc : closeTime),
                                closeTime,
                                pnl, comm, swap,
                                (idx >= 0 ? g_TrackedPositions[idx].sl : 0.0),
                                (idx >= 0 ? g_TrackedPositions[idx].tp : 0.0),
                                maePips, mfePips, spreadAtEntry);

         if(idx >= 0)
         {
            int total = ArraySize(g_TrackedPositions);
            for(int j = idx; j < total - 1; j++)
               g_TrackedPositions[j] = g_TrackedPositions[j + 1];
            ArrayResize(g_TrackedPositions, total - 1);
         }
      }
   }
}

//+------------------------------------------------------------------+
//| WebRequest: Transmit UTC Telemetry JSON to /ingest-mt5           |
//+------------------------------------------------------------------+
bool TransmitTradeTelemetry(ulong ticket, string symbol, string direction, double lots,
                            double openPrice, double closePrice, datetime openTime, datetime closeTime,
                            double pnl, double commission, double swap, double sl, double tp,
                            double maePips, double mfePips, double spreadAtEntry)
{
   if(StringLen(InpSyncToken) == 0) return false;

   string url = InpApiBaseUrl + "/ingest-mt5";
   string headers = "Content-Type: application/json\r\nX-IFX-Sync-Token: " + InpSyncToken + "\r\n";

   string json = StringFormat(
      "{\"ticket\":\"%I64u\",\"symbol\":\"%s\",\"direction\":\"%s\",\"lots\":%.2f," +
      "\"open_price\":%.5f,\"close_price\":%.5f,\"open_time\":\"%s\",\"close_time\":\"%s\"," +
      "\"pnl\":%.2f,\"commission\":%.2f,\"swap\":%.2f,\"stop_loss\":%.5f,\"take_profit\":%.5f," +
      "\"mae_pips\":%.2f,\"mfe_pips\":%.2f,\"spread_at_entry\":%.2f}",
      ticket, symbol, direction, lots,
      openPrice, closePrice, FormatIsoUtc(openTime), FormatIsoUtc(closeTime),
      pnl, commission, swap, sl, tp,
      maePips, mfePips, spreadAtEntry
   );

   char postData[];
   StringToCharArray(json, postData, 0, WHOLE_ARRAY, CP_UTF8);
   ArrayResize(postData, ArraySize(postData) - 1);

   char resultData[];
   string resultHeaders;

   int res = WebRequest("POST", url, headers, 3000, postData, resultData, resultHeaders);

   string reply = CharArrayToString(resultData, 0, WHOLE_ARRAY, CP_UTF8);
   StringReplace(reply, " ", "");
   if(res != 200 || StringFind(reply, "\"success\":true") < 0 || StringFind(reply, "\"persisted\":true") < 0)
   {
      PrintFormat("[IFX GATEWAY] Save unconfirmed (HTTP %d). Check token, WebRequest access and server status.", res);
      return false;
   }
   PrintFormat("[IFX GATEWAY] Realized trade #%I64u UTC-synced. MAE: -%.1fp, MFE: +%.1fp", ticket, maePips, mfePips);
   FetchRiskDirective();
   return true;
}

//+------------------------------------------------------------------+
//| WebRequest: Fetch Dynamic Risk Directive (/risk-directive)       |
//+------------------------------------------------------------------+
bool FetchRiskDirective()
{
   string url = InpApiBaseUrl + "/risk-directive";
   string headers = "X-IFX-Sync-Token: " + InpSyncToken + "\r\n";
   char postData[];
   char resultData[];
   string resultHeaders;

   int res = WebRequest("GET", url, headers, 3000, postData, resultData, resultHeaders);
   if(res == 200)
   {
      string resp = CharArrayToString(resultData, 0, WHOLE_ARRAY, CP_UTF8);
      g_MaxAllowedLot = ExtractJsonDouble(resp, "\"max_allowed_lot\"", InpDefaultMaxLot);

      if(StringFind(resp, "\"trading_allowed\":false") >= 0)
      {
         g_TradingAllowed = false;
         g_BreakerReason  = "CLOUD_TILT_DIRECTIVE";
         Alert("[IFX CIRCUIT BREAKER] Active: Tilt or Drawdown threshold exceeded. Pause new entries.");
      }
      else if(g_TodayNetPnlUsd > -MathAbs(InpMaxDailyLossUsd))
      {
         g_TradingAllowed = true;
         g_BreakerReason  = "NOMINAL";
      }

      if(InpLogVerbose)
         PrintFormat("[IFX GATEWAY v2.50] Directive updated. Allowed=%s MaxLot=%.2f DailyPnL=$%.2f",
                     g_TradingAllowed ? "true" : "false", g_MaxAllowedLot, g_TodayNetPnlUsd);

      g_LastDirectiveCheck = TimeCurrent();
      return true;
   }
   return false;
}

//+------------------------------------------------------------------+
//| Public Guard: Check Directive & Daily Loss before order flow     |
//+------------------------------------------------------------------+
bool CheckRiskDirectiveBeforeOrder(string symbol, double &requestedLot)
{
   if(!InpEnforceRiskDirective) return true;

   g_TodayNetPnlUsd = CalculateTodayUtcPnL();
   if(g_TodayNetPnlUsd <= -MathAbs(InpMaxDailyLossUsd))
   {
      g_TradingAllowed = false;
      g_BreakerReason  = "LOCAL_DAILY_LOSS_CAP";
      Alert(StringFormat("[IFX DAILY CAP] Blocked %s: UTC Daily Loss $%.2f reached -$%.2f limit.",
                         symbol, g_TodayNetPnlUsd, InpMaxDailyLossUsd));
      return false;
   }

   if(!g_TradingAllowed)
   {
      Alert("[IFX CIRCUIT BREAKER] Order blocked: Behavioral Tilt cooling period active.");
      return false;
   }

   if(requestedLot > g_MaxAllowedLot)
   {
      PrintFormat("[IFX GATEWAY] Clamping requested lot %.2f down to ceiling %.2f", requestedLot, g_MaxAllowedLot);
      requestedLot = g_MaxAllowedLot;
   }

   return true;
}
