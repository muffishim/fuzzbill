export type Severity = "critical" | "high" | "medium" | "low" | "info";

export interface MutationSpec {
  id: string;
  params?: Record<string, unknown>;
}

export interface ScenarioStep {
  name: string;
  method: string;
  path: string;
  body?: unknown;
  headers?: Record<string, string>;
  pay?: boolean;
  mutations?: MutationSpec[];
  expect: {
    status: number | "any";
    note?: string;
  };
}

export interface Scenario {
  id: string;
  title: string;
  severityIfUnexpected: Severity;
  description?: string;
  steps: ScenarioStep[];
}

export interface ScenarioPack {
  name: string;
  version: string;
  scenarios: Scenario[];
}

export interface StepResult {
  stepName: string;
  requestUrl: string;
  method: string;
  requestHeaders: Record<string, string>;
  requestBody?: string;
  status: number;
  responseSnippet: string;
  latencyMs: number;
  paymentHeaderSent: boolean;
  replayedPayment: boolean;
  mutatedBy: string[];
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
  steps: StepResult[];
  anomalies: Anomaly[];
}

export interface BatchInfo {
  batchId: string;
  createdAt: string;
  root: string;
  leaves: { runHash: string; scenarioId: string }[];
}

export interface Finding {
  id: string;
  scenarioId: string;
  severity: Severity;
  kind: string;
  title: string;
  detail: string;
  repro: string[];
  evidence: {
    runHash: string;
    batchId: string;
    batchRoot: string;
  };
}
