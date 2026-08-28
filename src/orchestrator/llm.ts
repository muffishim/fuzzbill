import type { RunResult, Scenario, ScenarioPack } from "../types.js";
import { parsePack } from "../config/loader.js";
import type { Orchestrator } from "./index.js";
import { HeuristicOrchestrator } from "./index.js";

export interface LlmConfig {
  baseUrl: string;
  apiKey: string;
  model: string;
  maxSynthesized?: number;
}

type FetchFn = typeof fetch;

const MUTATOR_IDS = [
  "payment-header-remove",
  "payment-header-corrupt",
  "x402-replay",
  "body-truncate",
  "body-field-drop",
  "body-amount-negative",
  "body-amount-max",
  "body-invalid-json",
];

function systemPrompt(): string {
  return [
    "You are a payment-protocol red-teamer extending an x402 fuzzing harness.",
    "Given anomalies observed so far, propose NEW probe scenarios as YAML.",
    'Respond with ONLY a YAML document shaped like: name: synthesized, version: "0.0.1", scenarios: [...]',
    "Each scenario: id (snake_case, unique, prefixed synth_), title, severityIfUnexpected (critical|high|medium|low|info), description, steps.",
    "Each step: name, method (GET|POST), path (/v1/infer or /v1/models), body (JSON object), pay (bool), mutations (list of {id}), expect: {status: <number or \"any\">}.",
    `Allowed mutator ids: ${MUTATOR_IDS.join(", ")}.`,
    "Propose at most 3 scenarios. Focus on the failure classes seen in the anomalies.",
  ].join("\n");
}

function userPrompt(anomalies: RunResult["anomalies"]): string {
  return JSON.stringify(anomalies, null, 2);
}

function stripFences(text: string): string {
  return text.replace(/^```(?:yaml)?\s*/m, "").replace(/```\s*$/m, "").trim();
}

export class LlmOrchestrator implements Orchestrator {
  private heuristic = new HeuristicOrchestrator();

  constructor(
    private config: LlmConfig,
    private fetchFn: FetchFn = fetch,
  ) {}

  async planNext(pack: ScenarioPack, history: RunResult[]): Promise<Scenario[]> {
    const base = await this.heuristic.planNext(pack, history);
    const anomalies = history.flatMap((r) => r.anomalies);
    if (anomalies.length === 0) return base;

    const existingIds = new Set([
      ...pack.scenarios.map((s) => s.id),
      ...base.map((s) => s.id),
    ]);

    let synthesized: Scenario[] = [];
    try {
      synthesized = await this.synthesize(anomalies);
    } catch {
      return base;
    }

    const fresh = synthesized.filter((s) => !existingIds.has(s.id));
    return [...base, ...fresh.slice(0, this.config.maxSynthesized ?? 3)];
  }

  private async synthesize(
    anomalies: RunResult["anomalies"],
  ): Promise<Scenario[]> {
    const res = await this.fetchFn(`${this.config.baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${this.config.apiKey}`,
      },
      body: JSON.stringify({
        model: this.config.model,
        temperature: 0.4,
        messages: [
          { role: "system", content: systemPrompt() },
          { role: "user", content: userPrompt(anomalies) },
        ],
      }),
      signal: AbortSignal.timeout(30000),
    });
    if (!res.ok) throw new Error(`llm request failed: ${res.status}`);
    const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    const content = data.choices?.[0]?.message?.content;
    if (!content) throw new Error("empty llm response");
    const pack = parsePack(stripFences(content));
    return pack.scenarios;
  }
}
