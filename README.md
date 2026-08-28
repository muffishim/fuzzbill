# Fuzzbill

> The agent that breaks cPay. An x402 red-team harness with contract-bounded budgets and
> onchain-anchored evidence.

Fuzzbill exercises [cPay](https://celo.org) — Celo's per-request stablecoin payment service
over x402 — with adversarial and edge-case traffic, then produces evidence-backed bug
reports. Every run is hashed into a Merkle batch; every batch root is anchored onchain.
Bug reports you can verify, not just read.

Built for the Celo **Agents at Work** hackathon (Aug 28 – Sep 2026).

| Track | Play |
|---|---|
| 5 — cPay Beta Feedback | Primary: sweep the bug bounties with instrumented reports |
| 3 — AskBots CLI Growth | Two review rounds; delta tracked in [FIXLOG.md](FIXLOG.md) |
| 4 — Judges' Favorite | Live injection demo blocked by `BudgetVault`; tamper-evident evidence |
| 1 — Value Moved | Real x402 payments flow through every session |

## Architecture

See [docs/architecture.md](docs/architecture.md). Short version:

- **Scenario engine** — declarative YAML packs (`scenarios/`)
- **FuzzClient** — x402 payment flow + mutation hooks (replay, corrupt signatures,
  negative/overspend amounts, malformed bodies)
- **Orchestrator** — heuristic now, LLM-assisted scenario synthesis later
- **BudgetVault** (Solidity/Celo) — the agent's spend is capped by contract, not prompt
- **Evidence pipeline** — canonical JSON → SHA-256 → Merkle root → onchain anchor

## Quickstart

```bash
npm install

# terminal 1: mock cPay server (dev target until beta access)
npm run mock

# terminal 2: run the basic pack against it, then generate a report
npm run demo

# unit tests + typecheck
npm test
npm run typecheck
```

Reports land in `reports/`, raw runs + Merkle batches in `.evidence/`.

## Dashboard

```bash
cd ui && npm install
npm run dev        # http://localhost:3100
```

Reads `.evidence/` from the repo root — every session run via the CLI (or the
**Run session** button on the page) shows up as ranked findings, stats, and
run hashes. Black/white + Celo yellow, Geist type (see `brand.md`).

## Contracts

`contracts/` is a Foundry project (`BudgetVault.sol`). Requires
[Foundry](https://getfoundry.sh):

```bash
curl -L https://foundry.paradigm.xyz | bash && foundryup   # or: irm https://foundry.paradigm.xyz | iex (Windows)
cd contracts
forge install foundry-rs/forge-std openzeppelin/openzeppelin-contracts
forge test
```

Deploy to Alfajores:

```bash
forge script script/Deploy.s.sol --rpc-url alfajores --broadcast
```

## Status

Pre-kickoff scaffold (v0.1.0). Deliberately early — AskBots round 1 reviews this state.

- [x] Scenario engine + mutators + runner + anomaly detection
- [x] Mock x402 server with injectable quirks/faults
- [x] BudgetVault contract + Foundry tests
- [x] Evidence hashing/Merkle batches (+ file anchor)
- [x] `EvidenceAnchor.sol` — onchain batch-root commitments + viem `ViemAnchor` (`ANCHOR_PRIVATE_KEY` + `ANCHOR_CONTRACT_ADDRESS`)
- [x] LLM orchestrator — synthesizes new probes from anomalies (set `FUZZBILL_LLM_API_KEY`, optional `FUZZBILL_LLM_BASE_URL` / `FUZZBILL_LLM_MODEL`; heuristic fallback)
- [x] CI: forge build/test + harness typecheck/test + ui build
- [ ] Real cPay integration (post-registration)
- [ ] Deploy contracts to Alfajores (`contracts/script/Deploy.s.sol`)
