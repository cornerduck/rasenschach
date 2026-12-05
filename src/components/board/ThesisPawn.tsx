import type { QuestionValue, ThesisField } from "@/lib/scoring/types";
import { QUESTION_LABELS } from "@/lib/ui/prep-labels";

type Manager = "bent" | "bjoern";

const FIELD_SHORT: Record<ThesisField, string> = { plus_minus_3: "+/−3", minus_plus_3: "−/+3", plus_1: "+1", minus_1: "−1", frage: "?" };

/** „+/−3“, „?-Feld +2“ */
export function fieldLabel(f: ThesisField, q: QuestionValue | null): string {
  if (f === "frage") return q ? `? ${QUESTION_LABELS[q]}` : "?-Feld";
  return FIELD_SHORT[f];
}

/**
 * Thesenfeld als Bauer: Feld, Kurztext und Punkte. Leer: dezenter Platzhalter mit dem Feld,
 * pulsiert, wenn dieser Spieler im Thesen-Draft am Zug ist.
 */
export function ThesisPawn({
  owner,
  field,
  text,
  tag,
  points,
  note,
  empty = false,
  pulse = false,
  tone,
}: {
  owner: Manager;
  field: string;
  text?: string;
  tag?: string;
  points?: string;
  note?: string;
  empty?: boolean;
  pulse?: boolean;
  /** Ergebnis: eingetroffen, nicht eingetroffen oder offen */
  tone?: "hit" | "miss" | "open";
}) {
  return (
    <div className={`pawn pawn-${owner}${empty ? " is-empty" : ""}${pulse ? " is-pulse" : ""}${tone ? ` is-${tone}` : ""}`} title={text}>
      <span className="pawn-top">
        <span className="pawn-field">{field}</span>
        {tag && <span className="pawn-tag">{tag}</span>}
        {points && <span className="pawn-pts">{points}</span>}
      </span>
      {text ? <span className="pawn-text">{text}</span> : <span className="pawn-empty">{empty ? "frei" : ""}</span>}
      {note && <span className="pawn-note">{note}</span>}
    </div>
  );
}
