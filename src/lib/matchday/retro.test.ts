import { describe, expect, it } from "vitest";
import type { MatchdayResult, PlayerResult, ThesisResult } from "@/lib/scoring/assemble";
import { retroSummary } from "./retro";

const player = (playerId: number, pickNo: number, points: number, piece: PlayerResult["piece"] = "dame"): PlayerResult =>
  ({ piece, pickNo, playerId, stats: {}, ranks: {}, score: { points, lines: [] } }) as unknown as PlayerResult;
const thesis = (thesisId: number, pickNo: number, points: number | null, field: ThesisResult["field"] = "plus_1"): ThesisResult => ({
  field,
  pickNo,
  thesisId,
  text: `These ${thesisId}`,
  outcome: points === null ? null : points > 0,
  confirmedBent: true,
  confirmedBjoern: true,
  sharedBent: false,
  sharedBjoern: false,
  points,
});
const result = (bent: { total: number; players: PlayerResult[]; theses: ThesisResult[] }, bjoern: { total: number; players: PlayerResult[]; theses: ThesisResult[] }) =>
  ({
    matchdayId: 1,
    number: 11,
    status: "abgeschlossen",
    deadline: null,
    bent: { thesisPoints: 0, playerPoints: 0, openTheses: 0, ...bent },
    bjoern: { thesisPoints: 0, playerPoints: 0, openTheses: 0, ...bjoern },
  }) as unknown as MatchdayResult;

describe("retroSummary", () => {
  it("Sieger, bester Spieler, Flop, beste und schlechteste These, Saisonabstand", () => {
    const r = result(
      { total: 7, players: [player(1, 1, 5), player(2, 4, -1)], theses: [thesis(10, 2, 3, "plus_minus_3"), thesis(11, 3, 0)] },
      { total: 5, players: [player(3, 2, 2), player(4, 3, 0)], theses: [thesis(12, 1, -3, "minus_plus_3")] },
    );
    const x = retroSummary(r, { bent: 12, bjoern: 20 });
    expect(x.winner).toBe("bent");
    expect([x.bent, x.bjoern]).toEqual([7, 5]);
    expect(x.best).toMatchObject({ owner: "bent", playerId: 1, points: 5 });
    expect(x.flop).toMatchObject({ owner: "bent", playerId: 2, points: -1 });
    expect(x.bestThesis).toMatchObject({ owner: "bent", thesisId: 10, points: 3, field: "plus_minus_3" });
    expect(x.worstThesis).toMatchObject({ owner: "bjoern", thesisId: 12, points: -3 });
    expect(x.season).toEqual({ bent: 12, bjoern: 20, leader: "bjoern", gap: 8 });
  });

  it("Gleichstand: kein Sieger; bei gleichen Punkten zählt der frühere Zug", () => {
    const r = result({ total: 2, players: [player(1, 3, 2)], theses: [] }, { total: 2, players: [player(2, 1, 2)], theses: [] });
    const x = retroSummary(r, { bent: 5, bjoern: 5 });
    expect(x.winner).toBeNull();
    expect(x.best?.playerId).toBe(2);
    expect(x.season.leader).toBeNull();
  });

  it("nicht bestätigte Thesen zählen nicht; ohne Daten bleibt alles leer", () => {
    const r = result({ total: 0, players: [], theses: [thesis(1, 1, null)] }, { total: 0, players: [], theses: [] });
    const x = retroSummary(r, { bent: 0, bjoern: 0 });
    expect(x.best).toBeNull();
    expect(x.flop).toBeNull();
    expect(x.bestThesis).toBeNull();
    expect(x.worstThesis).toBeNull();
  });
});
