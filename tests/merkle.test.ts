import { describe, expect, it } from "vitest";
import { canonicalJson, hashRun, merkleRoot, sha256Hex } from "../src/evidence/merkle.js";
import type { RunResult } from "../src/types.js";

const baseRun: RunResult = {
  scenarioId: "s1",
  scenarioTitle: "t",
  startedAt: "2026-08-22T00:00:00Z",
  finishedAt: "2026-08-22T00:00:01Z",
  steps: [],
  anomalies: [],
};

describe("canonicalJson", () => {
  it("sorts object keys deterministically", () => {
    expect(canonicalJson({ b: 1, a: 2 })).toBe(canonicalJson({ a: 2, b: 1 }));
  });

  it("preserves array order", () => {
    expect(canonicalJson([3, 1, 2])).not.toBe(canonicalJson([1, 2, 3]));
  });
});

describe("hashRun", () => {
  it("is stable for identical runs", () => {
    expect(hashRun(baseRun)).toBe(hashRun({ ...baseRun }));
  });

  it("changes when content changes", () => {
    const mutated = { ...baseRun, anomalies: [{ scenarioId: "s1", stepName: "x", severity: "low" as const, kind: "k", detail: "d" }] };
    expect(hashRun(baseRun)).not.toBe(hashRun(mutated));
  });
});

describe("merkleRoot", () => {
  it("single leaf is the leaf itself", () => {
    const leaf = sha256Hex("a");
    expect(merkleRoot([leaf])).toBe(leaf);
  });

  it("is order-sensitive", () => {
    const a = sha256Hex("a");
    const b = sha256Hex("b");
    expect(merkleRoot([a, b])).not.toBe(merkleRoot([b, a]));
  });

  it("detects tampering of any leaf", () => {
    const leaves = [sha256Hex("a"), sha256Hex("b"), sha256Hex("c")];
    const tampered = [sha256Hex("a"), sha256Hex("X"), sha256Hex("c")];
    expect(merkleRoot(leaves)).not.toBe(merkleRoot(tampered));
  });

  it("handles odd leaf counts by duplicating the last", () => {
    const a = sha256Hex("a");
    const b = sha256Hex("b");
    const c = sha256Hex("c");
    expect(merkleRoot([a, b, c])).toBe(merkleRoot([a, b, c]));
    expect(merkleRoot([a, b, c])).not.toBe(merkleRoot([a, b]));
  });

  it("throws on empty input", () => {
    expect(() => merkleRoot([])).toThrow();
  });
});
