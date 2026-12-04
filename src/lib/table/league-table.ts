import type { MatchdayResult } from "@/lib/scoring/assemble";

export interface TableMatch {
  homeClubId: number;
  awayClubId: number;
  homeGoals: number | null;
  awayGoals: number | null;
  isFinished: boolean;
  kickoff: string;
}

export type FormResult = "S" | "U" | "N";

export interface TableRow {
  clubId: number;
  place: number;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  diff: number;
  points: number;
  /** letzte 5 Spiele, ältestes zuerst */
  form: FormResult[];
}

/**
 * Bundesligatabelle aus beendeten Spielen: Punkte, dann Tordifferenz, dann erzielte Tore.
 * Wer in allen drei gleich ist, teilt sich den Platz (danach kommt der übernächste).
 */
export function leagueTable(clubIds: number[], matches: TableMatch[]): TableRow[] {
  const rows = new Map<number, Omit<TableRow, "place" | "form"> & { results: { kickoff: string; r: FormResult }[] }>();
  for (const id of clubIds) rows.set(id, { clubId: id, played: 0, won: 0, drawn: 0, lost: 0, goalsFor: 0, goalsAgainst: 0, diff: 0, points: 0, results: [] });
  for (const m of matches) {
    if (!m.isFinished || m.homeGoals == null || m.awayGoals == null) continue;
    const sides: [number, number, number][] = [
      [m.homeClubId, m.homeGoals, m.awayGoals],
      [m.awayClubId, m.awayGoals, m.homeGoals],
    ];
    for (const [id, gf, ga] of sides) {
      const row = rows.get(id);
      if (!row) continue;
      row.played++;
      row.goalsFor += gf;
      row.goalsAgainst += ga;
      const r: FormResult = gf > ga ? "S" : gf === ga ? "U" : "N";
      if (r === "S") {
        row.won++;
        row.points += 3;
      } else if (r === "U") {
        row.drawn++;
        row.points += 1;
      } else row.lost++;
      row.results.push({ kickoff: m.kickoff, r });
    }
  }
  const list = [...rows.values()].map((r) => ({ ...r, diff: r.goalsFor - r.goalsAgainst }));
  const cmp = (a: (typeof list)[number], b: (typeof list)[number]) => b.points - a.points || b.diff - a.diff || b.goalsFor - a.goalsFor;
  list.sort((a, b) => cmp(a, b) || a.clubId - b.clubId);
  return list.map((r, i) => {
    const place = i > 0 && cmp(list[i - 1], r) === 0 ? sharedPlace(list, i, cmp) : i + 1;
    const form = r.results.sort((a, b) => a.kickoff.localeCompare(b.kickoff)).slice(-5).map((x) => x.r);
    const { results: _, ...rest } = r;
    void _;
    return { ...rest, place, form };
  });
}

function sharedPlace<T>(list: T[], i: number, cmp: (a: T, b: T) => number): number {
  let j = i;
  while (j > 0 && cmp(list[j - 1], list[i]) === 0) j--;
  return j + 1;
}

export type Zone = "cl" | "el" | "ecl" | "relegation" | "abstieg";

/** Übliche Plätze einer 18er-Bundesliga (Pokalsieger und Zusatzplätze nicht berücksichtigt) */
export function zoneOf(place: number, clubs = 18): Zone | null {
  if (place <= 4) return "cl";
  if (place === 5) return "el";
  if (place === 6) return "ecl";
  if (place === clubs - 2) return "relegation";
  if (place > clubs - 2) return "abstieg";
  return null;
}

export const ZONE_LABEL: Record<Zone, string> = {
  cl: "Champions League",
  el: "Europa League",
  ecl: "Conference League",
  relegation: "Relegation",
  abstieg: "Abstieg",
};

export interface OurClubRow {
  clubId: number;
  bent: number;
  bjoern: number;
  total: number;
  picks: { bent: number; bjoern: number };
}

/** Punkte, die Bent und Björn mit Spielern eines Vereins geholt haben (nur abgeschlossene Spieltage) */
export function ourTable(clubIds: number[], results: MatchdayResult[]): OurClubRow[] {
  const rows = new Map<number, OurClubRow>(clubIds.map((id) => [id, { clubId: id, bent: 0, bjoern: 0, total: 0, picks: { bent: 0, bjoern: 0 } }]));
  for (const r of results) {
    if (r.status !== "abgeschlossen") continue;
    for (const m of ["bent", "bjoern"] as const) {
      for (const p of r[m].players) {
        if (p.clubId == null) continue;
        const row = rows.get(p.clubId);
        if (!row) continue;
        row[m] += p.score.points;
        row.total += p.score.points;
        row.picks[m]++;
      }
    }
  }
  return [...rows.values()].sort((a, b) => b.total - a.total || b.picks.bent + b.picks.bjoern - (a.picks.bent + a.picks.bjoern) || a.clubId - b.clubId);
}
