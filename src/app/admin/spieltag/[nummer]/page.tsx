import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CloseMatchday } from "@/components/CloseMatchday";
import { contextPhase, MatchdayHeader } from "@/components/MatchdayHeader";
import { MatchdayLive } from "@/components/MatchdayLive";
import { ResetMatchday } from "@/components/ResetMatchday";
import { ResetPlayerDraft } from "@/components/ResetPlayerDraft";
import { SingleDeviceToggle } from "@/components/SingleDeviceToggle";
import { ResetPrep } from "@/components/ResetPrep";
import { loadEvaluation } from "@/lib/matchday/evaluation";
import { formatKickoff, loadMatchday } from "@/lib/matchday/load";
import { KNIGHT_CATEGORIES } from "@/lib/scoring/players";
import { createClient } from "@/lib/supabase/server";
import { evaluationTodo, nextStep, stepHref } from "@/lib/ui/next-step";
import { QUESTION_LABELS } from "@/lib/ui/prep-labels";
import { requireAdmin } from "@/lib/session";

export const metadata: Metadata = { title: "Spieltag verwalten · Rasenschach" };

export default function AdminMatchdayPage({ params }: PageProps<"/admin/spieltag/[nummer]">) {
  return (
    <Suspense fallback={<main className="page"><div className="skeleton" style={{ minHeight: 480 }} /></main>}>
      <Content params={params} />
    </Suspense>
  );
}

const NAME = { bent: "Bent", bjoern: "Björn" } as const;

async function Content({ params }: { params: PageProps<"/admin/spieltag/[nummer]">["params"] }) {
  await requireAdmin();
  const { nummer } = await params;
  const number = Number(nummer);
  if (!Number.isInteger(number)) notFound();
  const db = await createClient();
  const ctx = await loadMatchday(db, number);
  if (!ctx) notFound();
  const ev = await loadEvaluation(db, ctx);
  if (!ev) notFound();
  const r = ev.result;
  const md = ctx.matchday;
  const phase = contextPhase(ctx);
  const closed = !!md.closedAt;
  const step = nextStep(r, { slot: "bent", isAdmin: true, singleDevice: md.singleDevice });
  const todo = evaluationTodo(r);
  const started = phase === "laeuft" || phase === "auswertung" || phase === "abgeschlossen";
  const finished = ctx.matches.filter((m) => m.is_finished).length;
  const row = (ok: boolean, text: string) => (
    <li className={ok ? "is-ok" : "is-open"}>
      <span aria-hidden="true">{ok ? "✓" : "○"}</span> {text}
    </li>
  );

  return (
    <>
      <MatchdayHeader number={number} step="uebersicht" ctx={ctx} />
      <MatchdayLive matchdayId={md.id} />
      <main className="page">
        <div>
          <h1 className="page-title">Spieltag {number} verwalten</h1>
          <span className="muted">
            {ctx.deadline ? `Deadline ${formatKickoff(ctx.deadline)}` : "Noch kein Anstoß bekannt"}
            {closed && " · abgeschlossen"}
          </span>
        </div>

        <section className={`panel sd-panel${md.singleDevice ? " is-on" : ""}`} aria-label="Ein-Gerät-Modus">
          <div className="sd-panel-text">
            <h2 className="panel-title">Ein-Gerät-Modus: {md.singleDevice ? "an" : "aus"}</h2>
            <p className="muted">
              {md.singleDevice
                ? "Ihr spielt an diesem Laptop. In der Hauptansicht drehst, ziehst und bestätigst du auch für Björn."
                : "Jeder spielt an seinem eigenen Gerät. Einschalten, wenn ihr zusammen an einem Laptop sitzt."}
            </p>
          </div>
          <SingleDeviceToggle matchdayId={md.id} on={md.singleDevice} isAdmin />
        </section>

        <section className={"current-card"} aria-label="Als Nächstes">
          <div className="current-main">
            <span className="label-small">ALS NÄCHSTES</span>
            <h2 className="current-status">{step.status}</h2>
            <p className="current-detail">{step.detail}</p>
          </div>
          <div className="current-side">
            {/* Knöpfe, die hier auf dieser Seite liegen, nicht als Link wiederholen */}
            {step.action.path !== "admin" && (
              <Link className={`btn ${step.action.primary ? "btn-primary" : "btn-secondary"} current-btn`} href={stepHref(number, step.action.path)}>
                {step.action.label}
              </Link>
            )}
          </div>
        </section>

        <div className="admin-sections">
          <section className="panel admin-section">
            <h2 className="panel-title">1 · Vorbereitung</h2>
            <ul className="checklist">
              {row(ctx.theses.length === 12, `Thesen: ${ctx.theses.length} von 12`)}
            </ul>
            <p className="muted" style={{ fontSize: 13, margin: 0 }}>
              Räder, Münzwurf und Drafts laufen danach als Show in der Hauptansicht. Beide dürfen drehen und werfen, die Drafts starten von selbst.
            </p>
            <ul className="checklist">
              {row(!!md.questionValue, `?-Feld: ${md.questionValue ? QUESTION_LABELS[md.questionValue] : "noch nicht gedreht"}`)}
              {row(!!md.knightCategory, `Springer: ${md.knightCategory ? KNIGHT_CATEGORIES[md.knightCategory].label : "noch nicht gedreht"}`)}
              {row(!!md.thesisStarter, `Münzwurf: ${md.thesisStarter ? `${NAME[md.thesisStarter]} beginnt` : "noch nicht geworfen"}`)}
              {row(ctx.thesisPickCount >= 10, `Thesen-Draft: ${ctx.draftStarted ? `${ctx.thesisPickCount} von 10 Zügen` : "startet nach dem Münzwurf"}`)}
              {row(ctx.playerPickCount >= 10, `Spieler-Draft: ${ctx.playerDraftStarted ? `${ctx.playerPickCount} von 10 Zügen` : "startet nach dem Thesen-Draft"}`)}
            </ul>
            <div className="admin-actions">
              <Link className="btn btn-secondary" href={`/admin/spieltag/${number}/thesen`}>
                Thesen eintragen
              </Link>
              <Link className="btn btn-secondary" href={`/spieltag/${number}`}>
                Zur Hauptansicht
              </Link>
            </div>
          </section>

          <section className="panel admin-section">
            <h2 className="panel-title">2 · Auswertung</h2>
            <ul className="checklist">
              {row(ctx.matches.length > 0 && finished === ctx.matches.length, `Spiele beendet: ${finished} von ${ctx.matches.length}`)}
              {row(started && ctx.thesisPickCount > 0 && todo.unresolved === 0, `Thesen aufgelöst: ${ctx.thesisPickCount === 0 ? "noch keine gesetzt" : todo.unresolved === 0 ? "alle" : `${todo.unresolved} offen`}`)}
              {row(started && todo.playersMissing === 0 && todo.leagueMissing === 0, `Werte: ${todo.playersMissing} Spieler und ${todo.leagueMissing} ligaweite Werte fehlen`)}
            </ul>
            <div className="admin-actions">
              <Link className="btn btn-secondary" href={`/admin/spieltag/${number}/werte`}>
                Werte eintragen und Thesen auflösen
              </Link>
              {started && <CloseMatchday matchdayId={md.id} closed={closed} canClose={phase === "auswertung"} />}
            </div>
          </section>

          <section className="panel admin-section">
            <h2 className="panel-title">3 · Technisches</h2>
            <div className="admin-actions">
              <Link className="btn btn-secondary" href="/admin">
                OpenLigaDB-Abgleich, Logos, Bilder
              </Link>
              {!closed && (
                <Link className="btn btn-secondary" href={`/admin/spieltag/${number}/wiederherstellen`}>
                  Spieltag manuell wiederherstellen
                </Link>
              )}
            </div>
          </section>
        </div>

        {!closed && (
          <section className="admin-danger" aria-label="Zurücksetzen">
            <h2 className="panel-title">Zurücksetzen</h2>
            {ctx.prepOpen && (md.questionValue || md.knightCategory || md.thesisStarter) && <ResetPrep matchdayId={md.id} number={number} />}
            {ctx.playerDraftStarted && <ResetPlayerDraft matchdayId={md.id} number={number} />}
            <ResetMatchday matchdayId={md.id} number={number} />
          </section>
        )}
      </main>
    </>
  );
}
