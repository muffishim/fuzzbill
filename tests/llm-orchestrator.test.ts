import { describe, expect, it } from "vitest";
import { LlmOrchestrator } from "../src/orchestrator/llm.js";
import type { RunResult, ScenarioPack } from "../src/types.js";

const pack: ScenarioPack = {
  name: "basic",
  version: "0.1.0",
  scenarios: [
    {
      id: "replay-payment",
      title: "Replay",
      severityIfUnexpected: "high",
      steps: [
        {
          name: "s",
          method: "POST",
          path: "/v1/infer",
          expect: { status: 409 },
        },
      ],
    },
  ],
};

const historyWithAnomaly: RunResult[] = [
  {
    scenarioId: "replay-payment",
    scenarioTitle: "Replay",
    startedAt: "2026-08-22T00:00:00Z",
    finishedAt: "2026-08-22T00:00:01Z",
    steps: [],
    anomalies: [
      {
        scenarioId: "replay-payment",
        stepName: "s",
        severity: "high",
        kind: "possible-double-settlement",
        detail: "accepted replayed nonce",
      },
    ],
  },
];

function fakeFetch(body: string) {
  return (async () => ({
    ok: true,
    json: async () => ({ choices: [{ message: { content: body } }] }),
  })) as unknown as typeof fetch;
}

const llmYaml = `
name: synthesized
version: "0.0.1"
scenarios:
  - id: synth_replay_concurrency
    title: Concurrent replays
    severityIfUnexpected: critical
    description: Replaying a nonce under concurrency must not double-settle.
    steps:
      - name: probe
        method: POST
        path: /v1/infer
        body:
          prompt: "x"
          amount: 5
        mutations:
          - id: x402-replay
        expect:
          status: 409
`;

describe("LlmOrchestrator", () => {
  it("returns heuristic reprobes plus valid synthesized scenarios", async () => {
    const orch = new LlmOrchestrator(
      { baseUrl: "http://fake", apiKey: "k", model: "m" },
      fakeFetch(llmYaml),
    );
    const planned = await orch.planNext(pack, historyWithAnomaly);
    const ids = planned.map((s) => s.id);
    expect(ids).toContain("replay-payment");
    expect(ids).toContain("synth_replay_concurrency");
  });

  it("falls back to heuristic-only when the llm call fails", async () => {
    const failing = (async () => {
      throw new Error("boom");
    }) as unknown as typeof fetch;
    const orch = new LlmOrchestrator(
      { baseUrl: "http://fake", apiKey: "k", model: "m" },
      failing,
    );
    const planned = await orch.planNext(pack, historyWithAnomaly);
    expect(planned.map((s) => s.id)).toEqual(["replay-payment"]);
  });

  it("does not synthesize when there are no anomalies", async () => {
    let called = false;
    const spy = (async () => {
      called = true;
      throw new Error("should not be called");
    }) as unknown as typeof fetch;
    const orch = new LlmOrchestrator({ baseUrl: "http://fake", apiKey: "k", model: "m" }, spy);
    const planned = await orch.planNext(pack, []);
    expect(planned).toHaveLength(0);
    expect(called).toBe(false);
  });

  it("drops synthesized scenarios with duplicate ids", async () => {
    const dupYaml = llmYaml.replace("id: synth_replay_concurrency", "id: replay-payment");
    const orch = new LlmOrchestrator(
      { baseUrl: "http://fake", apiKey: "k", model: "m" },
      fakeFetch(dupYaml),
    );
    const planned = await orch.planNext(pack, historyWithAnomaly);
    const ids = planned.map((s) => s.id).filter((id) => id === "replay-payment");
    expect(ids).toHaveLength(1);
  });
});
