import { RunButton } from "./RunButton";
import {
  computeFindings,
  latestBatchId,
  loadBatch,
  loadRuns,
  shortHash,
  type Finding,
  type Severity,
} from "@/lib/evidence";

export const dynamic = "force-dynamic";

const SEVERITY_ORDER: Severity[] = ["critical", "high", "medium", "low", "info"];

function SeverityBadge({ severity }: { severity: Severity }) {
  if (severity === "critical" || severity === "high") {
    return (
      <span className="inline-block min-w-20 bg-accent px-2 py-0.5 text-center font-mono text-[11px] font-medium tracking-widest text-bg uppercase">
        {severity}
      </span>
    );
  }
  return (
    <span
      className={`inline-block min-w-20 border px-2 py-0.5 text-center font-mono text-[11px] tracking-widest uppercase ${
        severity === "medium" ? "border-accent text-accent" : "border-line text-dim"
      }`}
    >
      {severity}
    </span>
  );
}

function Stat({ value, label, accent = false }: { value: number | string; label: string; accent?: boolean }) {
  return (
    <div className="border border-line px-5 py-4">
      <div
        className={`font-mono text-3xl tabular-nums ${accent ? "text-accent" : "text-ink"}`}
      >
        {value}
      </div>
      <div className="mt-1 font-mono text-[11px] tracking-widest text-dim uppercase">{label}</div>
    </div>
  );
}

function EmptyState() {
  return (
    <section className="rise border border-line p-8">
      <h2 className="font-mono text-sm tracking-widest text-accent uppercase">No sessions yet</h2>
      <p className="mt-3 max-w-lg text-sm leading-relaxed text-dim">
        Fuzzbill has not run against anything. Start the mock cPay server, fire the first
        session, and findings will land here with onchain-anchorable evidence.
      </p>
      <pre className="mt-5 overflow-x-auto border border-line bg-surface p-4 font-mono text-xs leading-relaxed text-ink">
        <code>{`npm install\nnpm run mock\nnpm run demo`}</code>
      </pre>
    </section>
  );
}

function Findings({ findings }: { findings: Finding[] }) {
  return (
    <section aria-labelledby="findings-heading" className="rise rise-1">
      <h2 id="findings-heading" className="font-mono text-xs tracking-widest text-dim uppercase">
        Findings — {findings.length}
      </h2>
      <ul className="mt-4 flex flex-col gap-3">
        {findings.map((f) => (
          <li key={f.id} className="border border-line bg-surface p-5">
            <div className="flex flex-wrap items-center gap-3">
              <span className="font-mono text-sm text-dim tabular-nums">{f.id}</span>
              <SeverityBadge severity={f.severity} />
              <span className="font-medium">{f.kind}</span>
              <span className="text-sm text-dim">{f.scenarioId}</span>
            </div>
            <p className="mt-3 font-mono text-xs leading-relaxed break-words text-dim">{f.detail}</p>
            <p className="mt-3 font-mono text-[11px] text-dim">
              evidence: run{" "}
              <span className="text-accent">{shortHash(f.evidence.runHash)}</span> · batch{" "}
              <span className="text-accent">{shortHash(f.evidence.batchRoot)}</span>
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}

function RunsTable({
  runs,
}: {
  runs: { runHash: string; run: { scenarioId: string; scenarioTitle: string; anomalies: unknown[] } }[];
}) {
  return (
    <section aria-labelledby="runs-heading" className="rise rise-2">
      <h2 id="runs-heading" className="font-mono text-xs tracking-widest text-dim uppercase">
        Runs
      </h2>
      <table className="mt-4 w-full border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-line font-mono text-[11px] tracking-widest text-dim uppercase">
            <th scope="col" className="py-2 pr-4">Scenario</th>
            <th scope="col" className="py-2 pr-4">Title</th>
            <th scope="col" className="py-2 pr-4 text-right">Anomalies</th>
            <th scope="col" className="py-2 text-right">Run hash</th>
          </tr>
        </thead>
        <tbody>
          {runs.map(({ runHash, run }) => (
            <tr key={runHash} className="border-b border-line/50">
              <td className="py-2 pr-4 font-mono text-xs">{run.scenarioId}</td>
              <td className="py-2 pr-4 text-dim">{run.scenarioTitle}</td>
              <td
                className={`py-2 pr-4 text-right font-mono tabular-nums ${
                  run.anomalies.length > 0 ? "text-accent" : "text-dim"
                }`}
              >
                {run.anomalies.length}
              </td>
              <td className="py-2 text-right font-mono text-xs text-dim">{shortHash(runHash)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

export default function Dashboard() {
  const batchId = latestBatchId();
  const batch = batchId ? loadBatch(batchId) : null;
  const runs = batchId ? loadRuns(batchId) : [];
  const findings = batch && runs.length > 0 ? computeFindings(runs, batch) : [];

  const bySeverity = Object.fromEntries(
    SEVERITY_ORDER.map((s) => [s, findings.filter((f) => f.severity === s).length]),
  ) as Record<Severity, number>;

  return (
    <main className="mx-auto max-w-5xl px-6 py-12 md:py-16">
      <header className="rise flex flex-col gap-6">
        <div className="flex flex-wrap items-baseline justify-between gap-4">
          <div>
            <h1 className="font-mono text-2xl font-bold tracking-tight md:text-3xl">
              FUZZBILL<span className="text-accent">_</span>
            </h1>
            <p className="mt-1 text-sm text-dim">The agent that breaks cPay.</p>
          </div>
          {batch && (
            <p className="font-mono text-xs text-dim">
              latest batch <span className="text-ink">{batch.batchId}</span> · root{" "}
              <span className="text-accent">{shortHash(batch.root)}</span>
            </p>
          )}
        </div>
        <RunButton />
      </header>

      {!batch ? (
        <div className="mt-12">
          <EmptyState />
        </div>
      ) : (
        <>
          <section aria-label="Session statistics" className="rise mt-10 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <Stat value={batch.leaves.length} label="runs" />
            <Stat value={findings.length} label="findings" accent={findings.length > 0} />
            <Stat value={bySeverity.critical} label="critical" accent={bySeverity.critical > 0} />
            <Stat value={bySeverity.high} label="high" />
            <Stat value={bySeverity.medium} label="medium" />
            <Stat value={bySeverity.low + bySeverity.info} label="low / info" />
          </section>

          <div className="mt-12 flex flex-col gap-12">
            {findings.length > 0 ? <Findings findings={findings} /> : null}
            <RunsTable runs={runs} />
          </div>
        </>
      )}

      <footer className="mt-16 border-t border-line pt-6 font-mono text-[11px] tracking-wide text-dim">
        fuzzbill v0.1.0 · evidence hashed · merkle batches in .evidence/ · celo alfajores
      </footer>
    </main>
  );
}
