import type { ReactNode } from "react";

/**
 * Drei Spalten auf dem Laptop, alle so hoch wie das Brett: links Partien/Tabelle, Mitte das
 * Brett, rechts Thesen (im Spieler-Draft die Spielerliste). Inhalte scrollen in ihrer Box,
 * die Seite selbst nicht. Auf dem Handy untereinander: Brett, rechts, links.
 */
export function MatchdayGrid({ left, board, right }: { left: ReactNode; board: ReactNode; right: ReactNode }) {
  return (
    <div className="md-grid">
      <div className="md-col md-left">{left}</div>
      <div className="md-col md-center">{board}</div>
      <div className="md-col md-right">{right}</div>
    </div>
  );
}
