import { describe, expect, it } from "vitest";
import type { ManagerResult, MatchdayResult, PlayerResult } from "@/lib/scoring/assemble";
import { leagueTable, ourTable, zoneOf, type TableMatch } from "./league-table";

const g = (home: number, away: number, hg: number | null, ag: number | null, day: number, isFinished = true): TableMatch => ({
  homeClubId: home, awayClubId: away, homeGoals: hg, awayGoals: ag, isFinished, kickoff: `2026-09-${String(day).padStart(2, "0")}T13:30:00Z`,
});

describe("Bundesligatabelle", () => {
  const t = leagueTable([1, 2, 3, 4], [
    g(1, 2, 2, 0, 1), // 1 schlägt 2
    g(3, 4, 1, 1, 1), // Remis
    g(2, 3, 3, 1, 8),
    g(4, 1, 0, 1, 8),
    g(1, 3, 0, 0, 15, false), // nicht beendet: zählt nicht
  ]);
  const row = (id: number) => t.find((r) => r.clubId === id)!;
  it("Punkte, Tore, Bilanz", () => {
    expect(row(1)).toMatchObject({ played: 2, won: 2, drawn: 0, lost: 0, goalsFor: 3, goalsAgainst: 0, diff: 3, points: 6, place: 1 });
    expect(row(2)).toMatchObject({ points: 3, diff: 0, place: 2 });
    expect(row(3)).toMatchObject({ played: 2, drawn: 1, lost: 1, points: 1 });
  });
  it("Sortierung nach Punkten, Differenz, Toren", () => {
    expect(t.map((r) => r.clubId)).toEqual([1, 2, 4, 3]);
  });
  it("Form: letzte Spiele, ältestes zuerst", () => {
    expect(row(2).form).toEqual(["N", "S"]);
    expect(row(4).form).toEqual(["U", "N"]);
  });
  it("Gleichstand in allem teilt den Platz", () => {
    const tie = leagueTable([1, 2, 3], [g(1, 3, 1, 0, 1), g(2, 3, 1, 0, 2)]);
    expect(tie.map((r) => r.place)).toEqual([1, 1, 3]);
  });
  it("nur die letzten 5 in der Form", () => {
    const many = Array.from({ length: 7 }, (_, i) => g(1, 2, i % 2, 0, i + 1));
    expect(leagueTable([1, 2], many).find((r) => r.clubId === 1)!.form).toHaveLength(5);
  });
});

describe("Zonen", () => {
  it("CL, EL, ECL, Relegation, Abstieg", () => {
    expect([1, 4, 5, 6, 7, 15, 16, 17, 18].map((p) => zoneOf(p))).toEqual(["cl", "cl", "el", "ecl", null, null, "relegation", "abstieg", "abstieg"]);
  });
});

describe("Unsere Tabelle", () => {
  const pl = (clubId: number, points: number): PlayerResult => ({ piece: "koenig", pickNo: 1, playerId: 1, stats: {}, ranks: {}, score: { points, lines: [] }, clubId });
  const m = (players: PlayerResult[]): ManagerResult => ({ thesisPoints: 0, playerPoints: 0, total: 0, openTheses: 0, theses: [], players });
  const r = (status: MatchdayResult["status"], bent: PlayerResult[], bjoern: PlayerResult[]) =>
    ({ status, bent: m(bent), bjoern: m(bjoern) }) as unknown as MatchdayResult;
  it("summiert Spielerpunkte pro Verein, nur abgeschlossene Spieltage", () => {
    const t = ourTable([1, 2, 3], [
      r("abgeschlossen", [pl(1, 5), pl(2, 1)], [pl(1, 2)]),
      r("abgeschlossen", [pl(2, 3)], [pl(2, 4)]),
      r("laeuft", [pl(3, 9)], []),
    ]);
    expect(t.map((x) => [x.clubId, x.bent, x.bjoern, x.total])).toEqual([
      [2, 4, 4, 8],
      [1, 5, 2, 7],
      [3, 0, 0, 0],
    ]);
    expect(t[0].picks).toEqual({ bent: 2, bjoern: 1 });
  });
});
