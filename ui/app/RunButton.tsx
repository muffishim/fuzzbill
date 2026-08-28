"use client";

import { useState, useTransition } from "react";
import { runSession } from "./actions";

export function RunButton() {
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);

  function handleClick() {
    setResult(null);
    startTransition(async () => {
      const r = await runSession();
      setResult(r);
    });
  }

  return (
    <div className="flex flex-col items-start gap-3">
      <button
        onClick={handleClick}
        disabled={pending}
        className="min-h-10 bg-accent px-5 py-2 font-mono text-sm font-medium tracking-wide text-bg uppercase transition-opacity hover:opacity-90 disabled:cursor-wait disabled:opacity-50"
      >
        {pending ? "Fuzzing…" : "Run session"}
      </button>
      {result && (
        <p
          role="status"
          className={`max-w-xl font-mono text-xs leading-relaxed whitespace-pre-wrap ${
            result.ok ? "text-dim" : "text-critical"
          }`}
        >
          {result.message}
        </p>
      )}
    </div>
  );
}
