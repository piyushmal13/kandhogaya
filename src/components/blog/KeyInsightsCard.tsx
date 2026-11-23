import React from "react";
import { motion } from "motion/react";
import { BookOpen } from "lucide-react";

interface KeyInsightsProps {
  insights: string[];
}

export const KeyInsightsCard: React.FC<KeyInsightsProps> = ({ insights }) => {
  if (!insights.length) return null;

  return (
    <motion.aside
      initial={{ opacity: 0, x: 20 }}
      whileInView={{ opacity: 1, x: 0 }}
      viewport={{ once: true }}
      className="bg-zinc-900/50 backdrop-blur-xl p-7 rounded-3xl border border-white/5 relative overflow-hidden shadow-2xl h-full"
      aria-label="Article takeaways"
    >
      <div className="flex items-center gap-3 mb-7">
        <div className="w-10 h-10 rounded-xl bg-white/5 flex items-center justify-center text-white/70"><BookOpen className="w-5 h-5" /></div>
        <div>
          <h3 className="text-base font-semibold text-white">Article takeaways</h3>
          <p className="text-[10px] text-gray-500 uppercase tracking-wider mt-1">Supplied with this article</p>
        </div>
      </div>
      <ul className="space-y-3">
        {insights.map((insight, index) => (
          <li key={`takeaway-${index}-${insight.slice(0, 24)}`} className="flex items-start gap-3 p-4 rounded-xl bg-white/[0.04] border border-white/5">
            <span className="font-mono text-[10px] text-white/45 pt-0.5">{String(index + 1).padStart(2, "0")}</span>
            <p className="text-sm leading-6 text-gray-300">{insight}</p>
          </li>
        ))}
      </ul>
    </motion.aside>
  );
}
