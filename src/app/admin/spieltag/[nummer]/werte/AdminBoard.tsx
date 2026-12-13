import { fieldLabel, ThesisPawn } from "@/components/board/ThesisPawn";
import { ClubLogo } from "@/components/ClubLogo";
import { PlayerCard, PlayerCardEmpty } from "@/components/PlayerCard";
import type { Evaluation } from "@/lib/matchday/evaluation";
import type { MatchdayContext } from "@/lib/matchday/load";
import type { ValueEditorData } from "@/lib/matchday/value-editor";
import type { Manager } from "@/lib/scoring/assemble";
import { THESIS_FIELD_ORDER } from "@/lib/scoring/theses";
import { signed } from "@/lib/ui/evaluation";
import { PIECE_LABEL, PIECE_ORDER } from "@/lib/ui/pieces";
import { LeagueButton } from "./LeagueDialog";
import { EditablePlayer } from "./PlayerValuesDialog";
import { ResolvablePawn } from "./ResolvablePawn";

const NAME: Record<Manager, string> = { bent: "Bent", bjoern: "Björn" };

/**
 * Nur Bent: beide Aufstellungen wie auf dem Spielfeld, aber zum Eintragen. Klick auf eine
 * Karte öffnet die Werte dieser Figur, ✓/✗/↺ an den Thesen löst sie auf, „Ligaweit eintragen“
 * öffnet die ligaweiten Werte. Die Punkte hier sieht nur Bent, die Hauptansicht zeigt sie erst
 * nach dem Abschließen.
 */
export function AdminBoard({ ctx, ev, editor, locked }: { ctx: MatchdayContext; ev: Evaluation; editor: ValueEditorData; locked: boolean }) {
  const md = ctx.matchday;
  const r = ev.result;

  const row = (m: Manager) => (
    <div className="admin-board-side" key={m}>
      <div className="admin-board-head">
        <span className={`admin-board-name name-${m}`}>{NAME[m]}</span>
        <span className="admin-board-pts">{signed(r[m].total)}</span>
      </div>
      <div className="admin-board-row admin-board-cards">
        {PIECE_ORDER.map((piece) => {
          const p = r[m].players.find((x) => x.piece === piece);
          if (!p) return <PlayerCardEmpty key={piece} owner={m} piece={piece} knight={md.knightCategory} label="nicht gesetzt" />;
          const info = ev.players.get(p.playerId);
          const name = info?.shortName ?? `Spieler #${p.playerId}`;
          const values = editor.players.get(p.playerId);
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
              points={signed(p.score.points)}
            />
          );
          if (!values) return <span key={piece} className="pcard-slot">{card}</span>;
          return (
            <EditablePlayer
              key={piece}
              matchdayId={md.id}
              playerId={p.playerId}
              title={info?.name ?? name}
              subtitle={`${NAME[m]} · ${PIECE_LABEL[p.piece]}${info?.club ? ` · ${info.club.name}` : ""}`}
              values={values.values}
              weekly={values.weekly}
              notPlayed={values.notPlayed}
              points={signed(p.score.points)}
              locked={locked}
            >
              {card}
            </EditablePlayer>
          );
        })}
      </div>
      <div className="admin-board-row admin-board-pawns">
        {THESIS_FIELD_ORDER.map((f) => {
          const t = r[m].theses.find((x) => x.field === f);
          if (!t) return <ThesisPawn key={f} owner={m} field={fieldLabel(f, md.questionValue)} empty />;
          const info = ev.theses.get(t.thesisId);
          const field = fieldLabel(f, md.questionValue);
          const text = info?.text ?? t.text;
          const tag = info?.label ?? "";
          if (locked) {
            return (
              <ThesisPawn
                key={f}
                owner={m}
                field={field}
                text={text}
                tag={tag}
                points={t.points != null ? signed(t.points) : undefined}
                tone={t.outcome === null ? "open" : t.outcome ? "hit" : "miss"}
              />
            );
          }
          return (
            <ResolvablePawn key={f} owner={m} thesisId={t.thesisId} fieldKey={f} field={field} text={text} tag={tag} outcome={t.outcome} questionValue={md.questionValue} />
          );
        })}
      </div>
    </div>
  );

  return (
    <section className="panel admin-board" aria-label="Spielfeld zum Eintragen">
      <div className="values-head">
        <h2 className="panel-title">Spielfeld</h2>
        <span className="muted" style={{ fontSize: 12.5 }}>
          Karte anklicken: Werte · ✓ / ✗ / ↺: These auflösen
        </span>
        <span style={{ marginLeft: "auto" }}>
          <LeagueButton matchdayId={md.id} seasonId={ctx.season.id} sections={editor.league} options={editor.options} locked={locked} />
        </span>
      </div>
      {row("bent")}
      {row("bjoern")}
    </section>
  );
}
