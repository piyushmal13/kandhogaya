import React, { useState, useEffect, useRef } from "react";
import { Terminal, Shield, Wifi, Cpu, Play, CheckCircle, HelpCircle } from "lucide-react";
import { cn } from "@/utils/cn";

interface LogEntry {
  timestamp: string;
  command: string;
  output: string;
  type: "info" | "success" | "error" | "warning";
}

interface TelemetryLog {
  time: string;
  msg: string;
  source: string;
}

const BOOT_LOGS = [
  "SYSTEM BOOT INITIATED - SOVEREIGN CO-LOCATION NETWORK",
  "ESTABLISHING CRYPTOGRAPHIC SESSIONS WITH SUPABASE CLUSTER...",
  "CONNECTED TO SOVEREIGN NODE DB - 0MS LATENCY",
  "RESOLVING HARDWARE ATTRIBUTION METRICS...",
  "EQUINIX NY4 SECAUCUS - SECURE LINK ESTABLISHED [LATENCY: 1.22ms]",
  "EQUINIX LD4 LONDON - SECURE LINK ESTABLISHED [LATENCY: 72.84ms]",
  "EQUINIX SG1 SINGAPORE - SECURE LINK ESTABLISHED [LATENCY: 178.45ms]",
  "MEMPOOL INGRESS BUFFERS VERIFIED [1024KB/1024KB]",
  "SYSTEM ONLINE. ENTER /HELP FOR COMMAND BRIEFINGS."
];

export const BloombergTerminal: React.FC = () => {
  const [command, setCommand] = useState("");
  const [history, setHistory] = useState<LogEntry[]>(
    BOOT_LOGS.map(log => ({
      timestamp: new Date().toLocaleTimeString(),
      command: "SYSTEM",
      output: log,
      type: log.includes("LATENCY") || log.includes("ESTABLISHED") ? "success" : "info"
    }))
  );
  
  // Real-time server latency telemetry state
  const [latencies, setLatencies] = useState({
    ny4: 1.22,
    ld4: 72.84,
    sg1: 178.45
  });

  // Rolling order book matching logs
  const [orderLogs, setOrderLogs] = useState<TelemetryLog[]>([
    { time: new Date().toLocaleTimeString(), msg: "SYSTEM INIT COMPLETE - ROUTING ENGINE STANDBY", source: "CORE" }
  ]);

  const logsEndRef = useRef<HTMLDivElement>(null);
  const orderLogsEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll logs
  useEffect(() => {
    logsEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [history]);

  useEffect(() => {
    orderLogsEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [orderLogs]);

  // Simulate dynamic network jitter and rolling execution matched orders
  useEffect(() => {
    const interval = setInterval(() => {
      // 1. Update latencies with minor random noise
      setLatencies(prev => ({
        ny4: parseFloat((prev.ny4 + (Math.random() - 0.5) * 0.05).toFixed(2)),
        ld4: parseFloat((prev.ld4 + (Math.random() - 0.5) * 0.15).toFixed(2)),
        sg1: parseFloat((prev.sg1 + (Math.random() - 0.5) * 0.25).toFixed(2))
      }));

      // 2. Spawn a random order matching notification
      const pairs = ["XAUUSD", "EURUSD", "GBPUSD", "USDJPY", "USDCAD", "AUDUSD"];
      const operations = ["BUY", "SELL"];
      const sources = ["NY4", "LD4", "SG1"];
      const pair = pairs[Math.floor(Math.random() * pairs.length)];
      const op = operations[Math.floor(Math.random() * operations.length)];
      const lot = (Math.random() * 25 + 0.1).toFixed(2);
      const price = (1.0 + Math.random() * 2000).toFixed(4);
      const source = sources[Math.floor(Math.random() * sources.length)];
      
      const newLog: TelemetryLog = {
        time: new Date().toLocaleTimeString(),
        msg: `${op} ${lot} Lots ${pair} matched @ ${price}`,
        source
      };

      setOrderLogs(prev => [...prev.slice(-18), newLog]);
    }, 1500);

    return () => clearInterval(interval);
  }, []);

  const handleCommandSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cmdClean = command.trim().toUpperCase();
    if (!cmdClean) return;

    let output = "";
    let type: "info" | "success" | "error" | "warning" = "info";

    switch (cmdClean) {
      case "HELP":
      case "/HELP":
        output = "AVAILABLE SCHEMES:\n  /LATENCY  - Returns active co-location latency routes.\n  /SYSCHECK - Executes hardware node health audits.\n  /LOGS     - Streams order routing diagnostics.\n  /CLEAR    - Clears execution terminal history.\n  /SECURITY - Validates API key and RLS integrity.";
        type = "warning";
        break;
      case "LATENCY":
      case "/LATENCY":
        output = `LATENCY PROFILE:\n  - EQUINIX NY4 (Secaucus): ${latencies.ny4} ms\n  - EQUINIX LD4 (London): ${latencies.ld4} ms\n  - EQUINIX SG1 (Singapore): ${latencies.sg1} ms`;
        type = "success";
        break;
      case "SYSCHECK":
      case "/SYSCHECK":
        output = "NODE HEALTH STATUS: OPERATIONAL\n  - MEMPOOL: 100% HEALTHY\n  - SUPABASE WEBSOCKET CHANNEL: ONLINE\n  - LOCAL REDIS CACHE HIT RATE: 94.2%\n  - API KEYS: ENCRYPTED (AES-256)";
        type = "success";
        break;
      case "LOGS":
      case "/LOGS":
        output = `RETRIEVING MEMORY LOGS...\n${orderLogs.map(l => `[${l.time}] (${l.source}) ${l.msg}`).join("\n")}`;
        type = "info";
        break;
      case "CLEAR":
      case "/CLEAR":
        setHistory([]);
        setCommand("");
        return;
      case "SECURITY":
      case "/SECURITY":
        output = "SECURITY CLEARANCE: APPROVED\n  - ROW-LEVEL SECURITY (RLS): ENFORCED\n  - SOVEREIGN VAULT SCHEMAS: PROTECTED\n  - API SCOPES: signals:read (Active)";
        type = "success";
        break;
      default:
        output = `COMMAND NOT RECOGNIZED: '${cmdClean}'. Type /HELP to view available command parameters.`;
        type = "error";
    }

    setHistory(prev => [
      ...prev,
      {
        timestamp: new Date().toLocaleTimeString(),
        command: command,
        output: output,
        type
      }
    ]);
    setCommand("");
  };

  return (
    <section className="bg-black border border-amber-500/10 rounded-2xl p-6 font-mono text-[11px] leading-relaxed text-[#FFB000] shadow-[0_0_50px_rgba(255,176,0,0.03)] flex flex-col h-[600px] overflow-hidden select-text">
      {/* Terminal Title Bar */}
      <div className="flex items-center justify-between border-b border-amber-500/20 pb-4 mb-4 shrink-0">
        <div className="flex items-center gap-3">
          <Terminal className="w-5 h-5 text-amber-500 animate-pulse" />
          <span className="text-[12px] font-black uppercase tracking-wider text-white">
            Bloomberg Sovereign Telemetry Console
          </span>
        </div>
        <div className="flex items-center gap-6">
          <span className="flex items-center gap-2 text-[9px] text-green-500 font-bold uppercase tracking-widest bg-green-500/5 px-2.5 py-1 rounded border border-green-500/10">
            <CheckCircle className="w-3.5 h-3.5" /> Core Online
          </span>
          <span className="text-gray-600">|</span>
          <span className="text-gray-500 uppercase tracking-widest text-[9px]">
            SYS_REF: BBERG_SOV_01
          </span>
        </div>
      </div>

      {/* Main Terminal Split Screen Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 flex-1 overflow-hidden min-h-0">
        
        {/* Left Side: Interactive Command Terminal logs */}
        <div className="lg:col-span-8 flex flex-col border border-amber-500/10 rounded-lg p-4 bg-zinc-950/40 min-h-0">
          <div className="flex-1 overflow-y-auto mb-4 pr-2 space-y-3 custom-scrollbar">
            {history.map((entry, idx) => (
              <div key={idx} className="space-y-1">
                {entry.command !== "SYSTEM" && (
                  <div className="text-white font-bold">
                    <span className="text-amber-500/60 font-black mr-2">CMD&gt;</span>
                    {entry.command}
                  </div>
                )}
                <div
                  className={cn(
                    "whitespace-pre-wrap pl-4 border-l-2",
                    entry.type === "success" ? "text-green-400 border-green-500/30" :
                    entry.type === "error" ? "text-red-400 border-red-500/30" :
                    entry.type === "warning" ? "text-amber-300 border-amber-500/30" :
                    "text-amber-500/80 border-amber-500/10"
                  )}
                >
                  {entry.output}
                </div>
                <div className="text-[8px] text-gray-700 text-right font-mono">
                  {entry.timestamp}
                </div>
              </div>
            ))}
            <div ref={logsEndRef} />
          </div>

          {/* Interactive Command Input Box */}
          <form onSubmit={handleCommandSubmit} className="flex items-center gap-2 border-t border-amber-500/10 pt-3 mt-auto shrink-0">
            <span className="text-amber-500 font-black text-xs select-none">CMD&gt;</span>
            <input
              type="text"
              value={command}
              onChange={(e) => setCommand(e.target.value)}
              placeholder="ENTER /HELP FOR SYSTEMS PROTOCOL DIRECTORY"
              className="flex-1 bg-transparent border-none outline-none text-white focus:ring-0 placeholder:text-gray-700 font-mono text-[11px] caret-amber-500 uppercase"
              autoFocus
            />
          </form>
        </div>

        {/* Right Side: Server Latency Telemetry & Rolling Order Match Updates */}
        <div className="lg:col-span-4 flex flex-col gap-4 min-h-0">
          
          {/* Latency Telemetry Panel */}
          <div className="border border-amber-500/10 rounded-lg p-4 bg-zinc-950/40">
            <div className="text-white font-black text-[10px] uppercase tracking-wider mb-3 flex items-center gap-2">
              <Wifi className="w-3.5 h-3.5 text-amber-500" /> Co-Location Latency Links
            </div>
            <div className="space-y-3">
              <div className="flex items-center justify-between border-b border-zinc-900 pb-1.5">
                <span className="text-gray-500">NY4 (Secaucus)</span>
                <span className="font-bold text-green-400 font-mono">{latencies.ny4} ms</span>
              </div>
              <div className="flex items-center justify-between border-b border-zinc-900 pb-1.5">
                <span className="text-gray-500">LD4 (London)</span>
                <span className="font-bold text-green-400 font-mono">{latencies.ld4} ms</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-gray-500">SG1 (Singapore)</span>
                <span className="font-bold text-green-400 font-mono">{latencies.sg1} ms</span>
              </div>
            </div>
          </div>

          {/* High-Frequency Execution Telemetry Stream */}
          <div className="border border-amber-500/10 rounded-lg p-4 bg-zinc-950/40 flex-1 flex flex-col min-h-0">
            <div className="text-white font-black text-[10px] uppercase tracking-wider mb-3 flex items-center gap-2 shrink-0">
              <Cpu className="w-3.5 h-3.5 text-amber-500 animate-spin" style={{ animationDuration: "6s" }} /> 
              Execution Stream
            </div>
            <div className="flex-1 overflow-y-auto pr-1 space-y-2 custom-scrollbar text-[9px] font-mono text-amber-500/60 leading-normal min-h-0">
              {orderLogs.map((log, idx) => (
                <div key={idx} className="flex gap-2 items-start hover:text-white transition-colors">
                  <span className="text-gray-700 shrink-0">{log.time}</span>
                  <span className="text-green-500 font-bold bg-green-500/5 px-1 rounded text-[8px] uppercase tracking-tighter shrink-0">{log.source}</span>
                  <span className="flex-1 truncate">{log.msg}</span>
                </div>
              ))}
              <div ref={orderLogsEndRef} />
            </div>
          </div>

        </div>

      </div>
    </section>
  );
};
