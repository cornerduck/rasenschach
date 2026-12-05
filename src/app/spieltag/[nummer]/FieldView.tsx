import type { ReactNode } from "react";
import { BoardMiddle, ChessBoard } from "@/components/board/ChessBoard";
import { MatchdayGrid } from "@/components/board/MatchdayGrid";
import { ThesesBox, type ThesisItem } from "@/components/board/ThesesBox";
import { fieldLabel, ThesisPawn } from "@/components/board/ThesisPawn";
import { ClubLogo } from "@/components/ClubLogo";
import { PlayerCard, PlayerCardEmpty } from "@/components/PlayerCard";
import type { loadEvaluation } from "@/lib/matchday/evaluation";
import type { MatchdayContext } from "@/lib/matchday/load";
import { confirmableFor } from "@/lib/matchday/single-device";
import type { Manager, PlayerResult } from "@/lib/scoring/assemble";
import { THESIS_FIELD_ORDER, thesisPoints } from "@/lib/scoring/theses";
import type { Piece } from "@/lib/scoring/types";
import type { Me } from "@/lib/session";
import { signed } from "@/lib/ui/evaluation";
import { PIECE_ORDER } from "@/lib/ui/pieces";
import type { PawnData } from "./MatchdayView";
import { ThesisConfirm } from "./spielfeld/ThesisConfirm";

type Evaluation = NonNullable<Awaited<ReturnType<typeof loadEvaluation>>>;

const NAME: Record<Manager, string> = { bent: "Bent", bjoern: "Björn" };

/**
 * Brett nach dem Draft: beide Aufstellungen mit Punkten (vorläufig oder final), die Thesen
 * als Bauernreihe und rechts in der Thesen-Box. Einzige Aktion: Thesen bestätigen, wenn man
 * gefragt ist (im Ein-Gerät-Modus darf Bent auch für Björn bestätigen).
 */
export function FieldView({
  ctx,
  ev,
  me,
  left,
  items,
  pawns,
}: {
  ctx: MatchdayContext;
  ev: Evaluation;
  me: Me | null;
  left: ReactNode;
  items: ThesisItem[];
  pawns: Record<Manager, Record<string, PawnData>>;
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
    const lines = p.score.lines.filter((l) => l.points !== 0 || l.label === "Nicht eingesetzt" || l.label.endsWith("Gegentore"));
    const detail = !started ? "wartet auf Anstoß" : lines.length ? lines.map((l) => (l.points ? `${l.label} ${signed(l.points)}` : l.label)).join(" · ") : "ohne Ertrag";
    return (
      <PlayerCard
        key={piece}
        owner={m}
        piece={p.piece}
        knight={md.knightCategory}
        name={info?.shortName ?? `Spieler #${p.playerId}`}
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
  };

  const pawn = (m: Manager, f: (typeof THESIS_FIELD_ORDER)[number]) => {
    const t = pawns[m][f];
    if (!t) return <ThesisPawn key={f} owner={m} field={fieldLabel(f, md.questionValue)} empty />;
    const res = r[m].theses.find((x) => x.field === f);
    const tentative =
      res && res.points === null && res.outcome !== null && (f !== "frage" || md.questionValue)
        ? thesisPoints(f, { outcome: res.outcome, confirmedBent: true, confirmedBjoern: true }, md.questionValue)
        : null;
    const points = t.points ?? (tentative !== null ? `vorl. ${signed(tentative)}` : undefined);
    return <ThesisPawn key={f} owner={m} field={t.field} text={t.text} tag={t.tag} points={started ? points : undefined} tone={started ? (t.tone ?? "open") : undefined} />;
  };

  // Thesen-Box: Stand jeder gesetzten These und, wo nötig, Bestätigen-Knöpfe
  const byThesis = new Map((["bent", "bjoern"] as const).flatMap((m) => r[m].theses.map((t) => [t.thesisId, t] as const)));
  const boxItems: ThesisItem[] = items.map((it) => {
    const t = byThesis.get(it.id);
    if (!t || !started) return it;
    const waiting: Manager[] = t.outcome === null ? [] : (["bent", "bjoern"] as const).filter((x) => !(x === "bent" ? t.confirmedBent : t.confirmedBjoern));
    const canFor = closed ? [] : confirmableFor({ mySlot: me?.slot ?? null, isAdmin: !!me?.isAdmin, singleDevice: md.singleDevice }, waiting);
    const shared = (["bent", "bjoern"] as const).filter((x) => (x === "bent" ? t.sharedBent : t.sharedBjoern));
    const state = t.outcome === null ? "offen" : t.outcome ? "eingetroffen" : "nicht eingetroffen";
    return {
      ...it,
      note: (
        <>
          {state}
          {waiting.length > 0 && ` · wartet auf ${waiting.map((x) => NAME[x]).join(" und ")}`}
          {shared.length > 0 && ` · ${shared.map((x) => NAME[x]).join(" und ")} am gemeinsamen Gerät bestätigt`}
        </>
      ),
      extra: canFor.length ? (
        <div className="ti-actions">
          {canFor.map((x) => (
            <ThesisConfirm key={x} thesisId={t.thesisId} outcome={t.outcome!} as={x === me?.slot ? undefined : x} name={canFor.length > 1 || x !== me?.slot ? NAME[x] : undefined} />
          ))}
        </div>
      ) : undefined,
    };
  });
  const open = boxItems.filter((it) => it.extra).length;

  const middle = (
    <BoardMiddle bent={<span className="mid-pts">{started ? signed(r.bent.total) : ""}</span>} bjoern={<span className="mid-pts">{started ? signed(r.bjoern.total) : ""}</span>}>
      <span className="mid-note">
        {!started
          ? "Aufstellungen stehen · warten auf den Anstoß"
          : closed
            ? r.winner
              ? `Spieltagssieg ${NAME[r.winner]}`
              : "Unentschieden"
            : "vorläufig · Thesen zählen erst nach beider Bestätigung"}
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
        />
      }
      right={<ThesesBox items={boxItems} hint={open ? `${open} ${open === 1 ? "These wartet" : "Thesen warten"} auf Bestätigung.` : undefined} />}
    />
  );
}
