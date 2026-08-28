import { sha256Hex } from "../evidence/merkle.js";
import type { ScenarioStep, StepResult } from "../types.js";
import { applyMutations, type MutableRequest } from "../mutators/index.js";

export interface PaymentHeader {
  value: string;
  nonce: string;
}

export interface PaymentWallet {
  headerFor(request: { url: string; method: string; body?: string }): Promise<PaymentHeader>;
}

export class SimWallet implements PaymentWallet {
  private counter = 0;

  async headerFor(request: { url: string; method: string; body?: string }): Promise<PaymentHeader> {
    this.counter += 1;
    const nonce = `sim-${Date.now()}-${this.counter}`;
    const payload = {
      scheme: "exact",
      network: "celo-alfajores",
      payTo: "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
      maxAmountRequired: "10000",
      nonce,
      sig: sha256Hex(`${request.method}:${request.url}:${nonce}`),
    };
    return { value: Buffer.from(JSON.stringify(payload)).toString("base64url"), nonce };
  }
}

const FETCH_TIMEOUT_MS = 10000;

function redactHeaders(headers: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(headers)) {
    out[k] = /auth|cookie|token/i.test(k) ? "<redacted>" : v.slice(0, 120);
  }
  return out;
}

async function doFetch(
  url: string,
  method: string,
  headers: Record<string, string>,
  body?: string,
): Promise<{ status: number; text: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      method,
      headers,
      body: method === "GET" || method === "HEAD" ? undefined : body,
      signal: controller.signal,
    });
    const text = await res.text();
    return { status: res.status, text };
  } finally {
    clearTimeout(timer);
  }
}

export class FuzzClient {
  private lastPayment: PaymentHeader | null = null;

  constructor(
    private target: string,
    private wallet: PaymentWallet = new SimWallet(),
    private record: (r: StepResult) => void = () => {},
  ) {}

  async runStep(step: ScenarioStep): Promise<StepResult> {
    const url = new URL(step.path, this.target.endsWith("/") ? this.target : this.target + "/").toString();
    let body = step.body === undefined ? undefined : JSON.stringify(step.body);
    const headers: Record<string, string> = {
      "content-type": "application/json",
      ...(step.headers ?? {}),
    };

    const mutationIds = (step.mutations ?? []).map((m) => m.id);
    const wantsReplay = mutationIds.includes("x402-replay");
    const removesPayment = mutationIds.includes("payment-header-remove");
    let paymentSent = false;
    let replayed = false;

    if ((step.pay ?? true) && !removesPayment) {
      if (wantsReplay && this.lastPayment) {
        headers["x-payment"] = this.lastPayment.value;
        paymentSent = true;
        replayed = true;
      } else {
        const h = await this.wallet.headerFor({ url, method: step.method, body });
        headers["x-payment"] = h.value;
        this.lastPayment = h;
        paymentSent = true;
      }
    }

    const req: MutableRequest = { url, method: step.method, headers, body };
    const mutatedBy = applyMutations(req, step.mutations);

    const started = Date.now();
    let status = 0;
    let text = "";
    try {
      const first = await doFetch(req.url, req.method, req.headers, req.body);
      if (first.status === 402 && paymentSent && !replayed && (step.pay ?? true)) {
        const challenge = safeParseAccepts(first.text);
        if (challenge) {
          const h = await this.wallet.headerFor({ url: req.url, method: req.method, body: req.body });
          req.headers["x-payment"] = h.value;
          this.lastPayment = h;
          const second = await doFetch(req.url, req.method, req.headers, req.body);
          status = second.status;
          text = second.text;
        } else {
          status = first.status;
          text = first.text;
        }
      } else {
        status = first.status;
        text = first.text;
      }
    } catch (err) {
      status = 0;
      text = err instanceof Error ? `network-error: ${err.message}` : "network-error";
    }
    const latencyMs = Date.now() - started;

    const result: StepResult = {
      stepName: step.name,
      requestUrl: req.url,
      method: req.method,
      requestHeaders: redactHeaders(req.headers),
      requestBody: req.body?.slice(0, 2000),
      status,
      responseSnippet: text.slice(0, 500),
      latencyMs,
      paymentHeaderSent: paymentSent,
      replayedPayment: replayed,
      mutatedBy,
    };
    this.record(result);
    return result;
  }
}

function safeParseAccepts(text: string): boolean {
  try {
    const parsed = JSON.parse(text) as { accepts?: unknown };
    return Array.isArray(parsed.accepts) && parsed.accepts.length > 0;
  } catch {
    return false;
  }
}
