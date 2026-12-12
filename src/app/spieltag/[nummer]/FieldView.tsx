import type { ReactNode } from "react";
import type { Focus } from "@/components/board/BoardFocus";
import { PlayerDetail, ThesisDetail } from "@/components/board/BoardDetails";
import { BoardMiddle, ChessBoard } from "@/components/board/ChessBoard";
import { MatchdayGrid } from "@/components/board/MatchdayGrid";
import { ThesesBox, type ThesisItem } from "@/components/board/ThesesBox";
import { fieldLabel, ThesisPawn } from "@/components/board/ThesisPawn";
import { ClubLogo } from "@/components/ClubLogo";
import { PlayerCard, PlayerCardEmpty } from "@/components/PlayerCard";
import type { Evaluation } from "@/lib/matchday/evaluation";
import type { MatchdayContext } from "@/lib/matchday/load";
import type { Manager, PlayerResult } from "@/lib/scoring/assemble";
import { THESIS_FIELD_ORDER } from "@/lib/scoring/theses";
import type { Piece } from "@/lib/scoring/types";
import { breakdownLines, plain } from "@/lib/ui/board-text";
import { signed } from "@/lib/ui/evaluation";
import { PIECE_ORDER } from "@/lib/ui/pieces";
import type { PawnData } from "./MatchdayView";

const NAME: Record<Manager, string> = { bent: "Bent", bjoern: "Björn" };

/**
 * Brett nach dem Draft: beide Aufstellungen, die Thesen als Bauernreihe, rechts nur die nicht
 * gesetzten Thesen. Punkte und Thesen-Ergebnisse erscheinen erst, wenn Bent den Spieltag
 * abgeschlossen hat. Eingetragen wird nur im Admin-Bereich.
 */
export function FieldView({
  ctx,
  ev,
  left,
  items,
  pawns,
  focus = null,
}: {
  ctx: MatchdayContext;
  ev: Evaluation;
  left: ReactNode;
  items: ThesisItem[];
  pawns: Record<Manager, Record<string, PawnData>>;
  /** zwischen den Drafts schon auf die Spieler schauen */
  focus?: Focus;
}) {
  const { result: r } = ev;
  const md = ctx.matchday;
  const started = r.status === "laeuft" || r.status === "auswertung" || r.status === "abgeschlossen";
  const closed = r.status === "abgeschlossen";
  // Vor Ende des Drafts: freie Felder dezent als „offen“
  const emptyLabel = started ? "nicht gesetzt" : "offen";

  const playerCard = (m: Manager, p: PlayerResult | undefined, piece: Piece) => {
    if (!p) return <PlayerCardEmpty key={piece} owner={m} piece={piece} knight={md.knightCategory} label={emptyLabel} />;
    const info = ev.players.get(p.playerId);
    const name = info?.shortName ?? `Spieler #${p.playerId}`;
    return (
      <PlayerDetail
        key={piece}
        owner={m}
        piece={p.piece}
        knight={md.knightCategory}
        name={info?.name ?? name}
        club={info?.club?.name ?? null}
        photoUrl={info?.photoUrl ?? null}
        breakdown={closed ? { lines: breakdownLines(p.score), total: signed(p.score.points) } : null}
      >
        <PlayerCard
          owner={m}
          piece={p.piece}
          knight={md.knightCategory}
          name={name}
          clubCode={info?.club?.code}
          logo={info?.club ? <ClubLogo club={info.club.logo} size={14} decorative fallback="dot" /> : null}
          photoUrl={info?.photoUrl ?? null}
          primary={info?.club?.primary ?? "#2A312E"}
          secondary={info?.club?.secondary ?? "#ECEFED"}
          number={info?.number ?? null}
          points={closed ? signed(p.score.points) : undefined}
          info={false}
        />
      </PlayerDetail>
    );
  };

  const pawn = (m: Manager, f: (typeof THESIS_FIELD_ORDER)[number]) => {
    const t = pawns[m][f];
    if (!t) return <ThesisPawn key={f} owner={m} field={fieldLabel(f, md.questionValue)} empty />;
    const res = r[m].theses.find((x) => x.field === f);
    return (
      <ThesisDetail
        key={f}
        owner={m}
        field={t.field}
        tag={t.tag}
        text={t.text}
        result={closed && res ? { hit: res.outcome, points: res.points != null ? signed(res.points) : null } : null}
      >
        <ThesisPawn owner={m} field={t.field} text={t.text} tag={t.tag} points={closed ? t.points : undefined} tone={closed ? t.tone : undefined} />
      </ThesisDetail>
    );
  };

  const middle = closed ? (
    <>
      <span />
      <span className="mid-final">
        <span className="mid-score">
          <span className="name-bent">Bent</span>
          <strong>
            {plain(r.bent.total)} : {plain(r.bjoern.total)}
          </strong>
          <span className="name-bjoern">Björn</span>
        </span>
        <span className={`mid-result${r.winner ? ` c-${r.winner}` : ""}`}>· {r.winner ? `Sieg ${NAME[r.winner]}` : "Unentschieden"}</span>
      </span>
      <span />
    </>
  ) : (
    <BoardMiddle />
  );

  return (
    <MatchdayGrid
      left={left}
      board={
        <ChessBoard
          players={{
            bent: PIECE_ORDER.map((piece) => playerCard("bent", r.bent.players.find((p) => p.piece === piece), piece)),
            bjoern: PIECE_ORDER.map((piece) => playerCard("bjoern", r.bjoern.players.find((p) => p.piece === piece), piece)),
          }}
          theses={{ bent: THESIS_FIELD_ORDER.map((f) => pawn("bent", f)), bjoern: THESIS_FIELD_ORDER.map((f) => pawn("bjoern", f)) }}
          middle={middle}
          focus={focus}
        />
      }
      right={<ThesesBox items={items} />}
    />
  );
}
