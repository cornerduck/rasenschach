"use client";

import { useId } from "react";
import type { KnightCategory, Piece } from "@/lib/scoring/types";
import { pieceRules } from "@/lib/ui/piece-rules";

/**
 * Info-Symbol an einer Figur: Antippen bzw. Klicken öffnet eine kleine Karte mit den
 * Punkteregeln (schließt mit Esc, „Schließen“ oder Tippen daneben). Texte kommen aus den
 * zentralen Regeln, dieselben Zahlen wie die Punkteberechnung.
 */
export function PieceInfo({ piece, knight }: { piece: Piece; knight: KnightCategory | null; matchdayId?: number }) {
  const r = pieceRules(piece, knight);
  const id = `regeln-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  return (
    <>
      <button
        type="button"
        className="piece-info"
        popoverTarget={id}
        aria-label={`Punkteregeln ${r.title}`}
        title={[r.title, ...r.lines].join("\n")}
        onClick={(e) => e.stopPropagation()}
      >
        i
      </button>
      <div id={id} popover="auto" className="piece-rules" onClick={(e) => e.stopPropagation()}>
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
