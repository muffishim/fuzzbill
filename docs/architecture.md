# Fuzzbill Architecture

## Components

```
┌─────────────────────────────────────────────────────────────┐
│                        CLI (src/cli.ts)                     │
│        run · report · anchor                                │
└───────┬───────────────────────────────────┬─────────────────┘
        │                                   │
┌───────▼──────────┐              ┌─────────▼──────────┐
│ Orchestrator     │              │ Report generator   │
│ (heuristic now,  │              │ findings → markdown│
│ LLM later)       │              │ + repro commands   │
└───────┬──────────┘              └─────────▲──────────┘
        │ picks scenarios                   │ consumes
┌───────▼──────────┐              ┌─────────┴──────────┐
│ Runner           │              │ Evidence store     │
│ executes steps   │              │ runHash → Merkle   │
│ detects anomalies│              │ root → (onchain)   │
└───────┬──────────┘              └────────────────────┘
        │
┌───────▼──────────┐     ┌───────────────────────────┐
│ FuzzClient       │────▶│ Target: cPay (beta) or    │
│ x402 + mutators  │◀────│ mock-x402 (dev)           │
└───────┬──────────┘     └───────────────────────────┘
        │ spends within
┌───────▼──────────┐
│ BudgetVault      │  onchain caps: per-tx, daily,
│ (Celo Alfajores) │  expiry, recipient allowlist
└──────────────────┘
```

## Data flow

1. **Scenario pack** (`scenarios/*.yaml`) declares steps: method, path, body, payment
   on/off, mutators to apply, and expected outcome.
2. **Runner** executes each step through **FuzzClient**, which attaches an x402 payment
   header (from a pluggable `PaymentWallet`), applies mutators, handles 402
   challenge/response, records request/response/latency into a `StepResult`.
3. **Anomaly detectors** (rules today, LLM-assisted later) compare outcomes to expectations
   and emit `Anomaly` objects with severities.
4. **Evidence store** hashes each `RunResult` canonically (sorted-key JSON → SHA-256),
   builds a Merkle tree per session batch, and persists `{batchId, root, leaves}` to
   `.evidence/`. Post-kickoff, roots are committed onchain (Alfajores) making reports
   tamper-evident end-to-end.
5. **Report generator** turns anomalies into ranked findings (`FZB-001…`) with one-command
   repro instructions referencing the scenario id and batch root.

## Threat model (why the vault exists)

- Compromised/hallucinating orchestrator → bounded by `BudgetVault` caps + allowlist
  (consensus-enforced; the agent holds no keys beyond the authorized role).
- Tampered bug reports → run hashes + Merkle root anchored onchain before submission;
  anyone can recompute leaves from `.runs/` artifacts.
- Runaway spend during fuzzing → per-tx and daily caps, revocable at any time by the owner.

## Extension points (for cPay integration week)

- `PaymentWallet` interface — swap `SimWallet` for a real viem-backed signer paying cUSD/USDT.
- Target URL — config/env only; scenario packs stay unchanged.
- `OnchainAnchor` interface — implement with viem once the vault/evidence contract is deployed.
- `Orchestrator` interface — plug an LLM provider to synthesize new scenarios from anomalies.
