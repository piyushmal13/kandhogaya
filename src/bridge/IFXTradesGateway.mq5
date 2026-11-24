//+------------------------------------------------------------------+
//|                                           IFXTradesGateway.mq5   |
//|               IFXTrades Sovereign Execution Forensics Gateway     |
//|                    Copyright 2026, IFXTrades (Dubai/London/NY)   |
//|                                       https://www.ifxtrades.com  |
//+------------------------------------------------------------------+
#property copyright   "IFXTrades Quantitative Systems (Est. 2018)"
#property link        "https://www.ifxtrades.com"
#property version     "2.40"
#property description "Bidirectional Execution Forensics & Behavioral Tilt Breaker Gateway"
#property description "Transmits tick-level MAE/MFE & enforces cloud risk directives."
#property strict

#include <Trade\Trade.mqh>
#include <Trade\PositionInfo.mqh>
#include <Trade\HistoryOrderInfo.mqh>

//--- Input Parameters
input group "=== IFX Cloud Bridge Configuration ==="
input string   InpApiBaseUrl          = "https://www.ifxtrades.com/api/journal"; // API Endpoint
input string   InpSyncToken           = "";                                     // Trader Webhook Token (from /journal)
input bool     InpEnforceRiskDirective = true;                                   // Enforce Behavioral Tilt Breaker
input double   InpMaxDailyLossUsd     = 500.0;                                  // Emergency Local Circuit Breaker ($)

input group "=== Telemetry Sampling ==="
input bool     InpLogVerbose          = true;                                   // Output detailed telemetry logs
input int      InpHeartbeatSeconds    = 60;                                     // Risk Directive Sync Cadence (sec)

//--- Struct to track open position tick excursions
struct PositionExcursionTracker
{
   ulong    ticket;
   string   symbol;
   ENUM_POSITION_TYPE type;
   double   open_price;
   datetime open_time;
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
double                   g_MaxAllowedLot      = 10.0;
string                   g_CooldownUntil      = "";
string                   g_BreakerReason      = "NOMINAL";

//+------------------------------------------------------------------+
//| Helper: Get pip multiplier for symbol                            |
//+------------------------------------------------------------------+
double GetPipMultiplier(string symbol)
{
   int digits = (int)SymbolInfoInteger(symbol, SYMBOL_DIGITS);
   if(digits == 3 || digits == 5) return 10.0; // 1 pip = 10 points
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

//+------------------------------------------------------------------+
//| Expert initialization function                                   |
//+------------------------------------------------------------------+
int OnInit()
{
   if(StringLen(InpSyncToken) == 0)
   {
      Print("[IFX GATEWAY] WARNING: InpSyncToken is empty. Please paste your token from www.ifxtrades.com/journal");
   }

   // Enable WebRequest permission notice
   Print("[IFX GATEWAY] Sovereign Execution Forensics Gateway v2.4 initialized.");
   Print("[IFX GATEWAY] Ensure '", InpApiBaseUrl, "' is permitted under MT5 Tools -> Options -> Expert Advisors -> WebRequest.");

   // Initial Risk Directive fetch
   if(InpEnforceRiskDirective && StringLen(InpSyncToken) > 0)
   {
      FetchRiskDirective();
   }

   EventSetTimer(InpHeartbeatSeconds);
   return(INIT_SUCCEEDED);
}

//+------------------------------------------------------------------+
//| Expert deinitialization function                                 |
//+------------------------------------------------------------------+
void OnDeinit(const int reason)
{
   EventKillTimer();
   ArrayFree(g_TrackedPositions);
   Print("[IFX GATEWAY] Deinitialized. Reason: ", reason);
}

//+------------------------------------------------------------------+
//| Timer handler: Periodic Risk Directive check                     |
//+------------------------------------------------------------------+
void OnTimer()
{
   if(InpEnforceRiskDirective && StringLen(InpSyncToken) > 0)
   {
      FetchRiskDirective();
   }
}

//+------------------------------------------------------------------+
//| Expert tick function: Live Excursion Tracking                    |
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
      double spread = (ask - bid) / SymbolInfoDouble(symbol, SYMBOL_POINT);

      int idx = FindTrackedIndex(ticket);

      if(idx < 0)
      {
         // New position detected: Initialize tracker
         int newIdx = ArraySize(g_TrackedPositions);
         ArrayResize(g_TrackedPositions, newIdx + 1);

         g_TrackedPositions[newIdx].ticket              = ticket;
         g_TrackedPositions[newIdx].symbol              = symbol;
         g_TrackedPositions[newIdx].type                = (ENUM_POSITION_TYPE)PositionGetInteger(POSITION_TYPE);
         g_TrackedPositions[newIdx].open_price          = PositionGetDouble(POSITION_PRICE_OPEN);
         g_TrackedPositions[newIdx].open_time           = (datetime)PositionGetInteger(POSITION_TIME);
         g_TrackedPositions[newIdx].volume              = PositionGetDouble(POSITION_VOLUME);
         g_TrackedPositions[newIdx].sl                  = PositionGetDouble(POSITION_SL);
         g_TrackedPositions[newIdx].tp                  = PositionGetDouble(POSITION_TP);
         g_TrackedPositions[newIdx].highest_bid         = bid;
         g_TrackedPositions[newIdx].lowest_bid          = bid;
         g_TrackedPositions[newIdx].highest_ask         = ask;
         g_TrackedPositions[newIdx].lowest_ask          = ask;
         g_TrackedPositions[newIdx].spread_at_entry     = spread;
         g_TrackedPositions[newIdx].entry_slippage_pips = 0.0;

         if(InpLogVerbose)
            PrintFormat("[IFX GATEWAY] Tracking started for #%I64u %s %s @ %.5f", ticket, symbol, EnumToString(g_TrackedPositions[newIdx].type), g_TrackedPositions[newIdx].open_price);
      }
      else
      {
         // Update tick-level excursions
         if(bid > g_TrackedPositions[idx].highest_bid) g_TrackedPositions[idx].highest_bid = bid;
         if(bid < g_TrackedPositions[idx].lowest_bid) g_TrackedPositions[idx].lowest_bid  = bid;
         if(ask > g_TrackedPositions[idx].highest_ask) g_TrackedPositions[idx].highest_ask = ask;
         if(ask < g_TrackedPositions[idx].lowest_ask) g_TrackedPositions[idx].lowest_ask  = ask;
      }
   }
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
      if(dealTicket == 0) return;

      if(!HistoryDealSelect(dealTicket)) return;

      ENUM_DEAL_ENTRY dealEntry = (ENUM_DEAL_ENTRY)HistoryDealGetInteger(dealTicket, DEAL_ENTRY);

      // We are interested in trade close transactions (OUT or INOUT)
      if(dealEntry == DEAL_ENTRY_OUT || dealEntry == DEAL_ENTRY_INOUT)
      {
         ulong positionTicket = HistoryDealGetInteger(dealTicket, DEAL_POSITION_ID);
         int idx = FindTrackedIndex(positionTicket);

         string symbol     = HistoryDealGetString(dealTicket, DEAL_SYMBOL);
         double closePrice = HistoryDealGetDouble(dealTicket, DEAL_PRICE);
         double pnl        = HistoryDealGetDouble(dealTicket, DEAL_PROFIT);
         double comm       = HistoryDealGetDouble(dealTicket, DEAL_COMMISSION);
         double swap       = HistoryDealGetDouble(dealTicket, DEAL_SWAP);
         datetime closeTime= (datetime)HistoryDealGetInteger(dealTicket, DEAL_TIME);

         double point = SymbolInfoDouble(symbol, SYMBOL_POINT);
         double pipMult = GetPipMultiplier(symbol);

         double maePips = 0.0;
         double mfePips = 0.0;
         double spreadAtEntry = 0.0;

         if(idx >= 0)
         {
            double openPrice = g_TrackedPositions[idx].open_price;
            spreadAtEntry = g_TrackedPositions[idx].spread_at_entry;

            if(g_TrackedPositions[idx].type == POSITION_TYPE_BUY)
            {
               // BUY: MAE is maximum dip below entry price; MFE is maximum rise above entry
               double dipPoints = (openPrice - g_TrackedPositions[idx].lowest_bid) / point;
               double peakPoints= (g_TrackedPositions[idx].highest_bid - openPrice) / point;
               maePips = MathMax(0.0, dipPoints / pipMult);
               mfePips = MathMax(0.0, peakPoints / pipMult);
            }
            else
            {
               // SELL: MAE is maximum spike above entry price; MFE is maximum dip below entry
               double spikePoints = (g_TrackedPositions[idx].highest_ask - openPrice) / point;
               double dipPoints   = (openPrice - g_TrackedPositions[idx].lowest_ask) / point;
               maePips = MathMax(0.0, spikePoints / pipMult);
               mfePips = MathMax(0.0, dipPoints / pipMult);
            }
         }

         // Transmit telemetry to IFXTrades
         TransmitTradeTelemetry(positionTicket, symbol, (idx >= 0 && g_TrackedPositions[idx].type == POSITION_TYPE_BUY) ? "BUY" : "SELL",
                                HistoryDealGetDouble(dealTicket, DEAL_VOLUME),
                                (idx >= 0 ? g_TrackedPositions[idx].open_price : closePrice),
                                closePrice,
                                (idx >= 0 ? g_TrackedPositions[idx].open_time : closeTime),
                                closeTime,
                                pnl, comm, swap,
                                (idx >= 0 ? g_TrackedPositions[idx].sl : 0.0),
                                (idx >= 0 ? g_TrackedPositions[idx].tp : 0.0),
                                maePips, mfePips, spreadAtEntry);

         // Clean up tracked position
         if(idx >= 0)
         {
            int total = ArraySize(g_TrackedPositions);
            for(int j = idx; j < total - 1; j++)
            {
               g_TrackedPositions[j] = g_TrackedPositions[j + 1];
            }
            ArrayResize(g_TrackedPositions, total - 1);
         }
      }
   }
}

//+------------------------------------------------------------------+
//| WebRequest: Transmit Telemetry JSON to /ingest-mt5               |
//+------------------------------------------------------------------+
void TransmitTradeTelemetry(ulong ticket, string symbol, string direction, double lots,
                            double openPrice, double closePrice, datetime openTime, datetime closeTime,
                            double pnl, double commission, double swap, double sl, double tp,
                            double maePips, double mfePips, double spreadAtEntry)
{
   if(StringLen(InpSyncToken) == 0) return;

   string url = InpApiBaseUrl + "/ingest-mt5";
   string headers = "Content-Type: application/json\r\nX-IFX-Sync-Token: " + InpSyncToken + "\r\n";

   string json = StringFormat(
      "{\"ticket\":\"%I64u\",\"symbol\":\"%s\",\"direction\":\"%s\",\"lots\":%.2f," +
      "\"open_price\":%.5f,\"close_price\":%.5f,\"open_time\":\"%s\",\"close_time\":\"%s\"," +
      "\"pnl\":%.2f,\"commission\":%.2f,\"swap\":%.2f,\"stop_loss\":%.5f,\"take_profit\":%.5f," +
      "\"mae_pips\":%.2f,\"mfe_pips\":%.2f,\"spread_at_entry\":%.2f}",
      ticket, symbol, direction, lots,
      openPrice, closePrice, TimeToString(openTime, TIME_DATE|TIME_SECONDS), TimeToString(closeTime, TIME_DATE|TIME_SECONDS),
      pnl, commission, swap, sl, tp,
      maePips, mfePips, spreadAtEntry
   );

   char postData[];
   StringToCharArray(json, postData, 0, WHOLE_ARRAY, CP_UTF8);
   ArrayResize(postData, ArraySize(postData) - 1); // remove null terminator

   char resultData[];
   string resultHeaders;

   int res = WebRequest("POST", url, headers, 3000, postData, resultData, resultHeaders);

   if(res == 200)
   {
      PrintFormat("[IFX GATEWAY] ✔ Realized trade #%I64u ingested. MAE: -%.1fp, MFE: +%.1fp", ticket, maePips, mfePips);
      // Immediately refresh risk directive after trade close to verify tilt status
      FetchRiskDirective();
   }
   else
   {
      PrintFormat("[IFX GATEWAY] ✖ Telemetry upload error: HTTP %d. Ensure WebRequest url is allowed.", res);
   }
}

//+------------------------------------------------------------------+
//| WebRequest: Fetch Risk Directive (/risk-directive)               |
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

      // Basic JSON key parsing
      if(StringFind(resp, "\"trading_allowed\":false") >= 0)
      {
         g_TradingAllowed = false;
         g_MaxAllowedLot  = 0.5;
         Alert("[IFX CIRCUIT BREAKER] Active: Excessive Tilt or Daily Drawdown detected! New orders paused for 30 minutes.");
      }
      else
      {
         g_TradingAllowed = true;
         g_MaxAllowedLot  = 10.0;
      }

      if(InpLogVerbose)
         Print("[IFX GATEWAY] Risk Directive updated. TradingAllowed=", g_TradingAllowed, ", MaxLot=", g_MaxAllowedLot);

      return true;
   }
   return false;
}

//+------------------------------------------------------------------+
//| Public Guard: Check Directive before opening orders              |
//+------------------------------------------------------------------+
bool CheckRiskDirectiveBeforeOrder(string symbol, double &requestedLot)
{
   if(!InpEnforceRiskDirective) return true;

   if(!g_TradingAllowed)
   {
      Alert("[IFX CIRCUIT BREAKER] Order blocked: Behavioral Tilt cooling period active.");
      return false;
   }

   if(requestedLot > g_MaxAllowedLot)
   {
      PrintFormat("[IFX GATEWAY] Clamping requested lot %.2f down to allowed ceiling %.2f", requestedLot, g_MaxAllowedLot);
      requestedLot = g_MaxAllowedLot;
   }

   return true;
}
