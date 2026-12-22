import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const ENG_DIR = path.join(ROOT, "docs", "engineering");

const ALLOWED_STATES = new Set([
  "DISCOVERED",
  "READY",
  "IN_PROGRESS",
  "IMPLEMENTED",
  "LOCAL_VERIFIED",
  "CI_VERIFIED",
  "STAGING_VERIFIED",
  "DEPLOYED",
  "LIVE_VERIFIED",
  "BLOCKED",
]);

const VERIFIED_OR_HIGHER = new Set([
  "LOCAL_VERIFIED",
  "CI_VERIFIED",
  "STAGING_VERIFIED",
  "DEPLOYED",
  "LIVE_VERIFIED",
]);

function readJson(filename) {
  const fullPath = path.join(ENG_DIR, filename);
  if (!fs.existsSync(fullPath)) {
    throw new Error(`Missing governance registry: docs/engineering/${filename}`);
  }
  return JSON.parse(fs.readFileSync(fullPath, "utf8"));
}

function assertExistsOnDisk(relPath, context) {
  const clean = String(relPath || "").trim();
  if (!clean) {
    throw new Error(`${context}: empty path reference`);
  }
  const full = path.resolve(ROOT, clean);
  if (!fs.existsSync(full)) {
    throw new Error(`${context}: referenced path does not exist on disk -> ${clean}`);
  }
}

function validateDependenciesAcyclic(tasks) {
  const state = new Map(); // 0=unvisited, 1=visiting, 2=visited
  const byId = new Map(tasks.map((t) => [t.id, t]));

  function dfs(id, trail) {
    const s = state.get(id) || 0;
    if (s === 1) {
      throw new Error(`Cyclic task dependency detected: ${[...trail, id].join(" -> ")}`);
    }
    if (s === 2) return;
    state.set(id, 1);
    const task = byId.get(id);
    for (const dep of task?.dependencies || []) {
      if (!byId.has(dep)) {
        throw new Error(`Task ${id} references unknown dependency '${dep}'`);
      }
      dfs(dep, [...trail, id]);
    }
    state.set(id, 2);
  }

  for (const task of tasks) {
    dfs(task.id, []);
  }
}

export function validateGovernance(strictMode = true) {
  const errors = [];
  const check = (fn) => {
    try {
      fn();
    } catch (err) {
      errors.push(err instanceof Error ? err.message : String(err));
    }
  };

  let releaseState;
  let taskRegistry;
  let defectRegistry;
  let verificationLedger;
  let featureContracts;

  try {
    releaseState = readJson("RELEASE_STATE.json");
    taskRegistry = readJson("TASK_REGISTRY.json");
    defectRegistry = readJson("DEFECT_REGISTRY.json");
    verificationLedger = readJson("VERIFICATION_LEDGER.json");
    featureContracts = readJson("FEATURE_CONTRACTS.json");
  } catch (err) {
    errors.push(err instanceof Error ? err.message : String(err));
    return { ok: false, errors };
  }

  check(() => {
    if (!fs.existsSync(path.join(ROOT, "AGENTS.md"))) {
      throw new Error("Missing root AGENTS.md");
    }
    if (!fs.existsSync(path.join(ENG_DIR, "HANDOVER.md"))) {
      throw new Error("Missing docs/engineering/HANDOVER.md");
    }
  });

  // 1. Verify RELEASE_STATE.json
  check(() => {
    for (const key of [
      "remoteMainSha",
      "productionFrontendSha",
      "productionBackendSha",
      "activeIntegrationCandidate",
      "approvedRollbackTarget",
      "requiredReleaseGates",
      "exactNextAction",
    ]) {
      if (!releaseState[key]) {
        throw new Error(`RELEASE_STATE.json missing required field '${key}'`);
      }
    }
    if (!Array.isArray(releaseState.requiredReleaseGates) || releaseState.requiredReleaseGates.length === 0) {
      throw new Error("RELEASE_STATE.json requiredReleaseGates must be a non-empty array");
    }
    if (!releaseState.approvedRollbackTarget?.primary) {
      throw new Error("RELEASE_STATE.json approvedRollbackTarget.primary is required");
    }
  });

  // 2. Verify VERIFICATION_LEDGER.json first so attestation references can be validated
  const ledgerIds = new Set();
  check(() => {
    if (!Array.isArray(verificationLedger.entries) || verificationLedger.entries.length === 0) {
      throw new Error("VERIFICATION_LEDGER.json entries must be non-empty");
    }
    for (const hist of verificationLedger.historicalLedgers || []) {
      assertExistsOnDisk(hist, "VERIFICATION_LEDGER.historicalLedgers");
    }
    for (const entry of verificationLedger.entries) {
      if (!entry.id || !entry.command || !entry.result) {
        throw new Error(`VERIFICATION_LEDGER entry missing required fields: ${JSON.stringify(entry)}`);
      }
      ledgerIds.add(entry.id);
    }
  });

  // 3. Verify DEFECT_REGISTRY.json
  const defectIds = new Set();
  check(() => {
    if (!Array.isArray(defectRegistry.defects) || defectRegistry.defects.length === 0) {
      throw new Error("DEFECT_REGISTRY.json defects must be a non-empty array");
    }
    for (const d of defectRegistry.defects) {
      if (!d.id) throw new Error("DEFECT_REGISTRY.json entry missing id");
      if (defectIds.has(d.id)) throw new Error(`Duplicate defect ID: ${d.id}`);
      defectIds.add(d.id);
      if (!ALLOWED_STATES.has(d.status)) {
        throw new Error(`Defect ${d.id} has invalid lifecycle status '${d.status}'`);
      }
      const hasCommit = Boolean(d.commit && /^[a-f0-9]{7,40}$/i.test(String(d.commit)));
      const hasAttestation = Boolean(d.attestationId && ledgerIds.has(d.attestationId));
      if (strictMode && VERIFIED_OR_HIGHER.has(d.status) && !hasCommit && !hasAttestation) {
        throw new Error(
          `Defect ${d.id} is ${d.status} without a valid historical commit SHA or matching attestationId in VERIFICATION_LEDGER.json`
        );
      }
    }
    for (const openId of releaseState.openCriticalDefectIds || []) {
      if (!defectIds.has(openId)) {
        throw new Error(`RELEASE_STATE.openCriticalDefectIds references unknown defect '${openId}'`);
      }
    }
  });

  // 4. Verify TASK_REGISTRY.json
  const taskIds = new Set();
  check(() => {
    if (!Array.isArray(taskRegistry.tasks) || taskRegistry.tasks.length === 0) {
      throw new Error("TASK_REGISTRY.json tasks must be non-empty");
    }
    for (const t of taskRegistry.tasks) {
      if (!t.id) throw new Error("TASK_REGISTRY entry missing id");
      if (taskIds.has(t.id)) throw new Error(`Duplicate task ID: ${t.id}`);
      taskIds.add(t.id);
      if (!ALLOWED_STATES.has(t.state)) {
        throw new Error(`Task ${t.id} has invalid lifecycle state '${t.state}'`);
      }
      if (!t.owner || !t.acceptanceCriteria || !t.nextAction) {
        throw new Error(`Task ${t.id} must define owner, acceptanceCriteria, and nextAction`);
      }
      if (t.state === "BLOCKED" && !t.blocker) {
        throw new Error(`BLOCKED task ${t.id} must specify blocker resolution requirement`);
      }
      if (VERIFIED_OR_HIGHER.has(t.state)) {
        if (!Array.isArray(t.evidence) || t.evidence.length === 0) {
          throw new Error(`Task ${t.id} is ${t.state} without evidence paths`);
        }
        for (const ev of t.evidence) {
          assertExistsOnDisk(ev, `Task ${t.id} evidence`);
        }
      }
      if (t.state === "LIVE_VERIFIED") {
        const hasLiveEntry = (verificationLedger.entries || []).some(
          (e) => e.result === "LIVE_VERIFIED"
        );
        if (!hasLiveEntry) {
          throw new Error(`Task ${t.id} claims LIVE_VERIFIED without LIVE_VERIFIED attestation in VERIFICATION_LEDGER.json`);
        }
      }
      for (const f of t.files || []) {
        assertExistsOnDisk(f, `Task ${t.id} file`);
      }
    }
    validateDependenciesAcyclic(taskRegistry.tasks);
  });

  // 5. Verify FEATURE_CONTRACTS.json
  check(() => {
    if (!Array.isArray(featureContracts.contracts) || featureContracts.contracts.length === 0) {
      throw new Error("FEATURE_CONTRACTS.json contracts must be non-empty");
    }
  });

  return { ok: errors.length === 0, errors };
}

if (import.meta.url === `file:///${process.argv[1].replace(/\\/g, "/")}` || process.argv[1]?.endsWith("verify-engineering-governance.mjs")) {
  const result = validateGovernance(true);
  if (!result.ok) {
    console.error("[verify-engineering-governance] FAILED:");
    for (const err of result.errors) console.error("  -", err);
    process.exit(1);
  }
  console.log("[verify-engineering-governance] OK: all governance registries, dependency DAG, lifecycle states, and evidence paths verified.");
}
