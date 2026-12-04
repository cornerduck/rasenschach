import type { KnightCategory, Piece } from "@/lib/scoring/types";
import { pieceRules } from "@/lib/ui/piece-rules";

/**
 * Info-Symbol an einer Figur: Tippen/Klicken öffnet die Punkteregeln (Popover, schließt mit
 * Esc oder Klick daneben); beim Überfahren mit der Maus zeigt der Browser sie als Hinweis.
 */
export function PieceInfo({ piece, knight, matchdayId }: { piece: Piece; knight: KnightCategory | null; matchdayId?: number }) {
  const r = pieceRules(piece, knight);
  const id = `rules-${piece}-${matchdayId ?? 0}`;
  return (
    <>
      <button type="button" className="piece-info" popoverTarget={id} aria-label={`Punkteregeln ${r.title}`} title={[r.title, ...r.lines].join("\n")}>
        i
      </button>
      <div id={id} popover="auto" className="piece-rules">
        <strong>{r.title}</strong>
        <ul>
          {r.lines.map((l) => (
            <li key={l}>{l}</li>
          ))}
        </ul>
        <button type="button" className="btn btn-secondary btn-small" popoverTarget={id} popoverTargetAction="hide">
          Schließen
        </button>
      </div>
    </>
  );
}
