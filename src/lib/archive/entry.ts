import type { SeasonStandings } from "@/lib/scoring/assemble";

export interface ArchiveEntry {
  startYear: number;
  name: string;
  bent: number;
  bjoern: number;
  winner: "bent" | "bjoern" | null;
  /** Spieltagssiege, nur gespielte und abgeschlossene Spieltage */
  wins: { bent: number; bjoern: number; draws: number };
  played: number;
}

/** Endstand einer abgeschlossenen Saison für das Archiv */
export function archiveEntry(season: { start_year: number; name: string }, st: SeasonStandings | null): ArchiveEntry {
  const done = (st?.matchdays ?? []).filter((m) => m.status === "abgeschlossen" && m.played);
  const wins = { bent: 0, bjoern: 0, draws: 0 };
  for (const m of done) {
    if (m.winner === "bent") wins.bent++;
    else if (m.winner === "bjoern") wins.bjoern++;
    else wins.draws++;
  }
  const bent = st?.bentClosed ?? 0;
  const bjoern = st?.bjoernClosed ?? 0;
  return { startYear: season.start_year, name: season.name, bent, bjoern, winner: bent > bjoern ? "bent" : bjoern > bent ? "bjoern" : null, wins, played: done.length };
}
