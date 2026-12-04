import { STAT_FIELDS, requiredStats } from "@/lib/scoring/assemble";
import type { KnightCategory, Piece } from "@/lib/scoring/types";

/** „7 von 10 Spielern erfasst“, „Ligaweit 3 von 5“ */
export const progressText = (i: ProgressItem) => (i.key === "ligaweit" ? `Ligaweit ${i.done} von ${i.total}` : `${i.done} von ${i.total} ${i.label}`);

export interface ProgressItem {
  key: string;
  label: string;
  done: number;
  total: number;
  /** Zusatz, z. B. was fehlt */
  note?: string;
}

/** Checkliste oben auf „Werte eintragen“ */
export function evaluationProgress(input: {
  players: { missing?: string[] }[];
  theses: { outcome: boolean | null; confirmedBent: boolean; confirmedBjoern: boolean }[];
  leagueKeys: string[];
  missingLeague: string[];
  matches: { finished: number; total: number };
  unassignedScorers: number;
}): ProgressItem[] {
  const leagueDone = input.leagueKeys.filter((k) => !input.missingLeague.includes(k)).length;
  return [
    { key: "spiele", label: "Spielen beendet", done: input.matches.finished, total: input.matches.total, note: input.matches.finished < input.matches.total ? "Nachholspiele abwarten" : undefined },
    { key: "spieler", label: "Spielern erfasst", done: input.players.filter((p) => !p.missing?.length).length, total: input.players.length },
    { key: "thesen", label: "Thesen aufgelöst", done: input.theses.filter((t) => t.outcome !== null).length, total: input.theses.length },
    { key: "bestaetigt", label: "Thesen von beiden bestätigt", done: input.theses.filter((t) => t.outcome !== null && t.confirmedBent && t.confirmedBjoern).length, total: input.theses.length },
    { key: "ligaweit", label: "Ligaweit", done: leagueDone, total: input.leagueKeys.length },
    ...(input.unassignedScorers > 0
      ? [{ key: "torschuetzen", label: "Torschützen zugeordnet", done: 0, total: input.unassignedScorers, note: `${input.unassignedScorers} ohne Zuordnung (npm run torschuetzen)` }]
      : []),
  ];
}

/** stat_values-Schlüssel, die für eine Figur Pflicht sind (für die rote Markierung) */
export function requiredStatKeys(piece: Piece, knight: KnightCategory | null): string[] {
  const fields = requiredStats(piece, knight);
  return Object.entries(STAT_FIELDS)
    .filter(([, f]) => fields.includes(f))
    .map(([k]) => k);
}

/** FotMob-Spielplan der Bundesliga (ein Direktlink zum Spiel bräuchte FotMobs interne Spiel-ID) */
export const FOTMOB_FIXTURES_URL = "https://www.fotmob.com/leagues/54/fixtures/bundesliga";

/** „SVW – FCB · Sa., 29.11.“ */
export function fixtureLabel(home: string, away: string, kickoff: string): string {
  const d = new Date(kickoff).toLocaleDateString("de-DE", { timeZone: "Europe/Berlin", weekday: "short", day: "2-digit", month: "2-digit" });
  return `${home} – ${away} · ${d}`;
}
