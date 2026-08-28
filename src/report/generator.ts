import type { BatchInfo, Finding, RunResult, Severity } from "../types.js";

const SEVERITY_RANK: Record<Severity, number> = {
  critical: 0,
  high: 1,
  medium: 2,
  low: 3,
  info: 4,
};

export function findingsFromRuns(
  runs: { runHash: string; run: RunResult }[],
  batch: BatchInfo,
  packName: string,
): Finding[] {
  const seen = new Map<string, Finding>();
  let counter = 0;
  for (const { runHash, run } of runs) {
    for (const anomaly of run.anomalies) {
      const key = `${anomaly.scenarioId}:${anomaly.kind}`;
      if (seen.has(key)) continue;
      counter += 1;
      seen.set(key, {
        id: `FZB-${String(counter).padStart(3, "0")}`,
        scenarioId: anomaly.scenarioId,
        severity: anomaly.severity,
        kind: anomaly.kind,
        title: `${anomaly.scenarioId}: ${anomaly.kind}`,
        detail: anomaly.detail,
        repro: [
          `npm run mock`,
          `npx tsx src/cli.ts run --pack scenarios/${packName}.yaml --only ${anomaly.scenarioId}`,
        ],
        evidence: {
          runHash,
          batchId: batch.batchId,
          batchRoot: batch.root,
        },
      });
    }
  }
  return [...seen.values()].sort(
    (a, b) => SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity],
  );
}

export function generateReport(findings: Finding[], batch: BatchInfo): string {
  const lines: string[] = [];
  lines.push(`# Fuzzbill Report`);
  lines.push("");
  lines.push(`- Batch: \`${batch.batchId}\``);
  lines.push(`- Merkle root: \`${batch.root}\``);
  lines.push(`- Runs in batch: ${batch.leaves.length}`);
  lines.push(`- Findings: ${findings.length}`);
  lines.push("");
  if (findings.length === 0) {
    lines.push("No anomalies detected in this batch.");
    return lines.join("\n");
  }
  for (const f of findings) {
    lines.push(`## ${f.id} [${f.severity.toUpperCase()}] ${f.title}`);
    lines.push("");
    lines.push(f.detail);
    lines.push("");
    lines.push("**Reproduce:**");
    lines.push("```bash");
    for (const cmd of f.repro) {
      lines.push(cmd);
    }
    lines.push("```");
    lines.push("");
    lines.push(`**Evidence:** run \`${f.evidence.runHash.slice(0, 16)}…\` in batch \`${f.evidence.batchId}\` (root \`${f.evidence.batchRoot.slice(0, 16)}…\`)`);
    lines.push("");
  }
  return lines.join("\n");
}
