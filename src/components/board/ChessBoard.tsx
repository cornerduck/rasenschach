import type { ReactNode } from "react";
import { FocusBoard, type Focus } from "./BoardFocus";

type Manager = "bent" | "bjoern";

/**
 * Brett im Schach-Look: Björn oben, Bent unten (wie zwei Seiten beim Schach). Hinten die
 * Spielerkarten, davor die Thesen als Bauernreihe, in der Mitte eine schmale Zeile.
 */
export function ChessBoard({
  players,
  theses,
  middle,
  focus = null,
}: {
  players: Record<Manager, ReactNode[]>;
  theses: Record<Manager, ReactNode[]>;
  middle: ReactNode;
  /** Thesen-Draft: nur Thesen, Spieler-Draft: nur Spieler, sonst alles */
  focus?: Focus;
}) {
  return (
    <FocusBoard focus={focus}>
      <div
        className="chess-row row-players cr-bjoern"
        aria-label="Björns Spieler"
      >
        {players.bjoern}
      </div>
      <div className="chess-row row-pawns cr-bjoern" aria-label="Björns Thesen">
        {theses.bjoern}
      </div>
      <div className="chess-mid">{middle}</div>
      <div className="chess-row row-pawns cr-bent" aria-label="Bents Thesen">
        {theses.bent}
      </div>
      <div className="chess-row row-players cr-bent" aria-label="Bents Spieler">
        {players.bent}
      </div>
    </FocusBoard>
  );
}

/** Mittelzeile: links Bent, rechts Björn, dazwischen Stand oder Draft-Reihenfolge */
export function BoardMiddle({
  bent,
  bjoern,
  children,
}: {
  bent?: ReactNode;
  bjoern?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <>
      <span className="mid-side mid-bent">
        <span className="mid-name">BENT</span>
        {bent}
      </span>
      <span className="mid-center">{children}</span>
      <span className="mid-side mid-bjoern">
        {bjoern}
        <span className="mid-name">BJÖRN</span>
      </span>
    </>
  );
}
