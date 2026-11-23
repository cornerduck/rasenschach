import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { currentSeason } from "@/lib/matchday/load";
import { syncFixtures, type FixtureSyncResult, type SyncTrigger } from "./fixtures";

/** Saisonjahr, mit dem abgeglichen wird: die aktuelle Saison, sonst nach Datum (ab Juli neue Saison). */
export async function syncSeasonYear(db: SupabaseClient, now = new Date()): Promise<number> {
  const season = await currentSeason(db);
  if (season) return season.start_year;
  return now.getUTCMonth() >= 6 ? now.getUTCFullYear() : now.getUTCFullYear() - 1;
}

/** Abgleich der aktuellen Saison (Spielplan, Ergebnisse, Tore, Torschützen-Zuordnung). Erwartet den Admin-Client. */
export async function syncCurrentSeason(db: SupabaseClient, trigger: SyncTrigger): Promise<FixtureSyncResult> {
  return syncFixtures(db, await syncSeasonYear(db), trigger);
}

export interface LastSync {
  startedAt: string;
  finishedAt: string | null;
  ok: boolean | null;
  message: string | null;
}

/** Letzter Abgleich und letzter erfolgreicher Abgleich des Spielplans. */
export async function loadLastSync(
  db: SupabaseClient,
  now = Date.now(),
): Promise<{ last: LastSync | null; lastOk: LastSync | null; running: boolean }> {
  const cols = "started_at, finished_at, ok, message";
  const [last, lastOk] = await Promise.all([
    db.from("sync_runs").select(cols).eq("kind", "spielplan").order("started_at", { ascending: false }).limit(1).maybeSingle(),
    db.from("sync_runs").select(cols).eq("kind", "spielplan").eq("ok", true).order("started_at", { ascending: false }).limit(1).maybeSingle(),
  ]);
  const map = (r: { started_at: string; finished_at: string | null; ok: boolean | null; message: string | null } | null): LastSync | null =>
    r ? { startedAt: r.started_at, finishedAt: r.finished_at, ok: r.ok, message: r.message } : null;
  const l = map(last.data);
  // ohne Ende und jünger als 5 Minuten: läuft noch (ältere offene Läufe sind abgebrochen)
  const running = !!l && l.finishedAt === null && now - new Date(l.startedAt).getTime() < 5 * 60_000;
  return { last: l, lastOk: map(lastOk.data), running };
}
