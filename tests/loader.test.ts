import { describe, expect, it } from "vitest";
import { parsePack } from "../src/config/loader.js";

const validPack = `
name: test-pack
version: "1.0"
scenarios:
  - id: s1
    title: Scenario one
    severityIfUnexpected: high
    steps:
      - name: step-a
        method: POST
        path: /v1/infer
        body:
          amount: 10
        mutations:
          - id: x402-replay
        expect:
          status: 409
          note: must reject replay
`;

describe("parsePack", () => {
  it("parses a valid pack", () => {
    const pack = parsePack(validPack);
    expect(pack.name).toBe("test-pack");
    expect(pack.scenarios).toHaveLength(1);
    expect(pack.scenarios[0].steps[0].expect.status).toBe(409);
  });

  it("rejects missing steps", () => {
    const broken = `
name: bad
version: "1.0"
scenarios:
  - id: s1
    title: no steps
    severityIfUnexpected: low
`;
    expect(() => parsePack(broken)).toThrow(/invalid scenario pack/);
  });

  it("rejects invalid severity", () => {
    const broken = `
name: bad
version: "1.0"
scenarios:
  - id: s1
    title: bad severity
    severityIfUnexpected: catastrophic
    steps:
      - name: a
        method: GET
        path: /
        expect:
          status: 200
`;
    expect(() => parsePack(broken)).toThrow(/invalid scenario pack/);
  });

  it("rejects unknown mutator shape at schema level", () => {
    const broken = `
name: bad
version: "1.0"
scenarios:
  - id: s1
    title: bad mutation
    severityIfUnexpected: low
    steps:
      - name: a
        method: GET
        path: /
        mutations:
          - params: {}
        expect:
          status: 200
`;
    expect(() => parsePack(broken)).toThrow(/invalid scenario pack/);
  });
});
