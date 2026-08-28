import type { RunResult, Scenario, ScenarioPack } from "../types.js";
import { LlmOrchestrator } from "./llm.js";

export interface Orchestrator {
  planNext(pack: ScenarioPack, history: RunResult[]): Promise<Scenario[]>;
}

export class HeuristicOrchestrator implements Orchestrator {
  constructor(private maxReprobes = 2) {}

  async planNext(pack: ScenarioPack, history: RunResult[]): Promise<Scenario[]> {
    const byId = new Map(pack.scenarios.map((s) => [s.id, s]));
    const counts = new Map<string, number>();
    const planned: Scenario[] = [];
    for (const run of history) {
      if (run.anomalies.length === 0) continue;
      const count = (counts.get(run.scenarioId) ?? 0) + 1;
      counts.set(run.scenarioId, count);
      const scenario = byId.get(run.scenarioId);
      if (scenario && count <= this.maxReprobes) {
        planned.push(scenario);
      }
    }
    return planned;
  }
}

export function createOrchestrator(kind?: string): Orchestrator {
  const heuristic = new HeuristicOrchestrator();
  if (kind === "heuristic") return heuristic;
  const apiKey = process.env.FUZZBILL_LLM_API_KEY;
  if (!apiKey) return heuristic;
  return new LlmOrchestrator(
    {
      baseUrl: process.env.FUZZBILL_LLM_BASE_URL ?? "https://api.openai.com/v1",
      apiKey,
      model: process.env.FUZZBILL_LLM_MODEL ?? "gpt-4o-mini",
      maxSynthesized: 3,
    },
    fetch,
  );
}
