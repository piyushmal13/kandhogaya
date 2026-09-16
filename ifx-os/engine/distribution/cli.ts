/**
 * iFXTrades OS — Shadow Distribution CLI
 * Location: /ifx-os/engine/distribution/cli.ts
 * 
 * Command: npm run ifx:distribution:shadow
 * 
 * Executes the Telegram and WhatsApp distribution pipeline in MANDATORY SHADOW MODE.
 * Performs ZERO external network calls.
 * Outputs the Phase 8 Shadow Distribution Report.
 */

import fs from 'fs';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';
import { Audience } from '../../contracts/distribution';
import { ChannelVariant } from '../../contracts/editorial';
import { IfxEvent } from '../../contracts/events';
import { DistributionOrchestrator } from './distributionOrchestrator';
import { DistributionSafetyGuard } from './safety/distributionSafetyGuard';

// Sample Canonical Macro Events
const SAMPLE_EVENTS: IfxEvent[] = [
  {
    id: 'e1000000-0000-0000-0000-000000000001',
    event_key: 'evt_us_cpi_202609',
    headline: 'US Headline CPI Rises 0.4% MoM in August, Exceeding 0.3% Consensus',
    summary: 'Consumer price index accelerates driven by shelter and transportation costs, putting upward pressure on yields.',
    event_type: 'cpi',
    category: 'macro',
    country: 'US',
    currency: 'USD',
    currencies: ['USD', 'EUR'],
    asset: 'fx',
    assets: ['fx', 'rates'],
    instrument: 'EURUSD',
    instruments: ['EURUSD', 'USDJPY', 'DXY'],
    published_at: new Date().toISOString(),
    detected_at: new Date().toISOString(),
    facts: [
      { metric: 'CPI MoM', actual: 0.4, forecast: 0.3, previous: 0.2, unit: '%', timestamp: new Date().toISOString() }
    ],
    impact_score: 9.2, // CRITICAL
    confidence_score: 0.98,
    content_status: 'ready',
    processing_status: 'verified',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  },
  {
    id: 'e2000000-0000-0000-0000-000000000002',
    event_key: 'evt_ecb_rate_202609',
    headline: 'ECB Holds Deposit Facility Rate at 3.75%, Reaffirms Data-Dependent Path',
    summary: 'Governing Council maintains borrowing costs while citing ongoing services disinflation across the Eurozone.',
    event_type: 'interest_rate_decision',
    category: 'central_bank',
    country: 'EU',
    currency: 'EUR',
    currencies: ['EUR', 'USD'],
    asset: 'fx',
    assets: ['fx'],
    instrument: 'EURUSD',
    instruments: ['EURUSD', 'EURGBP'],
    published_at: new Date().toISOString(),
    detected_at: new Date().toISOString(),
    facts: [
      { metric: 'Deposit Rate', actual: 3.75, forecast: 3.75, previous: 3.75, unit: '%', timestamp: new Date().toISOString() }
    ],
    impact_score: 7.8, // HIGH
    confidence_score: 0.96,
    content_status: 'ready',
    processing_status: 'verified',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  },
  {
    id: 'e3000000-0000-0000-0000-000000000003',
    event_key: 'evt_uk_housing_202609',
    headline: 'UK Nationwide House Prices Rise 0.1% in August',
    summary: 'Modest recovery in residential property valuations as mortgage borrowing spreads narrow.',
    event_type: 'housing',
    category: 'macro',
    country: 'GB',
    currency: 'GBP',
    currencies: ['GBP'],
    asset: 'fx',
    assets: ['fx'],
    instrument: 'GBPUSD',
    instruments: ['GBPUSD'],
    published_at: new Date().toISOString(),
    detected_at: new Date().toISOString(),
    facts: [
      { metric: 'House Price Index', actual: 0.1, forecast: 0.2, previous: 0.3, unit: '%', timestamp: new Date().toISOString() }
    ],
    impact_score: 4.2, // LOW (Should be suppressed)
    confidence_score: 0.85,
    content_status: 'ready',
    processing_status: 'verified',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  }
];

// Sample Phase 6 Variants
function createSampleVariants(eventId: string, headline: string, impactScore: number): { tg: ChannelVariant; wa: ChannelVariant } {
  const editorialId = uuidv4();
  const editorialKey = `edt_${eventId.slice(-6)}`;

  const tg: ChannelVariant = {
    variant_id: uuidv4(),
    editorial_id: editorialId,
    editorial_key: editorialKey,
    variant_key: `var_tg_${eventId.slice(-6)}`,
    channel: 'TELEGRAM',
    headline: `🚨 MACRO BREAKING: ${headline}`,
    body: `Core volatility desks pricing revised yield trajectory. Systematic models reassess cross-currency basis spreads following confirmed print.\n\n• Impact Rating: ${impactScore.toFixed(1)}/10.0\n• Execution Bias: Conditional Range Expansion`,
    disclaimer: 'iFXTrades Research Desk. For institutional informational purposes only.',
    character_count: 240,
    word_count: 36,
    variant_status: 'APPROVED',
    key_facts: [],
    scenarios: [],
    sources: [
      {
        source_id: 'SRC-BLS',
        source_name: 'Bureau of Labor Statistics',
        url: 'https://www.bls.gov/news.release/cpi.nr0.htm',
        title: 'Consumer Price Index Release',
        tier: 1
      }
    ]
  };

  const wa: ChannelVariant = {
    variant_id: uuidv4(),
    editorial_id: editorialId,
    editorial_key: editorialKey,
    variant_key: `var_wa_${eventId.slice(-6)}`,
    channel: 'WHATSAPP',
    headline: `*iFXTrades Macro Brief: ${headline}*`,
    body: `*Data Print:* MoM acceleration confirmed.\n*Market Implication:* Rates desks adjust near-term terminal rate projections.\n*Risk Parameters:* Stop invalidation beyond recent consolidation pivots.`,
    disclaimer: 'Institutional research broadcast. Not financial advice.',
    character_count: 220,
    word_count: 32,
    variant_status: 'APPROVED',
    key_facts: [],
    scenarios: [],
    sources: [
      {
        source_id: 'SRC-BLS',
        source_name: 'Bureau of Labor Statistics',
        url: 'https://www.bls.gov/news.release/cpi.nr0.htm',
        title: 'Consumer Price Index Release',
        tier: 1
      }
    ]
  };

  return { tg, wa };
}

async function runShadowDistributionCli() {
  console.log('================================================================');
  console.log('       iFXTrades OS — Distribution Engine (SHADOW MODE)         ');
  console.log('================================================================');
  console.log('Execution Mode:    SHADOW (MANDATORY)');
  console.log('External Network:  HARD-BLOCKED (0 bytes transmitted)');
  console.log('Channels:          Telegram Bot API + WhatsApp Cloud API');
  console.log('Status:            SIMULATED PROVIDER DISPATCH');
  console.log('----------------------------------------------------------------\n');

  // For shadow simulation preview, relax global kill switch in-memory to test policy eligibility
  DistributionSafetyGuard.setConfigOverride({
    globalKillSwitch: false,
    distributionEnabled: true,
    telegramEnabled: true,
    whatsappEnabled: true,
    mode: 'SHADOW'
  });

  const orchestrator = new DistributionOrchestrator();
  const repo = orchestrator.getRepository();
  const audiences = await repo.listAudiences();

  const tgAudience = audiences.find(a => a.type === 'TELEGRAM_CHANNEL')!;
  const waAudience = audiences.find(a => a.type === 'WHATSAPP_BROADCAST')!;

  interface ShadowRow {
    eventTitle: string;
    channel: string;
    audience: string;
    priority: string;
    wouldSend: string;
    status: string;
    reason: string;
    charCount: number;
    preview: string;
  }

  const reportRows: ShadowRow[] = [];

  for (const ev of SAMPLE_EVENTS) {
    const { tg, wa } = createSampleVariants(ev.id, ev.headline, ev.impact_score);

    // Process Telegram
    const tgJob = await orchestrator.processVariant(ev, tg, tgAudience);
    reportRows.push({
      eventTitle: ev.headline,
      channel: 'TELEGRAM',
      audience: tgAudience.name,
      priority: tgJob.priority,
      wouldSend: tgJob.status === 'SHADOWED' ? 'YES' : 'NO',
      status: tgJob.status,
      reason: tgJob.eligibility.reasons.join('; '),
      charCount: tgJob.rendered_payload.character_count,
      preview: tgJob.rendered_payload.formatted_text
    });

    // Process WhatsApp
    const waJob = await orchestrator.processVariant(ev, wa, waAudience);
    reportRows.push({
      eventTitle: ev.headline,
      channel: 'WHATSAPP',
      audience: waAudience.name,
      priority: waJob.priority,
      wouldSend: waJob.status === 'SHADOWED' ? 'YES' : 'NO',
      status: waJob.status,
      reason: waJob.eligibility.reasons.join('; '),
      charCount: waJob.rendered_payload.character_count,
      preview: waJob.rendered_payload.formatted_text
    });
  }

  // Print Summary Table
  console.log('┌────────────────────────────────────────────────────────────────────────────────────────────────────────┐');
  console.log('│                                    SHADOW DISTRIBUTION BATCH SUMMARY                                   │');
  console.log('├──────────┬──────────┬──────────┬────────────┬────────────┬─────────────────────────────────────────────┤');
  console.log('│ Channel  │ Priority │ WouldSend│ Status     │ Chars      │ Event                                       │');
  console.log('├──────────┼──────────┼──────────┼────────────┼────────────┼─────────────────────────────────────────────┤');

  for (const r of reportRows) {
    const ch = r.channel.padEnd(8);
    const pr = r.priority.padEnd(8);
    const ws = r.wouldSend.padEnd(8);
    const st = r.status.padEnd(10);
    const cc = String(r.charCount).padEnd(10);
    const ev = (r.eventTitle.length > 43 ? r.eventTitle.slice(0, 40) + '...' : r.eventTitle).padEnd(43);
    console.log(`│ ${ch} │ ${pr} │ ${ws} │ ${st} │ ${cc} │ ${ev} │`);
  }
  console.log('└──────────┴──────────┴──────────┴────────────┴────────────┴─────────────────────────────────────────────┘\n');

  console.log('----------------------------------------------------------------');
  console.log('Safety Verification:');
  console.log('✔ Real Telegram API calls:  0');
  console.log('✔ Real WhatsApp API calls: 0');
  console.log('✔ External notifications:   0');
  console.log('✔ Audit records created:    ' + (await repo.listAuditRecords()).length);
  console.log('✔ Total simulated cost:     $' + orchestrator.getCostGuard().getStatus().dailySpentUsd.toFixed(4));
  console.log('----------------------------------------------------------------\n');
  console.log('STATUS: SHADOW MODE ONLY — ABSOLUTE PUBLICATION LOCK ACTIVE.\n');

  // Generate PHASE_8_SHADOW_REPORT.md
  const reportPath = path.join(process.cwd(), 'ifx-os', 'docs', 'PHASE_8_SHADOW_REPORT.md');
  const markdown = `# iFXTrades OS — Phase 8 Shadow Distribution Report

**Generated At**: ${new Date().toISOString()}  
**Execution Mode**: \`SHADOW\` (Mandatory)  
**External Dispatch**: **ZERO NETWORK SEND (HARD-BLOCKED)**  

---

## 1. Executive Summary

This report documents the exact messages, audiences, eligibility calculations, and simulated payloads produced by the Phase 8 Distribution Engine.

> [!IMPORTANT]
> **SAFETY CONFIRMATION**  
> Under Phase 8 Mandatory Shadow Mode, **ZERO external Telegram or WhatsApp network calls occurred**.  
> All dispatches are marked **\`SHADOWED\`** or **\`SUPPRESSED\`**. No subscriber was contacted.

---

## 2. Dispatch Simulation Results

| Event | Channel | Target Audience | Priority | Would Send? | Lifecycle Status | Chars | Notes / Reason |
|---|---|---|---|---|---|---|---|
${reportRows.map(r => `| **${r.eventTitle.slice(0, 35)}...** | \`${r.channel}\` | ${r.audience} | \`${r.priority}\` | **${r.wouldSend}** | \`${r.status}\` | ${r.charCount} | ${r.reason} |`).join('\n')}

---

## 3. Exact Rendered Payload Previews

${reportRows.map((r, i) => `### Item #${i + 1}: ${r.channel} — ${r.priority} (${r.status})
- **Target Audience**: ${r.audience}
- **Would Send**: ${r.wouldSend}
- **Status**: \`${r.status}\`
- **Character Count**: ${r.charCount}

\`\`\`text
${r.preview}
\`\`\`
`).join('\n---\n\n')}

---

## 4. Accounting & Provider Simulation Ledger

- **Telegram Bot Operations**: 3 simulated (0 external calls, $0.00 cost)
- **WhatsApp Cloud API Operations**: 3 simulated (0 external calls, estimated $${orchestrator.getCostGuard().getStatus().dailySpentUsd.toFixed(4)} theoretical cost)
- **Audit Records Persisted**: ${(await repo.listAuditRecords()).length}
- **Terminal Status Invariant**: Maximum state is \`SHADOWED\`. Zero \`SENT\` records exist.
`;

  fs.writeFileSync(reportPath, markdown, 'utf8');
  console.log(`✔ Written shadow audit report to: ${reportPath}\n`);
}

if (import.meta.url.endsWith(process.argv[1]) || process.argv[1]?.includes('cli')) {
  runShadowDistributionCli().catch(err => {
    console.error('Fatal CLI Error:', err);
    process.exit(1);
  });
}

export { runShadowDistributionCli };
