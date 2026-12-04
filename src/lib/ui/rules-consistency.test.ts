import { describe, expect, it } from "vitest";
import { playerScore } from "@/lib/scoring/players";
import { KNIGHT_CATEGORIES } from "@/lib/scoring/rules";
import { thesisPoints } from "@/lib/scoring/theses";
import type { KnightCategory, PlayerStats, ThesisField } from "@/lib/scoring/types";
import { QUESTION_RULES, THESIS_FIELD_RULES, knightLine, pieceRules, weeklyText } from "./piece-rules";
import { QUESTION_LABELS, QUESTION_ORDER } from "./prep-labels";

/**
 * Prüft, dass die angezeigten Regeltexte zur Punkteberechnung passen: Die Zahlen werden aus
 * dem Text gelesen und damit wird gerechnet. Stimmt eine Anzeige nicht, schlägt der Test fehl.
 */

/** „0,30“ → 0.3, „−3“ → -3, „+2“ → 2 */
const num = (s: string) => Number(s.replace("−", "-").replace("+", "").replace(",", "."));
/** Alle „+N ab X“-Stufen aus einem Text */
const tiers = (text: string) => [...text.matchAll(/([+−]\d+) ab ([\d.,]+)/g)].map((m) => ({ points: num(m[1]), from: num(m[2]) }));
const base: PlayerStats = { minutesPlayed: 90 };
const points = (piece: Parameters<typeof playerScore>[0]["piece"], stats: PlayerStats, knightCategory?: KnightCategory) =>
  playerScore({ piece, stats: { ...base, ...stats }, knightCategory }).points;

describe("Angezeigte Schwellen = Punkteberechnung", () => {
  for (const k of Object.keys(KNIGHT_CATEGORIES) as KnightCategory[]) {
    it(`Springer ${KNIGHT_CATEGORIES[k].label}`, () => {
      const c = KNIGHT_CATEGORIES[k];
      const shown = tiers(knightLine(k));
      expect(shown.map((t) => t.points)).toEqual([1, 2]);
      expect(knightLine(k)).toContain(c.label);
      expect(knightLine(k)).toContain(c.metric);
      const eps = c.unit === "xG" ? 0.01 : 0.1;
      for (const t of shown) {
        expect(points("springer", { [c.stat]: t.from }, k)).toBe(t.points);
        expect(points("springer", { [c.stat]: t.from - eps }, k)).toBe(t.points - 1);
      }
      // dieselben Schwellen auf der Info-Karte
      expect(tiers(pieceRules("springer", k).lines.join(" "))).toEqual(shown);
    });
  }

  it("Läufer: km-Stufen", () => {
    const shown = tiers(pieceRules("laeufer", null).lines[0]);
    expect(shown.length).toBe(2);
    for (const t of shown) {
      expect(points("laeufer", { distanceKm: t.from })).toBe(t.points);
      expect(points("laeufer", { distanceKm: t.from - 0.01 })).toBe(t.points - 1);
    }
  });

  it("Turm: Paraden-Stufen und 0 Punkte ab N Gegentoren", () => {
    const lines = pieceRules("turm", null).lines;
    const shown = tiers(lines.find((l) => l.includes("Paraden"))!);
    for (const t of shown) {
      expect(points("turm", { saves: t.from, goalsConcededOnPitch: 1 })).toBe(t.points);
      expect(points("turm", { saves: t.from - 1, goalsConcededOnPitch: 1 })).toBe(t.points - 1);
    }
    const zero = Number(lines.find((l) => l.includes("Gegentoren"))!.match(/Ab (\d+) Gegentoren/)![1]);
    expect(points("turm", { saves: 9, goalsConcededOnPitch: zero, teamOfWeek: true })).toBe(0);
    expect(points("turm", { saves: 9, goalsConcededOnPitch: zero - 1 })).toBeGreaterThan(0);
  });

  it("König: Tor, Doppelpack, Dreierpack wie angezeigt", () => {
    const l = pieceRules("koenig", null).lines;
    const perGoal = num(l[0].split(" ")[0]);
    const brace = num(l[1].split(" ")[0]);
    const hat = num(l[2].split(" ")[0]);
    expect(points("koenig", { goals: 1 })).toBe(perGoal);
    expect(points("koenig", { goals: 2 })).toBe(2 * perGoal + brace);
    expect(points("koenig", { goals: 3 })).toBe(3 * perGoal + hat);
  });

  it("Dame: Tor, Assist und beides", () => {
    const l = pieceRules("dame", null).lines;
    const [g, a] = [...l[0].matchAll(/([+−]\d+)/g)].map((m) => num(m[1]));
    const both = num(l[1].split(" ")[0]);
    expect(points("dame", { goals: 1 })).toBe(g);
    expect(points("dame", { assists: 1 })).toBe(a);
    expect(points("dame", { goals: 1, assists: 1 })).toBe(g + a + both);
  });

  it("Bonus der Woche", () => {
    const [team, player] = [...weeklyText().matchAll(/([+−]\d+)/g)].map((m) => num(m[1]));
    expect(points("koenig", { goals: 0, teamOfWeek: true })).toBe(team);
    expect(points("koenig", { goals: 0, teamOfWeek: true, playerOfWeek: true })).toBe(player);
  });

  it("Thesenfelder und ?-Feld", () => {
    const res = (outcome: boolean) => ({ outcome, confirmedBent: true, confirmedBjoern: true });
    for (const f of THESIS_FIELD_RULES) {
      expect(thesisPoints(f.field as ThesisField, res(true), null)).toBe(num(f.hit));
      expect(thesisPoints(f.field as ThesisField, res(false), null)).toBe(num(f.miss));
    }
    for (const q of QUESTION_RULES(QUESTION_ORDER, QUESTION_LABELS)) {
      expect(thesisPoints("frage", res(true), q.value)).toBe(num(q.hit));
      expect(thesisPoints("frage", res(false), q.value)).toBe(num(q.miss));
    }
  });

  it("Springer-Feld vor dem Losen", () => {
    expect(knightLine(null)).toBe("Kategorie wird noch gelost");
    expect(pieceRules("springer", null).lines[0]).toContain("Kategorie wird noch gelost");
    expect(knightLine("dauerfeuer")).toBe("Dauerfeuer · Offensivaktionen · +1 ab 4, +2 ab 7");
  });
});
