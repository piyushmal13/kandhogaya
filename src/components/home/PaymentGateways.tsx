import React from "react";
import { Wallet, ShieldCheck } from "lucide-react";
import { USDT_NETWORKS } from "@/config/cryptoAddresses";

export const PaymentGateways = () => {
  return (
    <section className="border-y border-white/10 bg-[#06080D] py-8">
      <div className="mx-auto flex max-w-[1440px] flex-col items-center justify-between gap-6 px-5 sm:px-8 lg:flex-row lg:px-10">
        <div className="flex items-center gap-3">
          <Wallet className="h-4 w-4 text-[#D4AF37]" />
          <span className="font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-slate-300">
            Non-Custodial Crypto Settlement Rails
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2.5">
          {USDT_NETWORKS.map((network) => (
            <div
              key={network.id}
              className="flex items-center gap-2 rounded-lg border border-white/10 bg-[#0D121D] px-3.5 py-2"
            >
              <span className={`font-mono text-[10px] font-bold uppercase tracking-wider ${network.color}`}>
                {network.name}
              </span>
              <span className="text-[10px] text-slate-500 font-mono">
                • {network.confirmations} confs
              </span>
            </div>
          ))}
          <div className="flex items-center gap-1.5 rounded-lg border border-emerald-500/20 bg-emerald-500/10 px-3 py-2 text-[10px] font-mono text-emerald-300">
            <ShieldCheck className="h-3.5 w-3.5" /> On-Chain RPC Verification
          </div>
        </div>
      </div>
    </section>
  );
};
