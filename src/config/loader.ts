import { readFileSync } from "node:fs";
import { parse } from "yaml";
import { z } from "zod";
import type { ScenarioPack } from "../types.js";

const mutationSchema = z.object({
  id: z.string().min(1),
  params: z.record(z.unknown()).optional(),
});

const stepSchema = z.object({
  name: z.string().min(1),
  method: z.string().min(1),
  path: z.string().min(1),
  body: z.unknown().optional(),
  headers: z.record(z.string()).optional(),
  pay: z.boolean().optional(),
  mutations: z.array(mutationSchema).optional(),
  expect: z.object({
    status: z.union([z.number(), z.literal("any")]),
    note: z.string().optional(),
  }),
});

const scenarioSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  severityIfUnexpected: z.enum(["critical", "high", "medium", "low", "info"]),
  description: z.string().optional(),
  steps: z.array(stepSchema).min(1),
});

const packSchema = z.object({
  name: z.string().min(1),
  version: z.string().min(1),
  scenarios: z.array(scenarioSchema).min(1),
});

export function parsePack(raw: string): ScenarioPack {
  const parsed = packSchema.safeParse(parse(raw));
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
    throw new Error(`invalid scenario pack: ${issues}`);
  }
  return parsed.data as ScenarioPack;
}

export function loadPack(path: string): ScenarioPack {
  return parsePack(readFileSync(path, "utf8"));
}
