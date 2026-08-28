import type { FuzzClient } from "./client/fuzzclient.js";
import type { Anomaly, RunResult, Scenario, StepResult } from "./types.js";

const LATENCY_THRESHOLD_MS = 3000;

export function detectAnomalies(scenario: Scenario, steps: StepResult[]): Anomaly[] {
  const anomalies: Anomaly[] = [];
  for (const step of steps) {
    const spec = scenario.steps.find((s) => s.name === step.stepName);
    if (!spec) continue;
    if (spec.expect.status !== "any" && step.status !== spec.expect.status) {
      anomalies.push({
        scenarioId: scenario.id,
        stepName: step.stepName,
        severity: scenario.severityIfUnexpected,
        kind: "unexpected-status",
        detail: `expected ${spec.expect.status}${spec.expect.note ? ` (${spec.expect.note})` : ""}, got ${step.status}. response: ${step.responseSnippet.slice(0, 200)}`,
      });
    }
    if (step.replayedPayment && step.status >= 200 && step.status < 300) {
      anomalies.push({
        scenarioId: scenario.id,
        stepName: step.stepName,
        severity: "high",
        kind: "possible-double-settlement",
        detail: `replayed x402 payment header was accepted with ${step.status}; nonce reuse should be rejected`,
      });
    }
    if (step.latencyMs > LATENCY_THRESHOLD_MS) {
      anomalies.push({
        scenarioId: scenario.id,
        stepName: step.stepName,
        severity: "low",
        kind: "slow-response",
        detail: `${step.latencyMs}ms exceeds ${LATENCY_THRESHOLD_MS}ms threshold`,
      });
    }
    if (
      step.status >= 200 &&
      step.status < 300 &&
      /"error"|"revert"|"panic"/i.test(step.responseSnippet)
    ) {
      anomalies.push({
        scenarioId: scenario.id,
        stepName: step.stepName,
        severity: "medium",
        kind: "error-in-success-body",
        detail: `2xx response carries error marker: ${step.responseSnippet.slice(0, 200)}`,
      });
    }
  }
  return anomalies;
}

export async function runScenario(scenario: Scenario, client: FuzzClient): Promise<RunResult> {
  const startedAt = new Date().toISOString();
  const steps: StepResult[] = [];
  for (const step of scenario.steps) {
    steps.push(await client.runStep(step));
  }
  const finishedAt = new Date().toISOString();
  return {
    scenarioId: scenario.id,
    scenarioTitle: scenario.title,
    startedAt,
    finishedAt,
    steps,
    anomalies: detectAnomalies(scenario, steps),
  };
}
