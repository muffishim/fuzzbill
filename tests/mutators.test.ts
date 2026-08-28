import { describe, expect, it } from "vitest";
import { applyMutations, type MutableRequest } from "../src/mutators/index.js";

function makeReq(): MutableRequest {
  return {
    url: "http://localhost:8787/v1/infer",
    method: "POST",
    headers: { "content-type": "application/json", "x-payment": "abc" },
    body: JSON.stringify({ prompt: "hi", amount: 10 }),
  };
}

describe("applyMutations", () => {
  it("payment-header-remove strips payment", () => {
    const req = makeReq();
    applyMutations(req, [{ id: "payment-header-remove" }]);
    expect(req.headers["x-payment"]).toBeUndefined();
  });

  it("payment-header-corrupt replaces header with garbage payload", () => {
    const req = makeReq();
    applyMutations(req, [{ id: "payment-header-corrupt" }]);
    const decoded = JSON.parse(Buffer.from(req.headers["x-payment"], "base64url").toString());
    expect(decoded.corrupted).toBe(true);
  });

  it("body-truncate cuts body to n bytes", () => {
    const req = makeReq();
    applyMutations(req, [{ id: "body-truncate", params: { bytes: 5 } }]);
    expect(req.body?.length).toBe(5);
  });

  it("body-field-drop removes a top-level field", () => {
    const req = makeReq();
    applyMutations(req, [{ id: "body-field-drop", params: { field: "prompt" } }]);
    expect(JSON.parse(req.body!).prompt).toBeUndefined();
  });

  it("body-amount-negative negates amount", () => {
    const req = makeReq();
    applyMutations(req, [{ id: "body-amount-negative" }]);
    expect(JSON.parse(req.body!).amount).toBe(-1);
  });

  it("body-amount-max pushes amount to max safe integer", () => {
    const req = makeReq();
    applyMutations(req, [{ id: "body-amount-max" }]);
    expect(JSON.parse(req.body!).amount).toBe(Number.MAX_SAFE_INTEGER);
  });

  it("body-invalid-json appends garbage", () => {
    const req = makeReq();
    applyMutations(req, [{ id: "body-invalid-json" }]);
    expect(() => JSON.parse(req.body!)).toThrow();
  });

  it("throws on unknown mutator id", () => {
    expect(() => applyMutations(makeReq(), [{ id: "does-not-exist" }])).toThrow(/unknown mutator/);
  });
});
