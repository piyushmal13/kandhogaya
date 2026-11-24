/**
 * iFXTrades OS — Ingestion Engine Command Line Interface (CLI)
 * Location: /ifx-os/engine/ingest/cli.ts
 */

import dotenv from 'dotenv';
dotenv.config();
import { getEnabledSources, getSourceConfig, SOURCE_REGISTRY } from './registry';
import { ingestAll } from './ingestAll';
import { ingestSource } from './ingestSource';
import { defaultHealthTracker } from './health';
import { defaultIngestionPersistence } from './persistence';

async function main() {
  const args = process.argv.slice(2);
  const isSmoke = args.includes('--smoke');
  const isDryRun = args.includes('--dry-run') || isSmoke || process.env.IFX_INGEST_DRY_RUN === 'true';
  const forceFetch = args.includes('--force');

  // Filter specific source if provided: --source=SRC-T1-FED-PRESS
  const sourceArg = args.find(a => a.startsWith('--source='));
  const specificSourceId = sourceArg ? sourceArg.split('=')[1] : null;

  console.log('===============================================================');
  console.log('       iFXTrades OS — Real-Source Ingestion Engine CLI         ');
  console.log('===============================================================');
  console.log(`Mode:           ${isDryRun ? 'DRY-RUN (Zero DB mutations)' : 'LIVE INGESTION'}`);
  console.log(`Smoke Test:     ${isSmoke ? 'YES' : 'NO'}`);
  console.log(`Force Fetch:    ${forceFetch ? 'YES (Bypassing ETag cache)' : 'NO (Conditional)'}`);

  const targetSources = specificSourceId
    ? [getSourceConfig(specificSourceId)].filter(Boolean) as typeof SOURCE_REGISTRY
    : getEnabledSources();

  if (targetSources.length === 0) {
    console.error(`Error: No valid source found matching "${specificSourceId}".`);
    process.exit(1);
  }

  console.log(`Target Sources: ${targetSources.map(s => s.id).join(', ')}`);
  console.log('---------------------------------------------------------------\n');

  try {
    if (!isDryRun) {
      console.log('Syncing source registry catalogue with public.publishers...');
      await defaultIngestionPersistence.syncPublishers(targetSources);
      console.log('✔ Publishers synchronized to database.\n');
    }

    let successfulSources = 0;
    let notModifiedSources = 0;
    let failedSources = 0;
    let totalAccepted = 0;
    let totalDuplicates = 0;
    const startTime = Date.now();

    console.log('\n===============================================================');
    console.log('                       INGESTION RESULTS                       ');
    console.log('===============================================================');

    for (const config of targetSources) {
      const singleOpts = { config, dryRun: isDryRun, forceFetch };
      const r = await ingestSource(singleOpts);
      
      if (r.status === 'success') successfulSources++;
      else if (r.status === 'not_modified') notModifiedSources++;
      else failedSources++;

      totalAccepted += r.acceptedCount;
      totalDuplicates += r.duplicateCount;

      const statusSymbol = r.status === 'success' ? '✔' : r.status === 'not_modified' ? '⏺' : '✖';
      console.log(`${statusSymbol} [${r.status.toUpperCase().padEnd(12)}] ${r.sourceId.padEnd(20)} HTTP: ${r.httpStatus || 'N/A'} | Items: ${r.acceptedCount} accepted, ${r.duplicateCount} dups | Latency: ${r.durationMs}ms`);

      if (r.items.length > 0 && isSmoke) {
        console.log(`   Sample Item: "${r.items[0].headline.slice(0, 70)}..."`);
        console.log(`   Canonical URL: ${r.items[0].canonical_url}`);
        console.log(`   Extracted Hints: Currencies: [${r.items[0].currency_hints.join(', ')}] | Countries: [${r.items[0].country_hints.join(', ')}]`);
      }

      if (r.errors.length > 0) {
        for (const err of r.errors) {
          console.error(`   ✖ Error: ${err}`);
        }
      }
    }

    const durationMs = Date.now() - startTime;

    console.log('---------------------------------------------------------------');
    console.log(`Total Sources:   ${targetSources.length}`);
    console.log(`Success / 304:   ${successfulSources} / ${notModifiedSources}`);
    console.log(`Failed:          ${failedSources}`);
    console.log(`Total Accepted:  ${totalAccepted}`);
    console.log(`Total Duplicates:${totalDuplicates}`);
    console.log(`Elapsed Time:    ${durationMs}ms`);
    console.log('===============================================================\n');

    console.log(defaultHealthTracker.formatSummaryReport());

    if (failedSources > 0) {
      console.warn('\n⚠ One or more sources encountered failures.');
      process.exit(1);
    } else {
      console.log('\n✔ All target sources ingested successfully.');
      process.exit(0);
    }
  } catch (err: any) {
    console.error('\n✖ Fatal Ingestion Error:', err.message);
    process.exit(1);
  }
}

main();
