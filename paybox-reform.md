# PayBox → Platypus: Concept Doc & Reform Pattern

> **Purpose:** Standalone reference document. Captures what MoonPay's PayBox did, the gap
> we spotted, and the reform pattern we derived from it. Written to be reusable — lift any
> section into a future project without needing this hackathon's context.

---

## Part 1 — What MoonPay PayBox Did (facts)

Launched **July 2026** by MoonPay. Marketed as *"the first payment vault built for AI."*

| Aspect | Detail |
|---|---|
| Product | Credential + payment vault for AI agents (`paybox.sh`) |
| What's stored | Cards, wallets, secrets — stored once, reused by agents |
| Integration | Connectors for **Claude** and **ChatGPT**; agents pay/sign/act without leaving the conversation |
| Key security | Keys split via **MPC + TEEs** — "a key only you control," MoonPay never holds the full key |
| Scope | Agent transacts "on the open internet" — consumer AI shopping, trading, bridging (Solana + EVM) |
| Enforcement | Spending **rules/policies** the user sets, enforced inside MoonPay's stack |
| Positioning | "Turns prompts into payments" — targets non-technical consumers |

Sources: moonpay.com/newsroom/moonpay-paybox · paybox.sh · PR Newswire (Jul 29, 2026) · Fortune (Jul 23, 2026)

---

## Part 2 — The Gap We Spotted

PayBox validates that "agents need scoped payment authority" is a real, funded problem.
But its architecture has three structural properties:

1. **Trusted enforcement.** Spending limits are policies executed inside MoonPay's
   proprietary stack. The user must trust MoonPay's MPC/TEE implementation, its policy
   engine, and its honesty. Nothing is publicly verifiable — you audit a vendor, not a contract.
2. **No memory.** The agent is stateless between sessions. It doesn't learn payees,
   patterns, or intent; there's no auditable record of *what the agent knew when it acted*.
3. **Fiat-first, chain-agnostic.** Cards and wallets bolted onto chat apps — not native to
   programmable stablecoin rails (x402-style per-request settlement).

---

## Part 3 — The Reform (the Platypus pattern)

> **One-liner:** A financial agent whose authority is enforced by a public smart contract —
> not a vendor's enclave — with every memory update committed onchain, so even a fully
> hijacked agent cannot exceed what its user authorized.

### Three pillars

**1. Contract-enforced authority (the core reform)**
- User deposits funds / sets allowance into an `AuthorityVault` contract
- Grants: recipient allowlist, per-tx cap, daily cap, frequency, expiry — all revocable
- The LLM **proposes**, the contract **disposes** — the agent never holds keys directly
- Guarantee: prompt injection, jailbreak, or model failure cannot move funds past limits,
  because enforcement is consensus, not a policy engine

**2. Verifiable memory (the differentiator PayBox lacks)**
- Agent memory (payees, amounts, patterns, decisions) is Merkle-hashed and anchored onchain
- Produces an audit trail: *here is proof of what the agent knew at the moment it acted*
- Enables dispute resolution and post-hoc verification without trusting the agent's logs

**3. Native stablecoin rails**
- Payments settle per-request in stablecoins over x402-style protocols
- No cards, no fiat bridge, no chat-app connector dependency

### The pitch line

> *"MoonPay asks you to trust the enclave. We ask you to read the contract."*

### Why crypto is necessary (necessity test)

Remove the blockchain and "authority" degrades to a suggestion: prompt-level guardrails die
to prompt injection, SDK-level limits are bypassed by the agent itself. Only a smart contract
guarantee survives a hijacked LLM. The chain isn't decoration — it's the enforcement point.

---

## Part 4 — The Reusable Pattern (for generating other ideas)

**Pattern name: *Trustless Reform of Trusted Agent Infra***

> Take any product where an AI agent acts under user-granted rules, and enforcement lives in
> **trusted infrastructure** (vendor enclave, MPC provider, policy engine, SaaS API).
> Re-implement enforcement as a **public smart contract**, and add **onchain commitments of
> the agent's state** (memory, intent, decisions) for auditability.

**Checklist to generate a variant:**
1. Find an agent product with rules/limits/policies enforced offchain or by a vendor
2. Ask: "What exactly would a hijacked agent be able to do?" — that's the attack surface
3. Move the *binding* constraints into a contract the agent cannot bypass
4. Commit the agent's decision-state onchain (hashes, not PII)
5. Ask: "Who needs to verify what the agent did, and why?" — that's your audit user

---

## Part 5 — Variant Seeds (candidates for a future build)

| Variant | Trusted-infra target | Trustless reform |
|---|---|---|
| **Payroll/disbursement agent** | SaaS payroll APIs with admin panels | Vault releases salary streams within voter/board-granted caps; every run committed onchain |
| **DAO treasury agent** | Gnosis Safe modules + offchain bots | Agent spends within delegate-approved envelopes; memory of proposals/actions Merkle-anchored |
| **Agent-to-agent commerce escrow** | Centralized agent marketplaces | Two agents trade via contract escrow with committed intent records — disputes resolvable from chain state |
| **Subscription billing agent** | Stripe billing + stored cards | Agent renews services within budget from a stablecoin vault; renewal history committed onchain |
| **DeFi autopilot agent** | Yield platforms with offchain risk engines | Agent rebalances within onchain risk caps (max slippage, max exposure); every decision hash anchored |

---

## Status

- [x] Pattern documented (this file)
- [x] Applied to hackathon build as **Fuzzbill** (cPay QA harness) → see `.superstack/idea-context.md`
- [ ] Variant selected for future build → *open*
