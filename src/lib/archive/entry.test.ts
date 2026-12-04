import { describe, expect, it } from "vitest";
import type { MatchdayResult, SeasonStandings } from "@/lib/scoring/assemble";
import { archiveEntry } from "./entry";

const md = (status: MatchdayResult["status"], played: boolean, winner: MatchdayResult["winner"]) => ({ status, played, winner }) as MatchdayResult;
const st = (matchdays: MatchdayResult[], bentClosed: number, bjoernClosed: number) => ({ bent: 0, bjoern: 0, bentClosed, bjoernClosed, matchdays, wins: { bent: 0, bjoern: 0, draws: 0 } }) as SeasonStandings;

describe("archiveEntry", () => {
  it("Endstand, Sieger und Spieltagssiege nur aus gespielten, abgeschlossenen Spieltagen", () => {
    const e = archiveEntry({ start_year: 2026, name: "2026/27" }, st([md("abgeschlossen", true, "bent"), md("abgeschlossen", true, null), md("abgeschlossen", false, null), md("auswertung", true, "bjoern"), md("abgeschlossen", true, "bjoern"), md("abgeschlossen", true, "bent")], 40, 31));
    expect(e).toMatchObject({ bent: 40, bjoern: 31, winner: "bent", wins: { bent: 2, bjoern: 1, draws: 1 }, played: 4 });
  });
  it("Gleichstand ohne Sieger, fehlende Daten als 0", () => {
    expect(archiveEntry({ start_year: 2027, name: "2027/28" }, null)).toMatchObject({ bent: 0, bjoern: 0, winner: null, played: 0 });
  });
});
