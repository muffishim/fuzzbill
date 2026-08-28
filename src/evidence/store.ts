import { mkdirSync, writeFileSync, readFileSync, existsSync, readdirSync } from "node:fs";
import { hashRun, merkleRoot } from "./merkle.js";
import type { BatchInfo, RunResult } from "../types.js";

export interface Anchor {
  anchor(root: string, batchId: string): Promise<{ txHash?: string; anchored: boolean }>;
}

export class FileAnchor implements Anchor {
  constructor(private dir: string = ".evidence") {}

  async anchor(root: string, batchId: string): Promise<{ txHash?: string; anchored: boolean }> {
    mkdirSync(this.dir, { recursive: true });
    writeFileSync(
      `${this.dir}/anchor-${batchId}.json`,
      JSON.stringify({ batchId, root, anchoredAt: new Date().toISOString() }, null, 2),
    );
    return { anchored: true };
  }
}

export class EvidenceStore {
  private runs: RunResult[] = [];
  private hashes: { runHash: string; scenarioId: string }[] = [];

  constructor(private dir: string = ".evidence") {
    mkdirSync(this.dir, { recursive: true });
  }

  addRun(run: RunResult): string {
    const runHash = hashRun(run);
    this.runs.push(run);
    this.hashes.push({ runHash, scenarioId: run.scenarioId });
    return runHash;
  }

  closeBatch(batchId: string, anchor?: Anchor): BatchInfo {
    if (this.hashes.length === 0) {
      throw new Error("no runs recorded in batch");
    }
    const root = merkleRoot(this.hashes.map((h) => h.runHash));
    const info: BatchInfo = {
      batchId,
      createdAt: new Date().toISOString(),
      root,
      leaves: this.hashes,
    };
    writeFileSync(`${this.dir}/${batchId}.json`, JSON.stringify(info, null, 2));
    writeFileSync(
      `${this.dir}/${batchId}-runs.json`,
      JSON.stringify(
        this.runs.map((run, i) => ({ runHash: this.hashes[i].runHash, run })),
        null,
        2,
      ),
    );
    if (anchor) {
      void anchor.anchor(root, batchId);
    }
    return info;
  }

  loadBatch(batchId: string): BatchInfo {
    const path = `${this.dir}/${batchId}.json`;
    if (!existsSync(path)) {
      throw new Error(`batch not found: ${batchId}`);
    }
    return JSON.parse(readFileSync(path, "utf8")) as BatchInfo;
  }

  latestBatchId(): string | null {
    if (!existsSync(this.dir)) return null;
    const batches = readdirSync(this.dir)
      .filter((f) => f.endsWith(".json") && !f.startsWith("anchor-") && !f.endsWith("-runs.json"))
      .sort();
    const last = batches[batches.length - 1];
    return last ? last.replace(/\.json$/, "") : null;
  }

  loadRuns(batchId: string): { runHash: string; run: RunResult }[] {
    const path = `${this.dir}/${batchId}-runs.json`;
    if (!existsSync(path)) {
      throw new Error(`runs not found for batch: ${batchId}`);
    }
    return JSON.parse(readFileSync(path, "utf8")) as { runHash: string; run: RunResult }[];
  }
}
