import { KNIGHT_CATEGORIES } from "@/lib/scoring/rules";
import { knightThresholds, podiumText, questionExplain } from "./piece-rules";
import type { KnightCategory, QuestionValue } from "@/lib/scoring/types";

/** Reihenfolge der Felder auf dem ?-Rad (wie im Entwurf) */
export const QUESTION_ORDER: QuestionValue[] = ["plus_minus_3", "plus_1", "plus_2", "plus_3", "minus_3"];
export const QUESTION_LABELS: Record<QuestionValue, string> = {
  plus_minus_3: "±3",
  plus_1: "+1",
  plus_2: "+2",
  plus_3: "+3",
  minus_3: "−3",
};
export const QUESTION_EXPLAIN = Object.fromEntries(QUESTION_ORDER.map((q) => [q, questionExplain(q)])) as Record<QuestionValue, string>;

/** Kurzerklärung unter dem ?-Feld, wie bei den festen Feldern */
export const QUESTION_SHORT: Record<QuestionValue, string> = {
  plus_minus_3: "WAHRSCHEINLICH",
  plus_1: "WAHRSCHEINLICH",
  plus_2: "WAHRSCHEINLICH",
  plus_3: "WAHRSCHEINLICH",
  minus_3: "UNWAHRSCHEINLICH",
};

/** Reihenfolge der Kategorien auf dem Springer-Rad (wie im Entwurf) */
export const KNIGHT_ORDER: KnightCategory[] = [
  "ballmagnet",
  "raumdeuter",
  "alleingang",
  "gefahrensucher",
  "schallmauer",
  "zweikaempfer",
  "tuersteher",
  "dauerfeuer",
  "bollwerk",
  "laser",
];

/** Springer-Kategorie unter dem Rad, aus den zentralen Regeln */
export function knightExplain(c: KnightCategory): string {
  const k = KNIGHT_CATEGORIES[c];
  return `${k.metric}: ${knightThresholds(k).replace(", ", " · ")} · ligaweit ${podiumText()}`;
}
