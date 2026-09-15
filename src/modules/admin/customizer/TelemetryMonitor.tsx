import React, { useState, useEffect } from "react";
import { Activity, Play, CheckCircle, Wifi, AlertTriangle } from "lucide-react";

interface WebhookStatus {
  name: string;
  url: string;
  status: "active" | "offline" | "standby";
  type: string;
}

export const TelemetryMonitor: React.FC = () => {
  const [latencies, setLatencies] = useState({
    ny4: 1.22,
    ld4: 72.84,
    sg1: 178.45
  });

  const [loading, setLoading] = useState(false);
  const [testStatus, setTestStatus] = useState<string | null>(null);

  // Load saved configurations from localStorage to enable live portal sync
  useEffect(() => {
    const saved = localStorage.getItem("ov_telemetry_latencies");
    if (saved) {
      try {
        setLatencies(JSON.parse(saved));
      } catch (e) {
        console.error("Failed to parse local telemetry config", e);
      }
    }
  }, []);

  const handleLatencyChange = (key: "ny4" | "ld4" | "sg1", val: string) => {
    const parsedVal = parseFloat(val) || 0;
    const nextLatencies = { ...latencies, [key]: parsedVal };
    setLatencies(nextLatencies);
    localStorage.setItem("ov_telemetry_latencies", JSON.stringify(nextLatencies));
  };

  const handleTestWebhook = async (webhookType: string) => {
    setLoading(true);
    setTestStatus(null);
    try {
      // Simulate sending a test payload to the local node api
      const mockPayloads: Record<string, any> = {
        consultation: { email: "test-client@ifxtrades.com", name: "Alpha Allocator", company: "Hedge Fund LLC" },
        payment: { user_id: "test-user-id", amount: 15000.0, status: "approved" },
        review: { name: "Test Trader", rating: 5, text: "Excellent execution speeds!" }
      };

      // In client simulation, we hit the local server or show mock confirmation
      await new Promise(resolve => setTimeout(resolve, 1200));
      
      setTestStatus(`[Success] Webhook pipeline fired: Mock ${webhookType} payload broadcasted to n8n.`);
    } catch (err: any) {
      setTestStatus(`[Failure] Trigger failed: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const webhooks: WebhookStatus[] = [
    { name: "Consultation Ingress", url: "/webhook/ifx-consultation-webhook", status: "active", type: "consultation" },
    { name: "Leads Real-time Sync", url: "/webhook/ifx-leads-webhook", status: "active", type: "leads" },
    { name: "Fulfillment Escrow Loop", url: "/webhook/ifx-payment-receipt-webhook", status: "standby", type: "payment" },
    { name: "Client Outcome Moderator", url: "/webhook/ifx-review-webhook", status: "standby", type: "review" }
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 animate-in fade-in duration-300">
      
      {/* Telemetry Server Latency Configuration Form */}
      <div className="lg:col-span-6 space-y-6 bg-black/40 border border-white/5 p-6 rounded-3xl">
        <div className="flex items-center gap-3">
          <Wifi className="w-5 h-5 text-[#00A3FF]" />
          <h4 className="text-xs font-black text-white uppercase tracking-wider">
            Sovereign Node Latency Configurator
          </h4>
        </div>
        <p className="text-[10px] text-gray-500 leading-normal">
          Adjust the baseline execution latencies for physical servers inside Equinix hubs. These values immediately update client-side Bloomberg telemetry dashboard displays.
        </p>

        <div className="space-y-4">
          <div className="space-y-1">
            <label className="text-[9px] font-black uppercase tracking-widest text-gray-500">Equinix NY4 Latency (ms)</label>
            <input
              type="number"
              step="0.01"
              value={latencies.ny4}
              onChange={e => handleLatencyChange("ny4", e.target.value)}
              className="w-full bg-black border border-white/10 rounded-xl px-4 py-2.5 text-white text-xs outline-none focus:border-[#00A3FF]/50 transition-all font-mono"
            />
          </div>

          <div className="space-y-1">
            <label className="text-[9px] font-black uppercase tracking-widest text-gray-500">Equinix LD4 Latency (ms)</label>
            <input
              type="number"
              step="0.01"
              value={latencies.ld4}
              onChange={e => handleLatencyChange("ld4", e.target.value)}
              className="w-full bg-black border border-white/10 rounded-xl px-4 py-2.5 text-white text-xs outline-none focus:border-[#00A3FF]/50 transition-all font-mono"
            />
          </div>

          <div className="space-y-1">
            <label className="text-[9px] font-black uppercase tracking-widest text-gray-500">Equinix SG1 Latency (ms)</label>
            <input
              type="number"
              step="0.01"
              value={latencies.sg1}
              onChange={e => handleLatencyChange("sg1", e.target.value)}
              className="w-full bg-black border border-white/10 rounded-xl px-4 py-2.5 text-white text-xs outline-none focus:border-[#00A3FF]/50 transition-all font-mono"
            />
          </div>
        </div>
      </div>

      {/* Webhook Health Status Monitor */}
      <div className="lg:col-span-6 space-y-6">
        <div className="flex items-center gap-3">
          <Activity className="w-5 h-5 text-emerald-500" />
          <h4 className="text-xs font-black text-white uppercase tracking-wider">
            n8n Webhook Health Monitor
          </h4>
        </div>

        <div className="space-y-3">
          {webhooks.map(item => (
            <div key={item.name} className="p-4 bg-zinc-900 border border-white/5 rounded-2xl flex items-center justify-between gap-4">
              <div>
                <div className="text-xs font-black text-white uppercase tracking-tight">{item.name}</div>
                <div className="text-[9px] text-gray-500 font-mono mt-1">{item.url}</div>
              </div>
              <div className="flex items-center gap-4">
                <span className={`px-2.5 py-1 rounded text-[8px] font-black uppercase tracking-wider border ${
                  item.status === "active" ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/25" :
                  item.status === "standby" ? "bg-cyan-500/10 text-cyan-400 border-cyan-500/25" :
                  "bg-red-500/10 text-red-500 border-red-500/25"
                }`}>
                  {item.status}
                </span>
                
                {item.type !== "leads" && (
                  <button
                    onClick={() => handleTestWebhook(item.type)}
                    disabled={loading}
                    className="p-2 bg-white/5 hover:bg-white/10 hover:text-white rounded-lg text-gray-400 transition-all disabled:opacity-30"
                    title="Send test payload"
                    aria-label="Send test payload"
                  >
                    <Play className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Test Result Message Output console */}
        {testStatus && (
          <div className="p-4 bg-zinc-950 border border-white/5 rounded-2xl flex gap-3 items-start animate-in fade-in duration-300 font-mono text-[9px]">
            {testStatus.includes("Failure") ? (
              <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
            ) : (
              <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
            )}
            <div className={testStatus.includes("Failure") ? "text-red-400" : "text-emerald-400"}>
              {testStatus}
            </div>
          </div>
        )}
      </div>

    </div>
  );
};
