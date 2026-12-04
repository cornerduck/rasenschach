import type { KnightCategory, PlayerStats, QuestionValue, ThesisField } from "./types";

/**
 * Zentrale Punkteregeln laut docs/REGELWERK.md. Einzige Quelle für die Punkteberechnung
 * und für alle Texte (Info-Karten, Springer-Feld, Seite „Regeln“). Wer hier etwas ändert,
 * ändert Rechnung und Anzeige gleichzeitig.
 */

/** Stufe: ab `from` gibt es `points` (die höchste erreichte Stufe zählt) */
export interface Tier {
  from: number;
  points: number;
}

/** Punkte der höchsten erreichten Stufe */
export function tierPoints(value: number, tiers: readonly Tier[]): number {
  let pts = 0;
  for (const t of tiers) if (value >= t.from) pts = Math.max(pts, t.points);
  return pts;
}

/** Bonus für alle Figuren: Spieler der Woche ersetzt Team der Woche */
export const WEEKLY = { team: 2, player: 3 } as const;

/** Ligaweite Plätze 1–3 (Läufer-Laufleistung und alle Springer-Kategorien) */
export const PODIUM = [3, 2, 1] as const;

export const KOENIG = {
  perGoal: 1,
  /** genau 2 Tore */
  brace: { goals: 2, points: 1 },
  /** ab 3 Tore, statt Doppelpack */
  hattrick: { goals: 3, points: 2 },
  leagueMostGoals: 1,
} as const;

export const DAME = {
  perGoal: 1,
  perAssist: 1,
  goalAndAssist: 1,
  leagueMostScorerPoints: 1,
} as const;

export const TURM = {
  cleanSheet: 1,
  perPenaltySaved: 1,
  saves: [
    { from: 5, points: 1 },
    { from: 8, points: 2 },
  ] as readonly Tier[],
  leagueMostGoalsPrevented: 1,
  /** ab so vielen Gegentoren, während er spielt: 0 Punkte, auch kein Bonus der Woche */
  zeroFromConceded: 2,
} as const;

export const LAEUFER = {
  km: [
    { from: 11, points: 1 },
    { from: 12, points: 2 },
  ] as readonly Tier[],
  leagueMostSprints: 1,
} as const;

/** Wie oft darf jeder einen Spieler pro Saison einsetzen (Standard, in der Saison änderbar) */
export const SEASON_LIMIT = 3;

export interface KnightRule {
  label: string;
  metric: string;
  stat: keyof PlayerStats;
  /** +1 ab */
  one: number;
  /** +2 ab */
  two: number;
  unit: string;
}

/** Springer-Kategorien mit Messwert und Schwellen (Regelwerk 4, Springer) */
export const KNIGHT_CATEGORIES: Record<KnightCategory, KnightRule> = {
  zweikaempfer: { label: "Zweikämpfer", metric: "gewonnene Zweikämpfe", stat: "duelsWon", one: 10, two: 17, unit: "" },
  tuersteher: { label: "Türsteher", metric: "Defensivaktionen", stat: "defensiveActions", one: 13, two: 18, unit: "" },
  dauerfeuer: { label: "Dauerfeuer", metric: "Offensivaktionen", stat: "offensiveActions", one: 4, two: 7, unit: "" },
  bollwerk: { label: "Bollwerk", metric: "Zweikampfquote", stat: "duelSuccessPct", one: 70, two: 85, unit: "%" },
  laser: { label: "Laser", metric: "Passgenauigkeit", stat: "passAccuracyPct", one: 92, two: 97, unit: "%" },
  ballmagnet: { label: "Ballmagnet", metric: "Ballkontakte", stat: "touches", one: 75, two: 110, unit: "" },
  raumdeuter: { label: "Raumdeuter", metric: "Raumgewinn", stat: "progressiveDistanceM", one: 70, two: 150, unit: "m" },
  alleingang: { label: "Alleingang", metric: "weitester Sololauf", stat: "longestSoloRunM", one: 20, two: 35, unit: "m" },
  gefahrensucher: { label: "Gefahrensucher", metric: "Expected Goals", stat: "expectedGoals", one: 0.3, two: 0.9, unit: "xG" },
  schallmauer: { label: "Schallmauer", metric: "Höchstgeschwindigkeit", stat: "topSpeedKmh", one: 33.5, two: 35.0, unit: "km/h" },
};

/** Stufen einer Springer-Kategorie */
export const knightTiers = (c: KnightRule): Tier[] => [
  { from: c.one, points: 1 },
  { from: c.two, points: 2 },
];

/** Thesenfelder: Punkte für „trifft ein“ und „trifft nicht ein“ (Regelwerk 2) */
export const FIELD_POINTS: Record<Exclude<ThesisField, "frage">, { hit: number; miss: number }> = {
  plus_minus_3: { hit: 3, miss: -3 },
  minus_plus_3: { hit: -3, miss: 3 },
  plus_1: { hit: 1, miss: 0 },
  minus_1: { hit: -1, miss: 0 },
};

/** ?-Feld je nach Auslosung */
export const QUESTION_POINTS: Record<QuestionValue, { hit: number; miss: number }> = {
  plus_1: { hit: 1, miss: 0 },
  plus_2: { hit: 2, miss: 0 },
  plus_3: { hit: 3, miss: 0 },
  minus_3: { hit: -3, miss: 0 },
  plus_minus_3: { hit: 3, miss: -3 },
};
