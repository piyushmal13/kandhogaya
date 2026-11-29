import fs from "fs";

function cleanEmojisInFile(filepath, replacements) {
  if (!fs.existsSync(filepath)) return;
  let content = fs.readFileSync(filepath, "utf8");
  for (const [from, to] of replacements) {
    content = content.replaceAll(from, to);
  }
  fs.writeFileSync(filepath, content, "utf8");
  console.log(`Cleaned emojis in ${filepath}`);
}

// 1. Admin.tsx
cleanEmojisInFile("src/pages/Admin.tsx", [
  ["⚡ Action Queue", "Action Queue"],
  ["✅ No urgent items in queue.", "No urgent items in queue."],
]);

// 2. ProfileBanner.tsx
cleanEmojisInFile("src/components/dashboard/ProfileBanner.tsx", [
  ["🚀 Upgrade to ELITE", "Upgrade to Pro"],
]);

// 3. TradingJournal.tsx
cleanEmojisInFile("src/pages/TradingJournal.tsx", [
  ["⚠️ CRITICAL RISK ALERT:", "Risk Alert:"],
]);

// 4. OperationsCommandCenter.tsx
cleanEmojisInFile("src/modules/admin/OperationsCommandCenter.tsx", [
  ["LIVE GATE: LOCKED 🔒", "LIVE GATE: LOCKED"],
  ["✕ CLOSE", "Close"],
]);

// 5. CommunityBroadcaster.tsx
cleanEmojisInFile("src/components/admin/CommunityBroadcaster.tsx", [
  ['<div className="text-base">🌅</div>', '<div className="text-xs font-mono font-bold text-[#D4AF37]">OPEN</div>'],
  ['<div className="text-base">🚨</div>', '<div className="text-xs font-mono font-bold text-rose-400">ALERT</div>'],
  ['<div className="text-base">📅</div>', '<div className="text-xs font-mono font-bold text-[#38BDF8]">CALENDAR</div>'],
  ['<div className="text-base">🎓</div>', '<div className="text-xs font-mono font-bold text-emerald-400">ACADEMY</div>'],
]);

// 6. OperationalPillars.tsx
cleanEmojisInFile("src/components/home/OperationalPillars.tsx", [
  ['<span className="text-emerald-400 font-mono text-xs font-black">✓</span>', '<span className="text-emerald-400 font-mono text-xs font-bold">[YES]</span>'],
  ['<span className="text-amber-500 font-mono text-xs font-black">✕</span>', '<span className="text-slate-500 font-mono text-xs font-normal">[-]</span>'],
]);

// 7. automationEngine.ts
cleanEmojisInFile("src/services/crm/automationEngine.ts", [
  ["🔥 Hot Lead Assigned:", "Priority Lead Assigned:"],
]);

// 8. CEOPanel.tsx
cleanEmojisInFile("src/modules/admin/CEOPanel.tsx", [
  ["// ⚡ SOVEREIGN", "// Sovereign"],
]);

console.log("Emoji sanitization complete.");
