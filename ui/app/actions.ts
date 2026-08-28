"use server";

import { exec } from "node:child_process";
import path from "node:path";
import { revalidatePath } from "next/cache";

export interface SessionResult {
  ok: boolean;
  message: string;
}

const MOCK_HEALTH_URL = process.env.FUZZBILL_MOCK_URL ?? "http://localhost:8787/healthz";

function repoRoot(): string {
  return process.env.FUZZBILL_REPO_ROOT ?? path.join(process.cwd(), "..");
}

async function mockIsUp(): Promise<boolean> {
  try {
    const res = await fetch(MOCK_HEALTH_URL, { signal: AbortSignal.timeout(2000) });
    return res.ok;
  } catch {
    return false;
  }
}

function runCli(cmd: string): Promise<{ ok: boolean; output: string }> {
  const cwd = repoRoot();
  const command = process.platform === "win32" ? `npx tsx ${cmd}` : `npx tsx ${cmd}`;
  return new Promise((resolve) => {
    exec(command, { cwd, timeout: 90000, windowsHide: true }, (error, stdout, stderr) => {
      if (error) {
        resolve({ ok: false, output: (stderr || error.message).slice(-800) });
        return;
      }
      resolve({ ok: true, output: stdout.slice(-1200) });
    });
  });
}

export async function runSession(): Promise<SessionResult> {
  if (!(await mockIsUp())) {
    return {
      ok: false,
      message: "Mock cPay is not running. Start it with: npm run mock",
    };
  }
  const run = await runCli("src/cli.ts run --pack scenarios/basic.yaml");
  if (!run.ok) {
    return { ok: false, message: `Run failed:\n${run.output}` };
  }
  const report = await runCli("src/cli.ts report");
  revalidatePath("/");
  return {
    ok: true,
    message: report.ok ? "Session complete. Findings refreshed." : `Run ok, report failed:\n${report.output}`,
  };
}
