# Fuzzbill Brand

## Direction

Monochrome QA-instrument aesthetic with Celo accent hints. The product looks like
lab equipment: black, white, precise. Celo's signature yellow appears only where
attention should go.

## Palette

| Token | Value | Usage |
|---|---|---|
| `bg` | `#0A0A0A` | App background (near-black) |
| `surface` | `#141414` | Cards, panels |
| `line` | `#262626` | Borders, dividers |
| `text` | `#FAFAFA` | Primary text |
| `text-dim` | `#8A8A8A` | Secondary text |
| `accent` | `#FCFF52` | **Celo yellow** — CTAs, live status, findings, pass/fail highlights only |

Rules:
- Accent is scarce. If more than ~5% of a view is yellow, it's wrong.
- No other hues. Severity levels use accent intensity + weight, not color
  (e.g., filled vs outlined badges); optionally one desaturated red `#FF5C5C`
  strictly for critical fund-loss findings.
- Light mode optional later: invert (`#FFFFFF` bg, `#0A0A0A` text), same accent.

## Typography

Follows **Vercel's** type system (chosen over Notion's — Notion is warm/editorial,
Vercel is precise/instrumental, which matches a black-and-white QA tool):

- **Primary:** Geist Sans (headings + UI) — neutral geometric sans, tight tracking
- **Data/mono:** Geist Mono — tx hashes, payloads, repro steps, run logs
- Hierarchy rules:
  - Section labels: 11–12px UPPERCASE, letter-spacing ~0.08em, `text-dim`
  - Body/UI text: 14px / 1.5
  - Page titles: 24–32px semibold, tracking -0.02em
  - Big numbers (runs executed, findings count): large Geist Mono with tabular figures
  - Code/evidence blocks always mono on `surface`, never proportional font

## Voice

Terse, technical, confident. Lab-report tone, no hype.
"Run 042 · replay scenario · REVERTED · anchored" — not "Oops! Something went wrong."
