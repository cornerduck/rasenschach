"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { syncNow } from "@/lib/sync/actions";

/** Admin: Knopf „Jetzt abgleichen“ mit Rückmeldung */
export function SyncButton() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);
  const run = () =>
    startTransition(async () => {
      setResult(null);
      const res = await syncNow();
      setResult(res);
      router.refresh();
    });
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8, alignItems: "flex-start" }}>
      <button type="button" className="btn btn-secondary" disabled={pending} onClick={run}>
        {pending ? "Gleiche ab …" : "Jetzt abgleichen"}
      </button>
      {result && (
        <p className={result.ok ? "ok-box" : "error-box"} role="status" style={{ margin: 0 }}>
          {result.ok ? "Abgeglichen: " : "Fehlgeschlagen: "}
          {result.message}
        </p>
      )}
    </div>
  );
}
