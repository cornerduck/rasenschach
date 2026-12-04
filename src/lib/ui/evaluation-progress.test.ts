import { describe, expect, it } from "vitest";
import { evaluationProgress, fixtureLabel, progressText, requiredStatKeys } from "./evaluation-progress";

describe("Checkliste Werte eintragen", () => {
  const items = evaluationProgress({
    players: [{ missing: [] }, { missing: ["saves"] }, {}],
    theses: [
      { outcome: true, confirmedBent: true, confirmedBjoern: false },
      { outcome: null, confirmedBent: false, confirmedBjoern: false },
    ],
    leagueKeys: ["goals", "scorer_points", "sprints"],
    missingLeague: ["sprints"],
    matches: { finished: 8, total: 9 },
    unassignedScorers: 0,
  });
  const get = (k: string) => items.find((i) => i.key === k)!;
  it("zählt erfasste Spieler, aufgelöste Thesen, ligaweite Werte", () => {
    expect([get("spieler").done, get("spieler").total]).toEqual([2, 3]);
    expect([get("thesen").done, get("thesen").total]).toEqual([1, 2]);
    expect([get("bestaetigt").done]).toEqual([0]);
    expect([get("ligaweit").done, get("ligaweit").total]).toEqual([2, 3]);
    expect(get("spiele").note).toBe("Nachholspiele abwarten");
    expect(progressText(get("spieler"))).toBe("2 von 3 Spielern erfasst");
    expect(progressText(get("ligaweit"))).toBe("Ligaweit 2 von 3");
  });
  it("Torschützen nur, wenn welche offen sind", () => {
    expect(items.some((i) => i.key === "torschuetzen")).toBe(false);
  });
});

describe("Pflichtfelder pro Figur", () => {
  it("Turm: Gegentore und Paraden, Springer: nur Kategorie", () => {
    expect(requiredStatKeys("turm", null).sort()).toEqual(["goals_conceded_on_pitch", "saves"]);
    expect(requiredStatKeys("springer", "laser")).toEqual(["pass_accuracy_pct"]);
  });
});

describe("FotMob-Hinweis", () => {
  it("Paarung und Datum", () => {
    expect(fixtureLabel("SVW", "FCB", "2026-11-29T16:30:00Z")).toBe("SVW – FCB · So., 29.11.");
  });
});
