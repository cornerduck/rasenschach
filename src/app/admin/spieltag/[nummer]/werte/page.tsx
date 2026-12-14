import type { Metadata } from "next";
import { SyncStatus } from "@/components/SyncStatus";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ClubLogo } from "@/components/ClubLogo";
import { CloseMatchday } from "@/components/CloseMatchday";
import { MatchdayHeader } from "@/components/MatchdayHeader";
import { MatchdayLive } from "@/components/MatchdayLive";
import { adminState } from "@/lib/matchday/admin-state";
import { loadEvaluation } from "@/lib/matchday/evaluation";
import { adminNext } from "@/lib/ui/admin-next";
import { loadMatchday } from "@/lib/matchday/load";
import { loadValueEditor, pickedPlayers } from "@/lib/matchday/value-editor";
import type { Manager } from "@/lib/scoring/assemble";
import { THESIS_FIELD_ORDER } from "@/lib/scoring/theses";
import type { ThesisField } from "@/lib/scoring/types";
import { getMe, requireAdmin } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { signed } from "@/lib/ui/evaluation";
import { FOTMOB_FIXTURES_URL, evaluationProgress, fixtureLabel, progressText } from "@/lib/ui/evaluation-progress";
import { PIECE_LABEL } from "@/lib/ui/pieces";
import { QUESTION_LABELS } from "@/lib/ui/prep-labels";
import { AdminBoard } from "./AdminBoard";
import { LeagueEditor, NotPlayedToggle, StatInput, ThesisResolver, WeeklySelect } from "./WerteForms";

export const metadata: Metadata = { title: "Werte eintragen · Rasenschach" };

export default function ValuesPage({ params }: PageProps<"/admin/spieltag/[nummer]/werte">) {
  return (
    <Suspense fallback={<main className="page"><div className="skeleton" style={{ minHeight: 520 }} /></main>}>
      <ValuesContent params={params} />
    </Suspense>
  );
}

const NAME: Record<Manager, string> = { bent: "Bent", bjoern: "Björn" };
const FIELD_LABEL: Record<ThesisField, string> = { plus_minus_3: "+/−3", minus_plus_3: "−/+3", plus_1: "+1", minus_1: "−1", frage: "?-Feld" };

async function ValuesContent({ params }: { params: PageProps<"/admin/spieltag/[nummer]/werte">["params"] }) {
  await requireAdmin();
  const { nummer } = await params;
  const number = Number(nummer);
  if (!Number.isInteger(number)) notFound();
  const db = await createClient();
  const [ctx, me] = await Promise.all([loadMatchday(db, number), getMe()]);
  if (!ctx) notFound();
  const md = ctx.matchday;

  if (!me?.isAdmin) notFound();

  const ev = await loadEvaluation(db, ctx);
  if (!ev) notFound();
  const r = ev.result;
  const closed = r.status === "abgeschlossen";
  const picks = pickedPlayers(ev);
  const editor = await loadValueEditor(db, ctx, ev);

  // Thesen: nur die 10 gesetzten, in Feldreihenfolge
  const theses = (["bent", "bjoern"] as const).flatMap((m) =>
    THESIS_FIELD_ORDER.map((f) => r[m].theses.find((t) => t.field === f)).filter((t) => !!t).map((t) => ({ ...t!, manager: m })),
  );
  const resolved = theses.filter((t) => t.outcome !== null).length;
  const leagueKeys = editor.league.map((l) => l.key);

  const finished = ctx.matches.filter((m) => m.is_finished).length;
  const progress = evaluationProgress({
    players: picks,
    theses,
    leagueKeys,
    missingLeague: r.missingLeagueStats,
    matches: { finished, total: ctx.matches.length },
    unassignedScorers: r.unassignedScorers,
  });
  // Abschließen nach denselben Regeln wie „Als nächstes“ (auch „Trotzdem abschließen“)
  const state = adminState(ctx, ev, null);
  const close = adminNext(state).action;
  const matchOf = (clubId: number | undefined) => ctx.matches.find((m) => m.home.id === clubId || m.away.id === clubId);


  return (
    <>
      <MatchdayHeader number={number} step="werte" ctx={ctx} />
      <MatchdayLive matchdayId={ctx.matchday.id} />
      <main className="page">
        {!closed && (
          <SyncStatus
            note={r.unassignedScorers > 0 ? `${r.unassignedScorers === 1 ? "1 Torschütze" : `${r.unassignedScorers} Torschützen`} dieses Spieltags ohne Zuordnung (npm run torschuetzen)` : undefined}
          />
        )}
        <div className="field-title">
          <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            <h1 className="page-title">
              Werte eintragen <span className="chip-admin">ADMIN</span>
            </h1>
            <span className="muted" style={{ fontSize: 13 }}>
              Tore, Ergebnisse und Torschützen kommen automatisch von OpenLigaDB. Alles andere trägst du hier ein. Jeder Wert ist per Hand überschreibbar.
            </span>
            <span className="legend">
              <span className="src-badge src-auto">auto</span> automatisch
              <span className="src-badge src-manual">Hand</span> per Hand
              <span className="src-badge src-missing">fehlt</span> noch nicht eingetragen
            </span>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {close?.kind === "close" && <CloseMatchday matchdayId={md.id} closed={false} canClose force={close.force} openMatches={state.matchesTotal - state.matchesFinished} />}
            {closed && <CloseMatchday matchdayId={md.id} closed canClose />}
          </div>
        </div>
        {closed && <p className="muted">Der Spieltag ist abgeschlossen. Zum Ändern erst „Wieder öffnen“.</p>}

        <section className="panel eval-progress" aria-label="Fortschritt der Auswertung">
          <h2 className="panel-title">Checkliste</h2>
          <ul className="progress-list">
            {progress.map((item) => {
              const ok = item.total > 0 && item.done >= item.total;
              return (
                <li key={item.key} className={ok ? "is-ok" : item.total === 0 ? "is-empty" : "is-open"}>
                  <span className="progress-text">
                    <span aria-hidden="true">{ok ? "✓" : "○"}</span> {progressText(item)}
                    {item.note && <span className="muted"> · {item.note}</span>}
                  </span>
                  <span className="progress-bar" aria-hidden="true">
                    <span style={{ width: `${item.total ? Math.round((item.done / item.total) * 100) : 0}%` }} />
                  </span>
                </li>
              );
            })}
          </ul>
          <p className="stat-input-hint" style={{ margin: 0 }}>
            Rot markiert = Pflichtwert fehlt. Abschließen geht erst, wenn alle Spiele beendet und alle Thesen aufgelöst sind.
          </p>
        </section>

        <AdminBoard ctx={ctx} ev={ev} editor={editor} locked={closed} />

        <div className="values-layout">
          <section className="panel values-theses">
            <div className="values-head">
              <h2 className="panel-title">Thesen auflösen</h2>
              <span className="muted" style={{ fontSize: 12 }}>
                {resolved} von {theses.length} aufgelöst
              </span>
            </div>
            <p className="stat-input-hint" style={{ margin: 0 }}>
              Deine Auflösung gilt sofort. Die Hauptansicht zeigt Punkte und Ergebnisse erst nach dem Abschließen.
            </p>
            {theses.map((t) => {
              const info = ev.theses.get(t.thesisId);
              const fl = t.field === "frage" && md.questionValue ? `?-Feld ${QUESTION_LABELS[md.questionValue]}` : FIELD_LABEL[t.field];
              return (
                <div key={t.thesisId} className="resolve-row">
                  <div className="resolve-text">
                    <span>
                      <span style={{ color: `var(--${t.manager}-light)`, fontWeight: 600 }}>{NAME[t.manager]}</span> · {fl} · <span className="muted">{info?.label}</span>
                    </span>
                    <span>{info?.text}</span>
                  </div>
                  <div className="resolve-actions">
                    <ThesisResolver thesisId={t.thesisId} outcome={t.outcome} locked={closed} />
                    <span className="resolve-pts">{t.points !== null ? signed(t.points) : ""}</span>
                  </div>
                </div>
              );
            })}
            {theses.length === 0 && <span className="faint">Noch keine Thesen gesetzt.</span>}
          </section>

          <section className="values-right">
            <div className="panel">
              <h2 className="panel-title">Spielerwerte</h2>
              <div className="values-players">
                {picks.map((p) => {
                  const info = ev.players.get(p.playerId);
                  const game = matchOf(info?.club?.id);
                  const open = p.missing?.length ?? 0;
                  const pv = editor.players.get(p.playerId);
                  const notPlayed = !!pv?.notPlayed;
                  return (
                    <div key={p.playerId} className={`value-row row-${p.manager}${open ? " is-incomplete" : ""}`}>
                      <div className="value-who">
                        <span className="value-name">{info?.name ?? `Spieler #${p.playerId}`}</span>
                        <span className="muted" style={{ fontSize: 12 }}>
                          <span style={{ color: `var(--${p.manager}-light)` }}>{NAME[p.manager]}</span> · {PIECE_LABEL[p.piece]} · {info?.position} ·{" "}
                          {info?.club && <ClubLogo club={info.club.logo} size={14} decorative fallback="dot" />} {info?.club?.code}
                        </span>
                        {open > 0 && <span className="missing-note">{open === 1 ? "1 Wert fehlt" : `${open} Werte fehlen`}</span>}
                        {game && (
                          <a className="fotmob-link" href={FOTMOB_FIXTURES_URL} target="_blank" rel="noopener noreferrer" title="FotMob-Spielplan öffnen und dort dieses Spiel suchen">
                            FotMob ↗ <span className="muted">{fixtureLabel(game.home.code, game.away.code, game.kickoff)}</span>
                          </a>
                        )}
                      </div>
                      <div className={`value-inputs${notPlayed ? " is-off" : ""}`}>
                        <NotPlayedToggle matchdayId={md.id} playerId={p.playerId} on={notPlayed} locked={closed} />
                        {(pv?.values ?? []).map((v) => (
                          <StatInput key={v.key} matchdayId={md.id} playerId={p.playerId} v={v} locked={closed || notPlayed} />
                        ))}
                        <WeeklySelect matchdayId={md.id} playerId={p.playerId} value={pv?.weekly ?? "keins"} locked={closed || notPlayed} />
                      </div>
                      <div className="value-points">
                        <span className="value-pts">{signed(p.score.points)}</span>
                        <span className="stat-input-hint">
                          {p.score.lines.map((l) => (l.points ? `${l.label} ${signed(l.points)}` : l.label)).join(" · ") || "noch keine Punkte"}
                        </span>
                      </div>
                    </div>
                  );
                })}
                {picks.length === 0 && <span className="faint">Noch keine Spieler gesetzt.</span>}
              </div>
            </div>

            <div className="panel">
              <h2 className="panel-title">Ligaweit</h2>
              <p className="stat-input-hint" style={{ margin: "0 0 8px" }}>
                Verglichen wird mit allen Bundesligaspielern. Trag die Besten mit ihrem Wert ein, auch wenn sie bei uns nicht gesetzt sind. Die
                Plätze rechnet das Tool: Gleichstand teilt sich den Platz, danach kommt der übernächste (1, 1, 3). Wert 0 bringt keinen Platz.
              </p>
              <div className="values-league">
                {editor.league.map((section) => (
                  <LeagueEditor key={section.key} matchdayId={md.id} seasonId={ctx.season.id} section={section} options={editor.options} locked={closed} />
                ))}
                {leagueKeys.length === 0 && <span className="faint">Noch keine Spieler gesetzt.</span>}
              </div>
            </div>

          </section>
        </div>
      </main>
    </>
  );
}
