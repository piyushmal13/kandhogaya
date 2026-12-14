import React from "react";
import { Wallet, ShieldCheck } from "lucide-react";
import { USDT_NETWORKS } from "@/config/cryptoAddresses";

export const PaymentGateways = () => {
  return (
    <section className="border-y border-white/10 bg-[#06080D] py-8 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50">
      <div className="mx-auto flex max-w-[1440px] flex-col items-center justify-between gap-6 px-5 sm:px-8 lg:flex-row lg:px-10">
        <div className="flex items-center gap-3">
          <Wallet className="h-4 w-4 text-[#D4AF37] [[data-theme=pearl]_&]:text-[#9A6F0C]" />
          <span className="font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-slate-300 [[data-theme=pearl]_&]:text-slate-700">
            Dodo Card/UPI &amp; Non-Custodial Crypto Rails
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2.5">
          <div className="flex items-center gap-2 rounded-lg border border-[#38BDF8]/30 bg-[#0D121D] px-3.5 py-2 [[data-theme=pearl]_&]:border-sky-300 [[data-theme=pearl]_&]:bg-sky-50">
            <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#38BDF8] [[data-theme=pearl]_&]:text-sky-700">
              Dodo Payments
            </span>
            <span className="text-[10px] text-slate-400 font-mono [[data-theme=pearl]_&]:text-slate-600">
              | Card / UPI
            </span>
          </div>
          {USDT_NETWORKS.map((network) => (
            <div
              key={network.id}
              className="flex items-center gap-2 rounded-lg border border-white/10 bg-[#0D121D] px-3.5 py-2 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white"
            >
              <span className={`font-mono text-[10px] font-bold uppercase tracking-wider ${network.color}`}>
                {network.name}
              </span>
              <span className="text-[10px] text-slate-500 font-mono"> | {network.confirmations} confs
              </span>
            </div>
          ))}
          <div className="flex items-center gap-1.5 rounded-lg border border-emerald-500/20 bg-emerald-500/10 px-3 py-2 text-[10px] font-mono text-emerald-300 [[data-theme=pearl]_&]:border-emerald-300 [[data-theme=pearl]_&]:bg-emerald-50 [[data-theme=pearl]_&]:text-emerald-700">
            <ShieldCheck className="h-3.5 w-3.5" /> On-Chain RPC Verification
          </div>
        </div>
      </div>
    </section>
  );
};
