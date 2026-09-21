import { LiveDispatchEngine, LiveDispatchParams } from '../../operations/liveDispatchEngine';
import { InMemoryDistributionRepository } from '../repository/distributionRepository';
import { TelegramProvider } from '../providers/telegramProvider';
import { WhatsAppProvider } from '../providers/whatsAppProvider';
import { DistributionSafetyGuard } from '../safety/distributionSafetyGuard';

async function runLiveDispatch() {
  const approvalId = process.argv[2];
  const operatorId = process.argv[3];
  if (!approvalId || !operatorId) {
    console.error('Usage: ts-node liveDispatch.ts <approvalId> <operatorId>');
    process.exit(1);
  }

  const repo = new InMemoryDistributionRepository();
  const tgProvider = new TelegramProvider();
  const waProvider = new WhatsAppProvider();
  const engine = new LiveDispatchEngine(repo, tgProvider, waProvider);

  try {
    console.log('--- Phase 10 LIVE DISPATCH EXECUTION ---');
    console.log('⚠️  WARNING: You are initiating a LIVE dispatch sequence. ⚠️\n');

    const mode = await DistributionSafetyGuard.getExecutionMode();
    if (mode !== 'LIVE') {
      console.log(`❌ System is not in LIVE mode (Current: ${mode}). Dispatch will be blocked.`);
    }

    console.log('1. Generating Single-Use Live Authorization...');
    const token = await engine.generateAuthorization(approvalId, operatorId, false);
    console.log(`   Token Issued: ${token.authorization_id}`);
    console.log(`   Expires At:   ${token.expires_at}`);
    
    console.log('\n2. Executing Strict Live Dispatch...');
    
    const approval = await repo.getApprovalById(approvalId);
    if (!approval) throw new Error('Approval missing after generation.');
    
    const params: LiveDispatchParams = {
      approvalId,
      dispatchAuthorizationId: token.authorization_id,
      expectedChannel: approval.channel,
      expectedDestination: approval.audience.target_identifier,
      expectedContentVersion: approval.lineage_manifest.editorial_key,
      operatorId,
      dryRun: false
    };
    
    const result = await engine.executeLiveDispatch(params);
    
    console.log(`\nFinal Execution State: ${result.state}`);
    
    if (result.error) {
      console.log(`❌ Block Reason: ${result.error}`);
    } else if (result.state === 'LIVE_SUCCESS') {
      console.log('✅ LIVE DISPATCH SUCCESSFUL');
      if (result.attempt) {
        console.log(`   Provider Request ID: ${result.attempt.provider_request_id}`);
        console.log(`   Latency: ${result.attempt.simulated_latency_ms}ms`);
      }
    }
    
  } catch (err: any) {
    console.error(`\n❌ Live execution aborted: ${err.message}`);
    process.exit(1);
  }
}

if (require.main === module) {
  runLiveDispatch();
}
