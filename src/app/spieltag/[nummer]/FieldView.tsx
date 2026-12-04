import { ClubLogo } from "@/components/ClubLogo";
import { PieceInfo } from "@/components/PieceInfo";
import { PlayerAvatar } from "@/components/PlayerAvatar";
import type { EvalPlayer, loadEvaluation } from "@/lib/matchday/evaluation";
import { formatKickoff, type MatchdayContext, type MatchRow } from "@/lib/matchday/load";
import { confirmableFor } from "@/lib/matchday/single-device";
import type { Manager, PlayerResult, ThesisResult } from "@/lib/scoring/assemble";
import { THESIS_FIELD_ORDER, thesisPoints } from "@/lib/scoring/theses";
import type { Piece, QuestionValue, ThesisField } from "@/lib/scoring/types";
import { knightLine } from "@/lib/ui/piece-rules";
import type { Me } from "@/lib/session";
import { clubLogo } from "@/lib/ui/club";
import { signed } from "@/lib/ui/evaluation";
import { PIECE_LABEL, PIECE_ORDER } from "@/lib/ui/pieces";
import { QUESTION_LABELS } from "@/lib/ui/prep-labels";
import { ThesisConfirm } from "./spielfeld/ThesisConfirm";

type Evaluation = NonNullable<Awaited<ReturnType<typeof loadEvaluation>>>;

const NAME: Record<Manager, string> = { bent: "Bent", bjoern: "Björn" };
const FIELD_LABEL: Record<ThesisField, string> = { plus_minus_3: "+/−3", minus_plus_3: "−/+3", plus_1: "+1", minus_1: "−1", frage: "?-FELD" };
const ptsClass = (n: number) => (n > 0 ? "is-plus" : n < 0 ? "is-minus" : "is-zero");

/**
 * Beide Aufstellungen mit Spielerbildern, Figuren, Vereinslogos und den gesetzten Thesen pro Feld,
 * dazu die Punkte (vorläufig oder final). Einzige Aktion: Thesen bestätigen, wenn man gefragt ist.
 */
export function FieldView({ ctx, ev, me }: { ctx: MatchdayContext; ev: Evaluation; me: Me | null }) {
  const { result: r } = ev;
  const md = ctx.matchday;
  const started = r.status === "laeuft" || r.status === "auswertung" || r.status === "abgeschlossen";
  const closed = r.status === "abgeschlossen";
  // Vor Ende des Drafts: freie Felder dezent als „offen“
  const emptyLabel = started ? "nicht gesetzt" : "offen";

  const empty = (m: Manager, key: string) => (
    <div key={key} className={`field-card field-empty empty-${m}`}>
      <span className="faint">{emptyLabel}</span>
    </div>
  );

  // Figur mit Info-Symbol; beim Springer steht die geloste Kategorie direkt darunter
  const pieceHead = (m: Manager, piece: Piece) => (
    <span className="field-card-tag-wrap">
      <span className={`field-card-tag tag-${m}`}>{PIECE_LABEL[piece]}</span>
      <PieceInfo piece={piece} knight={md.knightCategory} />
    </span>
  );
  const knightNote = (piece: Piece) =>
    piece === "springer" ? <span className={`knight-line${md.knightCategory ? "" : " is-open"}`}>{knightLine(md.knightCategory)}</span> : null;

  const playerCard = (m: Manager, p: PlayerResult | undefined, piece: Piece) => {
    const key = piece;
    if (!p)
      return (
        <div key={key} className={`field-card field-empty empty-${m}`}>
          <div className="field-card-top">{pieceHead(m, piece)}</div>
          {knightNote(piece)}
          <span className="faint">{emptyLabel}</span>
        </div>
      );
    const info = ev.players.get(p.playerId);
    const lines = p.score.lines.filter((l) => l.points !== 0 || l.label === "Nicht eingesetzt" || l.label.endsWith("Gegentore"));
    return (
      <div key={key} className={`field-card card-${m}`}>
        <div className="field-card-top">
          {pieceHead(m, p.piece)}
          <span className="field-card-meta with-logo">
            {info?.club && <ClubLogo club={info.club.logo} size={16} decorative fallback="dot" />}
            {info ? `${info.position ?? ""} · ${info.club?.code ?? ""}` : ""}
          </span>
        </div>
        {knightNote(p.piece)}
        <div className="field-card-player">
          {info && <Kit p={info} />}
          <span className="field-card-name">{(info?.shortName ?? `Spieler #${p.playerId}`).toUpperCase()}</span>
        </div>
        <div className="field-card-bottom">
          <span className="field-card-note">
            {!started ? "wartet auf Anstoß" : lines.length ? lines.map((l) => (l.points ? `${l.label} ${signed(l.points)}` : l.label)).join(" · ") : "ohne Ertrag"}
          </span>
          <span className={`field-pts ${ptsClass(p.score.points)}`}>{started ? signed(p.score.points) : "–"}</span>
        </div>
      </div>
    );
  };

  const thesisCard = (m: Manager, t: ThesisResult | undefined, field: ThesisField) => {
    if (!t) return empty(m, field);
    const info = ev.theses.get(t.thesisId);
    const head = field === "frage" && md.questionValue ? `?-FELD ${QUESTION_LABELS[md.questionValue as QuestionValue]}` : FIELD_LABEL[field];
    const both = t.confirmedBent && t.confirmedBjoern;
    const waiting: Manager[] = t.outcome === null ? [] : (["bent", "bjoern"] as const).filter((x) => !(x === "bent" ? t.confirmedBent : t.confirmedBjoern));
    const tentative =
      t.outcome === null || (field === "frage" && !md.questionValue)
        ? null
        : thesisPoints(field, { outcome: t.outcome, confirmedBent: true, confirmedBjoern: true }, md.questionValue);
    const state = t.outcome === null ? (started ? "offen" : "") : t.outcome ? "eingetroffen" : "nicht eingetroffen";
    // Für wen darf dieses Gerät bestätigen? (im Ein-Gerät-Modus der Admin auch für Björn)
    const canFor = closed ? [] : confirmableFor({ mySlot: me?.slot ?? null, isAdmin: !!me?.isAdmin, singleDevice: md.singleDevice }, waiting);
    const sharedNote = (["bent", "bjoern"] as const).filter((x) => (x === "bent" ? t.sharedBent : t.sharedBjoern));
    return (
      <div key={field} className={`field-card card-${m} ${t.outcome === null ? "" : both ? "is-resolved" : "is-pending"}`}>
        <div className="field-card-top">
          <span className={`field-card-tag tag-${m}`}>{head}</span>
          <span className="field-card-meta">{info?.label}</span>
        </div>
        <span className="field-thesis-text">{info?.text}</span>
        <div className="field-card-bottom">
          <span className="field-card-note">
            {state}
            {waiting.length > 0 && ` · wartet auf ${waiting.map((x) => NAME[x]).join(" und ")}`}
            {sharedNote.length > 0 && <span className="shared-note"> · {sharedNote.map((x) => NAME[x]).join(" und ")} am gemeinsamen Gerät bestätigt</span>}
          </span>
          <span className={`field-pts ${t.points !== null ? ptsClass(t.points) : "is-tentative"}`}>
            {t.points !== null ? signed(t.points) : tentative !== null ? `vorl. ${signed(tentative)}` : "–"}
          </span>
        </div>
        {canFor.map((x) => (
          <ThesisConfirm key={x} thesisId={t.thesisId} outcome={t.outcome!} as={x === me?.slot ? undefined : x} name={canFor.length > 1 || x !== me?.slot ? NAME[x] : undefined} />
        ))}
      </div>
    );
  };

  const playersRow = (m: Manager) => <div className="draft-row">{PIECE_ORDER.map((piece) => playerCard(m, r[m].players.find((p) => p.piece === piece), piece))}</div>;
  const thesesRow = (m: Manager) => <div className="draft-row">{THESIS_FIELD_ORDER.map((f) => thesisCard(m, r[m].theses.find((t) => t.field === f), f))}</div>;
  const total = ev.season.bent + ev.season.bjoern;
  const share = total > 0 ? Math.round((ev.season.bent / total) * 100) : 50;

  return (
    <div className="field-layout">
      <section className="field-main">
        <div className="draft-scroll">
          <div className="draft-board">
            {playersRow("bent")}
            {thesesRow("bent")}
            <div className="vs-bar">
              <div className={`vs-side vs-bent ${closed && r.winner === "bent" ? "is-turn" : ""}`}>
                <span className="vs-state">{started ? `${signed(r.bent.total)} Punkte` : ""}</span>
                <span className="vs-name">BENT</span>
              </div>
              <div className="vs-mid">VS</div>
              <div className={`vs-side vs-bjoern ${closed && r.winner === "bjoern" ? "is-turn" : ""}`}>
                <span className="vs-name">BJÖRN</span>
                <span className="vs-state">{started ? `${signed(r.bjoern.total)} Punkte` : ""}</span>
              </div>
            </div>
            {thesesRow("bjoern")}
            {playersRow("bjoern")}
          </div>
        </div>
        {started && !closed && (
          <span className="muted" style={{ fontSize: 13 }}>
            Thesen zählen erst, wenn beide das Ergebnis bestätigt haben („vorl.“ = vorläufig). Punkte aktualisieren sich live.
          </span>
        )}
      </section>

      <aside className="field-aside">
        <div className="panel field-total">
          <span className="label-small muted">
            GESAMT NACH {ev.season.played} {ev.season.played === 1 ? "SPIELTAG" : "SPIELTAGEN"}
          </span>
          <div className="field-total-row">
            <span style={{ color: "var(--bent-light)" }}>Bent</span>
            <strong>{ev.season.bent}</strong>
          </div>
          <div className="field-total-bar" aria-hidden="true">
            <div style={{ width: `${share}%`, background: "var(--bent)" }} />
            <div style={{ width: `${100 - share}%`, background: "var(--bjoern)" }} />
          </div>
          <div className="field-total-row">
            <span style={{ color: "var(--bjoern-light)" }}>Björn</span>
            <strong>{ev.season.bjoern}</strong>
          </div>
        </div>
        <div className="panel field-fixtures">
          <span className="label-small muted">SPIELE</span>
          {ctx.matches.map((m) => (
            <Fixture key={m.id} m={m} now={ctx.now} />
          ))}
        </div>
      </aside>
    </div>
  );
}

function Kit({ p }: { p: EvalPlayer }) {
  return <PlayerAvatar photoUrl={p.photoUrl} primary={p.club?.primary ?? "#2A312E"} secondary={p.club?.secondary ?? "#ECEFED"} number={p.number} size={56} jerseyWidth={48} />;
}

function Fixture({ m, now }: { m: MatchRow; now: number }) {
  const hasScore = m.home_goals !== null && m.away_goals !== null;
  const live = !m.is_finished && Date.parse(m.kickoff) <= now;
  return (
    <div className="fixture">
      <span className="fixture-team with-logo">
        <ClubLogo club={clubLogo(m.home)} size={18} decorative fallback="dot" />
        {m.home.code}
      </span>
      <span className={`fixture-score ${live ? "is-live" : ""} ${hasScore ? "" : "is-time"}`} title={live ? "läuft" : undefined}>
        {hasScore ? `${m.home_goals} : ${m.away_goals}` : formatKickoff(m.kickoff)}
      </span>
      <span className="fixture-team with-logo" style={{ justifyContent: "flex-end" }}>
        {m.away.code}
        <ClubLogo club={clubLogo(m.away)} size={18} decorative fallback="dot" />
      </span>
    </div>
  );
}
