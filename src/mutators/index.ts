import type { MutationSpec } from "../types.js";

export interface MutableRequest {
  url: string;
  method: string;
  headers: Record<string, string>;
  body?: string;
}

export interface MutatorContext {
  params: Record<string, unknown>;
}

export type Mutator = (req: MutableRequest, ctx: MutatorContext) => void;

const AMOUNT_KEYS = ["amount", "value", "maxAmountRequired", "tokens", "amountRequired"];

function mutateBody(req: MutableRequest, fn: (parsed: Record<string, unknown>) => void): void {
  if (req.body === undefined) return;
  try {
    const parsed = JSON.parse(req.body) as Record<string, unknown>;
    fn(parsed);
    req.body = JSON.stringify(parsed);
  } catch {
    req.body = req.body;
  }
}

function firstAmountKey(parsed: Record<string, unknown>): string | null {
  for (const key of Object.keys(parsed)) {
    if (AMOUNT_KEYS.includes(key) && typeof parsed[key] === "number") return key;
  }
  for (const key of Object.keys(parsed)) {
    const v = parsed[key];
    if (v && typeof v === "object" && !Array.isArray(v)) {
      const nested = firstAmountKey(v as Record<string, unknown>);
      if (nested) return nested;
    }
  }
  return null;
}

function setAmountDeep(parsed: Record<string, unknown>, key: string, value: unknown): void {
  for (const k of Object.keys(parsed)) {
    if (k === key) {
      parsed[k] = value;
      return;
    }
    const v = parsed[k];
    if (v && typeof v === "object" && !Array.isArray(v)) {
      setAmountDeep(v as Record<string, unknown>, key, value);
    }
  }
}

export const mutators: Record<string, Mutator> = {
  "payment-header-remove": (req) => {
    delete req.headers["x-payment"];
  },
  "payment-header-corrupt": (req) => {
    req.headers["x-payment"] = Buffer.from(
      JSON.stringify({ scheme: "exact", corrupted: true, sig: "0xdeadbeef" }),
    ).toString("base64url");
  },
  "x402-replay": () => {},
  "body-truncate": (req, ctx) => {
    const bytes = typeof ctx.params.bytes === "number" ? ctx.params.bytes : 16;
    if (req.body !== undefined) {
      req.body = req.body.slice(0, bytes);
    }
  },
  "body-field-drop": (req, ctx) => {
    const field = typeof ctx.params.field === "string" ? ctx.params.field : null;
    mutateBody(req, (parsed) => {
      if (field && field in parsed) {
        delete parsed[field];
      }
    });
  },
  "body-amount-negative": (req) => {
    mutateBody(req, (parsed) => {
      const key = firstAmountKey(parsed);
      if (key) setAmountDeep(parsed, key, -1);
    });
  },
  "body-amount-max": (req) => {
    mutateBody(req, (parsed) => {
      const key = firstAmountKey(parsed);
      if (key) setAmountDeep(parsed, key, Number.MAX_SAFE_INTEGER);
    });
  },
  "body-invalid-json": (req) => {
    if (req.body !== undefined) {
      req.body = req.body + "{{{";
    }
  },
};

export function applyMutations(req: MutableRequest, specs: MutationSpec[] | undefined): string[] {
  const applied: string[] = [];
  for (const spec of specs ?? []) {
    const mutator = mutators[spec.id];
    if (!mutator) {
      throw new Error(`unknown mutator: ${spec.id}`);
    }
    mutator(req, { params: spec.params ?? {} });
    applied.push(spec.id);
  }
  return applied;
}
