import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { RESULT_SOURCE, teamConceded, type Manager, type PlayerResult } from "@/lib/scoring/assemble";
import { leagueTopN } from "@/lib/scoring/league";
import { leagueKeysFor, leagueLabel, leagueUnit, statKeysFor, statMeta } from "@/lib/ui/evaluation";
import { requiredStatKeys } from "@/lib/ui/evaluation-progress";
import { PIECE_LABEL, PIECE_ORDER } from "@/lib/ui/pieces";
import type { Evaluation } from "./evaluation";
import type { MatchdayContext } from "./load";

/** Ein Wert eines Spielers: automatisch (falls vorhanden) plus Handeingabe */
export interface ValueModel {
  key: string;
  label: string;
  unit?: string;
  decimal?: boolean;
  hint?: string;
  /** automatischer Wert und seine Herkunft */
  auto: number | null;
  autoSource: string | null;
  manual: number | null;
  /** Pflichtwert: fehlt er, wird er rot markiert */
  required?: boolean;
}

export type Weekly = "keins" | "team" | "spieler";

export interface PlayerValues {
  values: ValueModel[];
  weekly: Weekly;
  /** Schalter „Nicht eingesetzt“ (gespeichert als 0 Minuten) */
  notPlayed: boolean;
}

export interface LeagueOption {
  playerId: number;
  label: string;
}

export interface LeagueEntryModel {
  playerId: number | null;
  name: string;
  value: number | null;
  rank: number;
}

export interface LeagueSection {
  key: string;
  title: string;
  unit: string;
  topN: number;
  entries: LeagueEntryModel[];
  note?: string;
  /** noch nichts eingetragen und nicht automatisch vorhanden */
  missing: boolean;
}

export interface ValueEditorData {
  players: Map<number, PlayerValues>;
  league: LeagueSection[];
  options: LeagueOption[];
}

const NAME: Record<Manager, string> = { bent: "Bent", bjoern: "Björn" };
const SOURCE_LABEL: Record<string, string> = { openligadb: "OpenLigaDB", sofascore: "Sofascore", csv: "CSV", [RESULT_SOURCE]: "aus dem Ergebnis" };
const LEAGUE_ORDER = ["goals", "scorer_points", "goals_prevented", "distance_km", "sprints"];

/** Gesetzte Spieler beider in Figuren-Reihenfolge */
export function pickedPlayers(ev: Evaluation): (PlayerResult & { manager: Manager })[] {
  const r = ev.result;
  return (["bent", "bjoern"] as const).flatMap((m) =>
    PIECE_ORDER.map((piece) => r[m].players.find((p) => p.piece === piece))
      .filter((p): p is PlayerResult => !!p)
      .map((p) => ({ ...p, manager: m })),
  );
}

/**
 * Alles für die Werte-Eingabe (Admin-Seite „Werte eintragen“ und das Fenster auf dem
 * Spielfeld): pro Spieler die Felder seiner Figur mit automatischem Wert und Handeingabe,
 * dazu die ligaweiten Abschnitte dieser Woche.
 */
export async function loadValueEditor(db: SupabaseClient, ctx: MatchdayContext, ev: Evaluation): Promise<ValueEditorData> {
  const md = ctx.matchday;
  const r = ev.result;
  const picks = pickedPlayers(ev);
  const ids = picks.map((p) => p.playerId);

  const [statsRes, ranksRes, seasonRes] = await Promise.all([
    ids.length
      ? db.from("stat_values").select("player_id, stat_key, value, source").eq("matchday_id", md.id).in("player_id", ids)
      : Promise.resolve({ data: [] as { player_id: number; stat_key: string; value: number; source: string }[] }),
    db.from("league_ranks").select("stat_key, rank, player_id, player_name, value").eq("matchday_id", md.id).order("rank"),
    db.from("seasons").select("rules").eq("id", ctx.season.id).maybeSingle(),
  ]);
  // Minuten als Zahl nur, wenn es eine Springer-Mindestzeit gibt; sonst reicht der Schalter
  const springerMinMinutes = Number((seasonRes.data?.rules as { springer_mindestminuten?: number } | null)?.springer_mindestminuten ?? 0);
  const stats = (statsRes.data ?? []) as { player_id: number; stat_key: string; value: number; source: string }[];
  const statOf = (pid: number, key: string, manual: boolean) => {
    const rows = stats.filter((s) => s.player_id === pid && s.stat_key === key && (s.source === "manual") === manual);
    const order = ["sofascore", "openligadb", "csv"];
    rows.sort((a, b) => order.indexOf(a.source) - order.indexOf(b.source));
    return rows[0] ?? null;
  };

  const rawMatches = ctx.matches.map((m) => ({
    kickoff: m.kickoff,
    originalKickoff: m.original_kickoff,
    isFinished: m.is_finished,
    homeClubId: m.home.id,
    awayClubId: m.away.id,
    homeGoals: m.home_goals,
    awayGoals: m.away_goals,
  }));

  const valuesFor = (p: PlayerResult): ValueModel[] => {
    const club = ev.players.get(p.playerId)?.club?.id ?? null;
    const required = requiredStatKeys(p.piece, md.knightCategory);
    const keys = statKeysFor(p.piece, md.knightCategory).filter((k) => k !== "minutes_played" || (p.piece === "springer" && springerMinMinutes > 0));
    return keys.map((key) => {
      const meta = statMeta(key);
      const auto = statOf(p.playerId, key, false);
      const manual = statOf(p.playerId, key, true);
      let autoValue = auto ? Number(auto.value) : null;
      let autoSource = auto ? (SOURCE_LABEL[auto.source] ?? auto.source) : null;
      if (autoValue === null && key === "goals_conceded_on_pitch") {
        const c = teamConceded(rawMatches, club);
        if (c !== null) [autoValue, autoSource] = [c, "aus dem Ergebnis"];
      }
      if (autoValue === null && key === "goals" && teamConceded(rawMatches, club) !== null) [autoValue, autoSource] = [0, "OpenLigaDB"];
      return { key, ...meta, auto: autoValue, autoSource, manual: manual ? Number(manual.value) : null, required: required.includes(key) };
    });
  };

  const weeklyOf = (pid: number): Weekly => {
    const pow = statOf(pid, "player_of_week", true) ?? statOf(pid, "player_of_week", false);
    if (pow && Number(pow.value) > 0) return "spieler";
    const tow = statOf(pid, "team_of_week", true) ?? statOf(pid, "team_of_week", false);
    return tow && Number(tow.value) > 0 ? "team" : "keins";
  };

  const notPlayedOf = (pid: number): boolean => {
    const m = statOf(pid, "minutes_played", true) ?? statOf(pid, "minutes_played", false);
    return !!m && Number(m.value) === 0;
  };

  const players = new Map<number, PlayerValues>(
    picks.map((p) => [p.playerId, { values: valuesFor(p), weekly: weeklyOf(p.playerId), notPlayed: notPlayedOf(p.playerId) }]),
  );

  // Ligaweite Werte, die diese Woche gebraucht werden
  const keys = [...new Set(picks.flatMap((p) => leagueKeysFor(p.piece, md.knightCategory)))];
  const order = (k: string) => (LEAGUE_ORDER.indexOf(k) === -1 ? 99 : LEAGUE_ORDER.indexOf(k));
  keys.sort((a, b) => order(a) - order(b));
  const ranks = (ranksRes.data ?? []) as { stat_key: string; rank: number; player_id: number | null; player_name: string | null; value: number | null }[];

  // Namen für zugeordnete Spieler ohne gespeicherten Namen nachladen
  const nameless = [...new Set(ranks.filter((x) => x.player_id !== null && !x.player_name && !ev.players.has(x.player_id)).map((x) => x.player_id!))];
  const names = new Map<number, string>([...ev.players.values()].map((p) => [p.id, p.name]));
  if (nameless.length) {
    const { data } = await db.from("players").select("id, full_name").in("id", nameless);
    for (const p of data ?? []) names.set(p.id, p.full_name);
  }

  const league: LeagueSection[] = keys.map((key) => {
    const entries = ranks
      .filter((x) => x.stat_key === key)
      .map((x): LeagueEntryModel => ({
        playerId: x.player_id,
        name: x.player_name ?? (x.player_id !== null ? (names.get(x.player_id) ?? "") : ""),
        value: x.value === null ? null : Number(x.value),
        rank: x.rank,
      }));
    return {
      key,
      title: leagueLabel(key),
      unit: leagueUnit(key),
      topN: leagueTopN(key),
      entries,
      note: key === "goals" ? "Automatisch aus allen Toren des Spieltags (OpenLigaDB). Nur eintragen, um zu überschreiben." : undefined,
      missing: r.missingLeagueStats.includes(key),
    };
  });

  const options = picks.map((p) => ({
    playerId: p.playerId,
    label: `${ev.players.get(p.playerId)?.name ?? "#" + p.playerId} (${NAME[p.manager]}, ${PIECE_LABEL[p.piece]})`,
  }));

  return { players, league, options };
}
