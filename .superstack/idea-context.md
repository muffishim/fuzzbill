# Idea Context — Fuzzbill (formerly Platypus)

phase: "idea"
completed_at: "2026-08-22"
renamed_from: "Platypus"
reference_doc: "paybox-reform.md"

## Chosen Idea

slug: fuzzbill-cpay-harness
name: Fuzzbill — the agent that breaks cPay
one_liner: An agent purpose-built to exercise, stress-test, and break cPay (Celo's per-request stablecoin payment service over x402) during the closed beta — sweeping the bug-bounty track with the 5 best reports, wrapped in contract-enforced authority so the chaos stays within budget, and every test run committed onchain as tamper-evident evidence.
why_crypto: (1) Same enforcement argument as the PayBox reform — the budget that bounds Fuzzbill's chaos lives in a contract, not a prompt. (2) Anchoring each test run's result hash onchain makes bug reports verifiable and dispute-proof: the cPay team can trust evidence nobody could have edited afterwards.
lineage: Applies the "Trustless Reform of Trusted Agent Infra" pattern (see paybox-reform.md): the QA/red-team angle replaces vendor-style 'trust our testing' with publicly verifiable test evidence.
original_framing: "Onchain financial agent using persistent, verifiable memory to understand financial intent and stay within granted authority."
framing_history: Platypus (memory+authority platform) -> autopay agent wedge -> Fuzzbill (cPay QA/red-team harness). Memory pillar survives as onchain test-run commitments; authority pillar survives as the budget vault.

## Validation

go_no_go: "go" (hackathon-scoped; demand caveat still applies post-hackathon)
confidence: 0.65

demand_signals:
  - "cPay closed beta explicitly recruiting outside testers; $250 earmarked for the 5 most valuable bug reports — a paid, scoped job posting"
  - "Celo hackathon budgets $5K for agents moving value over x402/stablecoins"
  - "MoonPay PayBox launch (Jul 2026) validates agent-payment infrastructure category"
  - "WEAK per rubric: ecosystem/prize-shaped signals only"

risks:
  - { category: market, description: "Track 5 ceiling is $250; must be paired with Tracks 3+4 from the same codebase", severity: medium }
  - { category: dependency, description: "Beta access granted after registration + opt-in; if access is late or throttled, breaking sessions compress into week 2", severity: high }
  - { category: technical, description: "Unknown cPay surface area until beta docs arrive; harness must be built config-driven, not hardcoded", severity: medium }
  - { category: competition, description: "MoonPay PayBox crowds generic 'agent vault' framing — irrelevant here; Fuzzbill competes on QA depth instead", severity: low }
  - { category: team, description: "Solo scope: harness + vault + evidence anchoring + review loop in ~3 weeks", severity: medium }

scores:
  founder_fit: 4  # shipped agents/AI; red-team/QA work suits an experienced builder
  mvp_speed: 4    # harness v0 shippable pre-registration
  distribution: 3 # no user acquisition needed — beta group IS the distribution
  market_pull: 2  # explicit paid request for exactly this work
  revenue: 1      # bounties only
  total: 14/25

## Track Strategy

primary:
  - "Track 5 cPay Beta ($250): goal is a CLEAN SWEEP — all 5 bug bounties. Register day one, opt into beta, join Friday calls, run structured breaking sessions weekly"
  - "Track 3 AskBots CLI ($500): review round 1 on honest v0 immediately after kickoff; fix everything into FIXLOG.md; round 2 before deadline. Scored on delta"
  - "Track 4 Judges' Favorite ($500): 'the agent that breaks cPay' + live demo of injection attempt blocked by the budget vault + tamper-evident bug evidence"
secondary:
  - "Track 1 Value Moved ($2K): real x402 payments flow through every test session — stay eligible, don't chase"
skip:
  - "Track 2 Real World Adoption ($1.75K): needs genuine end users; out of scope"

## MVP Checklist (~3 weeks)

  - "Config-driven cPay harness: scenario runner over x402 (happy path, malformed requests, replay attempts, retry storms, boundary amounts, concurrency, timeouts)"
  - "BudgetVault contract (Celo Alfajores): hard cap on Fuzzbill's spend during testing; revocable; emits authorization events"
  - "Evidence anchor: hash each test run (scenario + result + tx) and commit batch Merkle root onchain -> bug reports link to verifiable runs"
  - "Bug report pipeline: structured template (repro steps, tx hashes, expected vs actual, severity) -> markdown output per finding"
  - "FIXLOG.md maintained from AskBots round 1 onward (Track 3 delta evidence)"
  - "Demo script: grant budget -> Fuzzbill hammers cPay -> vault blocks an overspend attempt mid-demo -> pull up onchain-anchored bug evidence"

## GTM (post-hackathon, unresolved)

gtm: "Open question. If cPay team adopts/admires the harness, a paid QA/monitoring tier for x402 services is the natural follow-on ('Fuzzbill as a service' for any x402 endpoint, not just cPay). Do not build further without that conversation."

## Source Reports

source_reports:
  - "platypus-validation-20260822.html"
