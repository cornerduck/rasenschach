import { Suspense } from "react";
import { formatKickoff } from "@/lib/matchday/load";
import { getMe } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { loadLastSync } from "@/lib/sync/run";
import { SyncButton } from "./SyncButton";

/** Admin: Stand des OpenLigaDB-Abgleichs plus Knopf „Jetzt abgleichen“. Für alle anderen unsichtbar. */
export function SyncStatus() {
  return (
    <Suspense fallback={null}>
      <SyncStatusContent />
    </Suspense>
  );
}

async function SyncStatusContent() {
  const me = await getMe();
  if (!me?.isAdmin) return null;
  const { last, lastOk, running } = await loadLastSync(await createClient());
  const failed = last && last.ok === false;
  return (
    <section className="panel sync-status" aria-label="Abgleich mit OpenLigaDB">
      <div style={{ display: "flex", flexDirection: "column", gap: 4, minWidth: 0 }}>
        <span className="label-small">
          ABGLEICH OPENLIGADB <span className="chip-admin">ADMIN</span>
        </span>
        <span>
          {lastOk ? (
            <>
              Zuletzt abgeglichen: <strong>{formatKickoff(lastOk.finishedAt ?? lastOk.startedAt)}</strong>
            </>
          ) : (
            "Noch nie erfolgreich abgeglichen"
          )}
        </span>
        {lastOk?.message && <span className="muted" style={{ fontSize: 13 }}>{lastOk.message}</span>}
        {running && last && <span className="muted" style={{ fontSize: 13 }}>Ein Abgleich läuft gerade (seit {formatKickoff(last.startedAt)}).</span>}
        {failed && (
          <span className="error-box" style={{ marginTop: 4 }}>
            Letzter Versuch am {formatKickoff(last.startedAt)} fehlgeschlagen: {last.message}
          </span>
        )}
        <span className="muted" style={{ fontSize: 12 }}>Automatisch So bis Mi gegen 23 Uhr (Sommerzeit gegen Mitternacht).</span>
      </div>
      <SyncButton />
    </section>
  );
}
