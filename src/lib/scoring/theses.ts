import { FIELD_POINTS, QUESTION_POINTS } from "./rules";
import type { QuestionValue, ThesisField } from "./types";

/** Reihenfolge der Thesenfelder von links nach rechts, überall gleich (Draft, Spielfeld, Auswertung, Statistik) */
export const THESIS_FIELD_ORDER: ThesisField[] = ["minus_plus_3", "minus_1", "frage", "plus_1", "plus_minus_3"];

export const THESIS_FIELD_LABELS: Record<ThesisField, string> = {
  plus_minus_3: "+/−3",
  minus_plus_3: "−/+3",
  plus_1: "+1",
  minus_1: "−1",
  frage: "?-Feld",
};

export interface ThesisResolution {
  /** true = eingetroffen, false = nicht eingetroffen, null = noch offen */
  outcome: boolean | null;
  confirmedBent: boolean;
  confirmedBjoern: boolean;
}

/** Eine These zählt erst, wenn ein Ergebnis feststeht und beide bestätigt haben. */
export function isThesisScored(r: ThesisResolution): boolean {
  return r.outcome !== null && r.confirmedBent && r.confirmedBjoern;
}

/**
 * Punkte einer gesetzten These. Gibt null zurück, solange sie nicht gewertet ist.
 * Das ?-Feld braucht den gelosten Wert des Spieltags.
 */
export function thesisPoints(
  field: ThesisField,
  resolution: ThesisResolution,
  questionValue: QuestionValue | null,
): number | null {
  if (!isThesisScored(resolution)) return null;
  let table: { hit: number; miss: number };
  if (field === "frage") {
    if (!questionValue) throw new Error("?-Feld ohne gelosten Wert");
    table = QUESTION_POINTS[questionValue];
  } else {
    table = FIELD_POINTS[field];
  }
  return resolution.outcome ? table.hit : table.miss;
}
