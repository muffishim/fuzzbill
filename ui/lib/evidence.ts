import { readdirSync, readFileSync, existsSync } from "node:fs";
import path from "node:path";

export type Severity = "critical" | "high" | "medium" | "low" | "info";

export interface BatchInfo {
  batchId: string;
  createdAt: string;
  root: string;
  leaves: { runHash: string; scenarioId: string }[];
}

export interface Anomaly {
  scenarioId: string;
  stepName: string;
  severity: Severity;
  kind: string;
  detail: string;
}

export interface RunResult {
  scenarioId: string;
  scenarioTitle: string;
  startedAt: string;
  finishedAt: string;
  steps: unknown[];
  anomalies: Anomaly[];
}

export interface Finding {
  id: string;
  scenarioId: string;
  severity: Severity;
  kind: string;
  title: string;
  detail: string;
  evidence: { runHash: string; batchId: string; batchRoot: string };
}

const SEVERITY_RANK: Record<Severity, number> = {
  critical: 0,
  high: 1,
  medium: 2,
  low: 3,
  info: 4,
};

function dataDir(): string {
  return process.env.FUZZBILL_DATA_DIR ?? path.join(process.cwd(), "..", ".evidence");
}

function batchPath(id: string): string {
  return path.join(dataDir(), `${id}.json`);
}

function runsPath(id: string): string {
  return path.join(dataDir(), `${id}-runs.json`);
}

export function listBatches(): string[] {
  const dir = dataDir();
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => f.endsWith(".json") && !f.startsWith("anchor-") && !f.endsWith("-runs.json"))
    .sort()
    .map((f) => f.replace(/\.json$/, ""));
}

export function latestBatchId(): string | null {
  const batches = listBatches();
  return batches.length > 0 ? batches[batches.length - 1] : null;
}

export function loadBatch(id: string): BatchInfo | null {
  const p = batchPath(id);
  if (!existsSync(p)) return null;
  return JSON.parse(readFileSync(p, "utf8")) as BatchInfo;
}

export function loadRuns(id: string): { runHash: string; run: RunResult }[] {
  const p = runsPath(id);
  if (!existsSync(p)) return [];
  return JSON.parse(readFileSync(p, "utf8")) as { runHash: string; run: RunResult }[];
}

export function computeFindings(
  runs: { runHash: string; run: RunResult }[],
  batch: BatchInfo,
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
        evidence: { runHash, batchId: batch.batchId, batchRoot: batch.root },
      });
    }
  }
  return [...seen.values()].sort((a, b) => SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity]);
}

export function shortHash(hash: string): string {
  return `${hash.slice(0, 10)}…`;
}
