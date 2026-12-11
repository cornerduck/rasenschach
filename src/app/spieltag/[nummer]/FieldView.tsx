import type { ReactNode } from "react";
import type { Focus } from "@/components/board/BoardFocus";
import { BoardMiddle, ChessBoard } from "@/components/board/ChessBoard";
import { MatchdayGrid } from "@/components/board/MatchdayGrid";
import { ThesesBox, type ThesisItem } from "@/components/board/ThesesBox";
import { fieldLabel, ThesisPawn } from "@/components/board/ThesisPawn";
import { ClubLogo } from "@/components/ClubLogo";
import { PlayerCard, PlayerCardEmpty } from "@/components/PlayerCard";
import type { Evaluation } from "@/lib/matchday/evaluation";
import type { MatchdayContext } from "@/lib/matchday/load";
import type { ValueEditorData } from "@/lib/matchday/value-editor";
import type { Manager, PlayerResult } from "@/lib/scoring/assemble";
import { THESIS_FIELD_ORDER } from "@/lib/scoring/theses";
import type { Piece } from "@/lib/scoring/types";
import { signed } from "@/lib/ui/evaluation";
import { PIECE_LABEL, PIECE_ORDER } from "@/lib/ui/pieces";
import type { PawnData } from "./MatchdayView";
import { EditablePlayer } from "./spielfeld/PlayerValuesDialog";
import { ResolvablePawn } from "./spielfeld/ResolvablePawn";

const NAME: Record<Manager, string> = { bent: "Bent", bjoern: "Björn" };

/**
 * Brett nach dem Draft: beide Aufstellungen mit Punkten, die Thesen als Bauernreihe, rechts
 * nur die nicht gesetzten Thesen. Für Bent (editor gesetzt) nach dem Anstoß zusätzlich:
 * Klick auf eine Karte öffnet die Werte, ✓/✗ an den Thesen löst sie auf.
 */
export function FieldView({
  ctx,
  ev,
  left,
  items,
  pawns,
  editor,
  focus = null,
}: {
  ctx: MatchdayContext;
  ev: Evaluation;
  left: ReactNode;
  items: ThesisItem[];
  pawns: Record<Manager, Record<string, PawnData>>;
  /** nur für Bent */
  editor: ValueEditorData | null;
  /** zwischen den Drafts schon auf die Spieler schauen */
  focus?: Focus;
}) {
  const { result: r } = ev;
  const md = ctx.matchday;
  const started = r.status === "laeuft" || r.status === "auswertung" || r.status === "abgeschlossen";
  const closed = r.status === "abgeschlossen";
  // Vor Ende des Drafts: freie Felder dezent als „offen“
  const emptyLabel = started ? "nicht gesetzt" : "offen";
  const canEdit = !!editor && started;

  const playerCard = (m: Manager, p: PlayerResult | undefined, piece: Piece) => {
    if (!p) return <PlayerCardEmpty key={piece} owner={m} piece={piece} knight={md.knightCategory} label={emptyLabel} />;
    const info = ev.players.get(p.playerId);
    const lines = p.score.lines.filter((l) => l.points !== 0 || l.label === "Nicht eingesetzt" || l.label.endsWith("Gegentore"));
    const detail = !started ? "wartet auf Anstoß" : lines.length ? lines.map((l) => (l.points ? `${l.label} ${signed(l.points)}` : l.label)).join(" · ") : "ohne Ertrag";
    const name = info?.shortName ?? `Spieler #${p.playerId}`;
    const card = (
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
        points={started ? signed(p.score.points) : "–"}
        pointsNote={started ? (closed ? "final" : "vorl.") : undefined}
        detail={detail}
      />
    );
    const values = editor?.players.get(p.playerId);
    if (!canEdit || !values) return <span key={piece} className="pcard-slot">{card}</span>;
    return (
      <EditablePlayer
        key={piece}
        matchdayId={md.id}
        playerId={p.playerId}
        title={info?.name ?? name}
        subtitle={`${NAME[m]} · ${PIECE_LABEL[p.piece]}${info?.club ? ` · ${info.club.name}` : ""}`}
        values={values.values}
        weekly={values.weekly}
        points={signed(p.score.points)}
        locked={closed}
      >
        {card}
      </EditablePlayer>
    );
  };

  const pawn = (m: Manager, f: (typeof THESIS_FIELD_ORDER)[number]) => {
    const t = pawns[m][f];
    if (!t) return <ThesisPawn key={f} owner={m} field={fieldLabel(f, md.questionValue)} empty />;
    const res = r[m].theses.find((x) => x.field === f);
    if (canEdit && !closed && res) {
      return (
        <ResolvablePawn
          key={f}
          owner={m}
          thesisId={res.thesisId}
          fieldKey={f}
          field={t.field}
          text={t.text}
          tag={t.tag}
          outcome={res.outcome}
          questionValue={md.questionValue}
        />
      );
    }
    return <ThesisPawn key={f} owner={m} field={t.field} text={t.text} tag={t.tag} points={started ? t.points : undefined} tone={started ? (t.tone ?? "open") : undefined} />;
  };

  const middle = (
    <BoardMiddle bent={<span className="mid-pts">{started ? signed(r.bent.total) : ""}</span>} bjoern={<span className="mid-pts">{started ? signed(r.bjoern.total) : ""}</span>}>
      <span className="mid-note">
        {!started ? "Aufstellungen stehen · warten auf den Anstoß" : closed ? (r.winner ? `Spieltagssieg ${NAME[r.winner]}` : "Unentschieden") : "vorläufig"}
        {canEdit && !closed && <span className="faint mid-hint"> · Karte anklicken: Werte · ✓/✗: These auflösen</span>}
        <span className="faint">
          {" "}
          · Saison {ev.season.bent} : {ev.season.bjoern}
        </span>
      </span>
    </BoardMiddle>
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
