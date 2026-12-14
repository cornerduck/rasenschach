import { Suspense } from "react";
import { formatKickoff } from "@/lib/matchday/load";
import { getMe } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { loadLastSync } from "@/lib/sync/run";
import { SyncButton } from "./SyncButton";

/**
 * Admin: Stand des OpenLigaDB-Abgleichs, kompakt in einer Zeile, plus Knopf „Jetzt abgleichen“.
 * Steht nur noch oben auf „Werte eintragen“; note z. B. für nicht zugeordnete Torschützen.
 */
export function SyncStatus({ note }: { note?: string }) {
  return (
    <Suspense fallback={null}>
      <SyncStatusContent note={note} />
    </Suspense>
  );
}

async function SyncStatusContent({ note }: { note?: string }) {
  const me = await getMe();
  if (!me?.isAdmin) return null;
  const { last, lastOk, running } = await loadLastSync(await createClient());
  const failed = last && last.ok === false;
  return (
    <section className="sync-compact" aria-label="Abgleich mit OpenLigaDB">
      <span className="sync-compact-text">
        <span className="label-small">OPENLIGADB</span>{" "}
        {lastOk ? (
          <>
            Zuletzt abgeglichen <strong>{formatKickoff(lastOk.finishedAt ?? lastOk.startedAt)}</strong>
          </>
        ) : (
          "Noch nie erfolgreich abgeglichen"
        )}
        {running && last && <span className="muted"> · läuft gerade</span>}
        {note && <span className="sync-note"> · {note}</span>}
        {failed && <span className="error-text"> · Letzter Versuch {formatKickoff(last.startedAt)} fehlgeschlagen: {last.message}</span>}
      </span>
      <SyncButton />
    </section>
  );
}
