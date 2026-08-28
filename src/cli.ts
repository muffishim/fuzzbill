import { mkdirSync, writeFileSync } from "node:fs";
import { loadPack } from "./config/loader.js";
import { FuzzClient, SimWallet } from "./client/fuzzclient.js";
import { runScenario } from "./runner.js";
import { EvidenceStore, FileAnchor } from "./evidence/store.js";
import { ViemAnchor } from "./evidence/onchain-anchor.js";
import { findingsFromRuns, generateReport } from "./report/generator.js";
import { createOrchestrator } from "./orchestrator/index.js";
import type { RunResult } from "./types.js";

function flag(name: string, fallback: string): string;
function flag(name: string, fallback?: string): string | undefined;
function flag(name: string, fallback?: string): string | undefined {
  const argv = process.argv.slice(2);
  const i = argv.indexOf(`--${name}`);
  return i >= 0 && argv[i + 1] !== undefined ? (argv[i + 1] as string) : fallback;
}

function command(): string {
  return process.argv[2] ?? "help";
}

async function run(): Promise<void> {
  const packPath = flag("pack", "scenarios/basic.yaml");
  const target = flag("target", process.env.FUZZBILL_TARGET ?? "http://localhost:8787");
  const only = flag("only")?.split(",").filter(Boolean);

  const pack = loadPack(packPath);
  const scenarios = only
    ? pack.scenarios.filter((s) => only.includes(s.id))
    : pack.scenarios;
  if (scenarios.length === 0) {
    console.error("no scenarios matched --only filter");
    process.exit(1);
  }

  const client = new FuzzClient(target, new SimWallet());
  const store = new EvidenceStore();
  const orchestrator = createOrchestrator(flag("orchestrator"));
  const results: RunResult[] = [];

  console.log(`fuzzbill v0.1.0 — target ${target}`);
  console.log(`pack ${pack.name} v${pack.version} — ${scenarios.length} scenario(s)\n`);

  for (const scenario of scenarios) {
    process.stdout.write(`▶ ${scenario.id} — ${scenario.title} ... `);
    const run = await runScenario(scenario, client);
    const runHash = store.addRun(run);
    const status = run.anomalies.length > 0 ? `${run.anomalies.length} ANOMALY(IES)` : "clean";
    console.log(`${status}  [${runHash.slice(0, 12)}]`);
    results.push(run);
  }

  const followUps = await orchestrator.planNext(pack, results);
  if (followUps.length > 0) {
    console.log(`\norchestrator scheduled ${followUps.length} follow-up probe(s):`);
    for (const scenario of followUps) {
      process.stdout.write(`↻ ${scenario.id} — ${scenario.title} ... `);
      const run = await runScenario(scenario, client);
      const runHash = store.addRun(run);
      const status = run.anomalies.length > 0 ? `${run.anomalies.length} ANOMALY(IES)` : "clean";
      console.log(`${status}  [${runHash.slice(0, 12)}]`);
      results.push(run);
    }
  }

  const batchId = `batch-${Date.now()}`;
  const batch = store.closeBatch(batchId, new FileAnchor());

  console.log(`\nbatch ${batchId}`);
  console.log(`merkle root ${batch.root}`);
  console.log(`${results.reduce((n, r) => n + r.anomalies.length, 0)} anomaly(ies) across ${results.length} run(s)`);
}

async function report(): Promise<void> {
  const store = new EvidenceStore();
  const batchId = flag("batch") ?? store.latestBatchId();
  if (!batchId) {
    console.error("no batches found — run fuzzbill first");
    process.exit(1);
  }
  const batch = store.loadBatch(batchId);
  const runs = store.loadRuns(batchId);
  const packName = flag("pack", "basic").replace(/^scenarios\//, "").replace(/\.yaml$/, "");
  const findings = findingsFromRuns(runs, batch, packName);
  const markdown = generateReport(findings, batch);
  mkdirSync("reports", { recursive: true });
  const out = `reports/report-${batchId}.md`;
  writeFileSync(out, markdown);
  console.log(`report written: ${out} — ${findings.length} finding(s)`);
}

async function anchor(): Promise<void> {
  const store = new EvidenceStore();
  const batchId = flag("batch") ?? store.latestBatchId();
  if (!batchId) {
    console.error("no batches found");
    process.exit(1);
  }
  const batch = store.loadBatch(batchId);

  if (process.env.ANCHOR_PRIVATE_KEY && process.env.ANCHOR_CONTRACT_ADDRESS) {
    const onchain = new ViemAnchor();
    const result = await onchain.anchor(batch.root, batchId);
    console.log(
      `batch ${batchId} root ${batch.root} anchored onchain: ${result.txHash ?? "already committed"}`,
    );
    return;
  }

  await new FileAnchor().anchor(batch.root, batchId);
  console.log(
    `batch ${batchId} root ${batch.root} anchored locally (set ANCHOR_PRIVATE_KEY + ANCHOR_CONTRACT_ADDRESS to commit onchain)`,
  );
}

async function main(): Promise<void> {
  switch (command()) {
    case "run":
      await run();
      break;
    case "report":
      await report();
      break;
    case "anchor":
      await anchor();
      break;
    default:
      console.log("fuzzbill — the agent that breaks cPay\n");
      console.log("usage:");
      console.log("  tsx src/cli.ts run --pack <yaml> [--target <url>] [--only <id,id>] ");
      console.log("  tsx src/cli.ts report [--batch <id>]");
      console.log("  tsx src/cli.ts anchor [--batch <id>]");
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
