import { LiveDispatchEngine, LiveDispatchParams } from '../../operations/liveDispatchEngine';
import { InMemoryDistributionRepository } from '../repository/distributionRepository';
import { TelegramProvider } from '../providers/telegramProvider';
import { WhatsAppProvider } from '../providers/whatsAppProvider';

async function runDryRun() {
  const approvalId = process.argv[2];
  const operatorId = process.argv[3];
  if (!approvalId || !operatorId) {
    console.error('Usage: ts-node liveDryRun.ts <approvalId> <operatorId>');
    process.exit(1);
  }

  const repo = new InMemoryDistributionRepository();
  const tgProvider = new TelegramProvider();
  const waProvider = new WhatsAppProvider();
  const engine = new LiveDispatchEngine(repo, tgProvider, waProvider);

  try {
    console.log('--- Phase 10 LIVE DRY RUN ---');
    console.log('1. Generating Dry Run Authorization...');
    const token = await engine.generateAuthorization(approvalId, operatorId, true);
    
    console.log('2. Executing Dry Run (Skipping Network Send)...');
    
    // For the sake of CLI demo, fetch the approval to construct the exact scope tuple
    const approval = await repo.getApprovalById(approvalId);
    if (!approval) throw new Error('Approval missing after generation.');
    
    const params: LiveDispatchParams = {
      approvalId,
      dispatchAuthorizationId: token.authorization_id,
      expectedChannel: approval.channel,
      expectedDestination: approval.audience.target_identifier,
      expectedContentVersion: approval.lineage_manifest.editorial_key,
      operatorId,
      dryRun: true
    };
    
    const result = await engine.executeLiveDispatch(params);
    
    console.log(`\nExecution State: ${result.state}`);
    if (result.error) {
      console.log(`Block Reason:    ${result.error}`);
    }
    if (result.attempt) {
      console.log(`Dry Run Payload Hash: ${result.attempt.provider_request_id}`);
      console.log('Payload Snapshot:');
      console.log(JSON.stringify(result.attempt.payload_snapshot, null, 2));
    }
    
  } catch (err: any) {
    console.error(`Dry run execution failed: ${err.message}`);
    process.exit(1);
  }
}

if (require.main === module) {
  runDryRun();
}
