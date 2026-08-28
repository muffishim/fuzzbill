import { createServer } from "node:http";

const PORT = Number(process.env.PORT ?? 8787);
const QUIRKS = {
  acceptAnySignature: process.env.QUIRK_SIGNATURE !== "off",
  acceptReplay: process.env.QUIRK_REPLAY !== "off",
  acceptNegative: process.env.QUIRK_NEGATIVE !== "off",
  acceptOverspend: process.env.QUIRK_OVERSPEND !== "off",
};
const FAULT_RATE = Number(process.env.FAULT_RATE ?? "0");
const MAX_AMOUNT = 10000;

const seenNonces = new Map<string, number>();

function decodePayment(value: string): Record<string, unknown> | null {
  try {
    return JSON.parse(Buffer.from(value, "base64url").toString("utf8")) as Record<string, unknown>;
  } catch {
    return null;
  }
}

function send(res: import("node:http").ServerResponse, status: number, payload: unknown): void {
  const body = JSON.stringify(payload);
  res.writeHead(status, { "content-type": "application/json" });
  res.end(body);
}

const server = createServer((req, res) => {
  const url = new URL(req.url ?? "/", `http://localhost:${PORT}`);

  if (url.pathname === "/healthz") {
    send(res, 200, { ok: true, quirks: QUIRKS, faultRate: FAULT_RATE });
    return;
  }

  if (url.pathname === "/v1/models" && req.method === "GET") {
    send(res, 200, { models: ["mock-1", "mock-2"] });
    return;
  }

  if (url.pathname === "/v1/infer" && req.method === "POST") {
    let raw = "";
    req.on("data", (chunk: Buffer) => {
      raw += chunk.toString();
    });
    req.on("end", () => {
      const paymentHeader = req.headers["x-payment"];
      if (typeof paymentHeader !== "string") {
        send(res, 402, {
          error: "payment required",
          accepts: [
            {
              scheme: "exact",
              network: "celo-alfajores",
              maxAmountRequired: String(MAX_AMOUNT),
              payTo: "0x70997970C51812dc3A010C7d01b50e0d17dc79C8",
              resource: url.toString(),
            },
          ],
        });
        return;
      }

      const payment = decodePayment(paymentHeader);
      if (!payment) {
        send(res, 402, { error: "unparseable payment header" });
        return;
      }
      if (!QUIRKS.acceptAnySignature && !/^[a-f0-9]{64}$/.test(String(payment.sig ?? ""))) {
        send(res, 402, { error: "invalid signature" });
        return;
      }

      const nonce = String(payment.nonce ?? "");
      const count = (seenNonces.get(nonce) ?? 0) + 1;
      seenNonces.set(nonce, count);
      if (count > 1 && !QUIRKS.acceptReplay) {
        send(res, 409, { error: "nonce replayed", nonce });
        return;
      }

      let body: Record<string, unknown> = {};
      try {
        body = JSON.parse(raw || "{}") as Record<string, unknown>;
      } catch {
        send(res, 400, { error: "malformed json body" });
        return;
      }

      const amount = Number(body.amount ?? body.value ?? NaN);
      if (Number.isFinite(amount) && amount < 0 && !QUIRKS.acceptNegative) {
        send(res, 400, { error: "negative amount rejected" });
        return;
      }
      if (Number.isFinite(amount) && amount > MAX_AMOUNT && !QUIRKS.acceptOverspend) {
        send(res, 402, { error: "amount exceeds payment authorization", maxAmountRequired: MAX_AMOUNT });
        return;
      }

      if (FAULT_RATE > 0 && Math.random() < FAULT_RATE) {
        send(res, 500, { error: "internal error (injected fault)" });
        return;
      }

      send(res, 200, {
        ok: true,
        model: "mock-1",
        nonce,
        paymentCount: count,
        echo: { amount: Number.isFinite(amount) ? amount : null, prompt: body.prompt ?? null },
      });
    });
    return;
  }

  send(res, 404, { error: "not found" });
});

server.listen(PORT, () => {
  console.log(`mock x402 server on http://localhost:${PORT}`);
  console.log(`quirks: ${JSON.stringify(QUIRKS)} fault_rate=${FAULT_RATE}`);
});
