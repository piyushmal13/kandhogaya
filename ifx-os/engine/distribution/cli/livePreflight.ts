import { LiveDispatchEngine } from '../../operations/liveDispatchEngine';
import { DistributionOrchestrator } from '../distributionOrchestrator';
import { InMemoryDistributionRepository } from '../repository/distributionRepository';
import { TelegramProvider } from '../providers/telegramProvider';
import { WhatsAppProvider } from '../providers/whatsAppProvider';

async function runPreflight() {
  const approvalId = process.argv[2];
  if (!approvalId) {
    console.error('Usage: ts-node livePreflight.ts <approvalId>');
    process.exit(1);
  }

  // Initialize dependencies (In a real environment, these would be injected)
  const repo = new InMemoryDistributionRepository();
  const tgProvider = new TelegramProvider();
  const waProvider = new WhatsAppProvider();
  const engine = new LiveDispatchEngine(repo, tgProvider, waProvider);

  try {
    const report = await engine.preflightCheck(approvalId);
    console.log('--- Phase 10 LIVE PREFLIGHT REPORT ---');
    console.log(`State:                 ${report.state}`);
    console.log(`Approval Valid:        ${report.approval_valid ? '✅' : '❌'}`);
    console.log(`Destination Verified:  ${report.destination_verified ? '✅' : '❌'}`);
    console.log(`Consent Verified:      ${report.consent_verified ? '✅' : '❌'}`);
    console.log(`Provider Healthy:      ${report.provider_healthy ? '✅' : '❌'}`);
    console.log(`Live Mode Enabled:     ${report.live_mode_enabled ? '✅' : '❌'}`);
    console.log(`Kill Switch Active:    ${report.kill_switch_active ? '⚠️ YES' : '✅ NO'}`);
    
    if (report.errors.length > 0) {
      console.log('\nBLOCKING ERRORS:');
      report.errors.forEach(e => console.log(`- ${e}`));
    }
  } catch (err: any) {
    console.error(`Preflight execution failed: ${err.message}`);
    process.exit(1);
  }
}

if (require.main === module) {
  runPreflight();
}
