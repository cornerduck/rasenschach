import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CloseMatchday } from "@/components/CloseMatchday";
import { MatchdayHeader } from "@/components/MatchdayHeader";
import { MatchdayLive } from "@/components/MatchdayLive";
import { ResetMatchday } from "@/components/ResetMatchday";
import { ResetPlayerDraft } from "@/components/ResetPlayerDraft";
import { ResetPrep } from "@/components/ResetPrep";
import { adminState } from "@/lib/matchday/admin-state";
import { loadEvaluation } from "@/lib/matchday/evaluation";
import { loadAdminNavRows, loadMatchday } from "@/lib/matchday/load";
import { requireAdmin } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { adminNavItems, adminNext } from "@/lib/ui/admin-next";

export const metadata: Metadata = { title: "Spieltag verwalten · Rasenschach" };

export default function AdminMatchdayPage({ params }: PageProps<"/admin/spieltag/[nummer]">) {
  return (
    <Suspense fallback={<main className="page"><div className="skeleton" style={{ minHeight: 480 }} /></main>}>
      <Content params={params} />
    </Suspense>
  );
}

/**
 * Verwaltung eines Spieltags (zugleich Startseite des Admin-Bereichs): eine Karte „Als
 * nächstes“ mit genau einem Hauptknopf je Phase, darunter die kurze Checkliste. Selten
 * Gebrauchtes steckt in „⋯ Mehr“.
 */
async function Content({ params }: { params: PageProps<"/admin/spieltag/[nummer]">["params"] }) {
  await requireAdmin();
  const { nummer } = await params;
  const number = Number(nummer);
  if (!Number.isInteger(number)) notFound();
  const db = await createClient();
  const [ctx, rows] = await Promise.all([loadMatchday(db, number), loadAdminNavRows(db)]);
  if (!ctx) notFound();
  const ev = await loadEvaluation(db, ctx);
  if (!ev) notFound();
  const md = ctx.matchday;
  const closed = !!md.closedAt;
  const locked = adminNavItems(rows).find((i) => i.number === number)?.locked ?? false;
  const state = adminState(ctx, ev, locked ? number - 1 : null);
  const next = adminNext(state);
  const a = next.action;
  const openMatches = state.matchesTotal - state.matchesFinished;

  return (
    <>
      <MatchdayHeader number={number} step="uebersicht" ctx={ctx} />
      <MatchdayLive matchdayId={md.id} />
      <main className="page admin-page">
        <section className="current-card admin-next" aria-label="Als nächstes">
          <div className="current-main">
            <span className="label-small">ALS NÄCHSTES</span>
            <h1 className="current-status">{next.title}</h1>
            <p className="current-detail">{next.detail}</p>
          </div>
          <div className="current-side">
            {a?.kind === "link" && (
              <Link className="btn btn-primary current-btn" href={a.href}>
                {a.label}
              </Link>
            )}
            {a?.kind === "close" && <CloseMatchday matchdayId={md.id} closed={false} canClose force={a.force} openMatches={openMatches} big />}
            {a?.kind === "reopen" && <CloseMatchday matchdayId={md.id} closed canClose big />}
          </div>
        </section>

        <div className="admin-below">
          {next.checklist.length > 0 && (
            <ul className="admin-check" aria-label="Checkliste">
              {next.checklist.map((c) => (
                <li key={c.text} className={c.ok ? "is-ok" : "is-open"}>
                  <span aria-hidden="true">{c.ok ? "✓" : "○"}</span> {c.text}
                </li>
              ))}
            </ul>
          )}

          <details className="more-menu">
            <summary>⋯ Mehr</summary>
            <div className="more-body">
              <Link href="/admin/vereine">Vereinslogos</Link>
              <Link href="/admin/spielerbilder">Spielerbilder</Link>
              {!closed && <Link href={`/admin/spieltag/${number}/wiederherstellen`}>Spieltag manuell wiederherstellen</Link>}
              {!closed && (
                <div className="more-danger">
                  {ctx.prepOpen && (md.questionValue || md.knightCategory || md.thesisStarter) && <ResetPrep matchdayId={md.id} number={number} />}
                  {ctx.playerDraftStarted && <ResetPlayerDraft matchdayId={md.id} number={number} />}
                  <ResetMatchday matchdayId={md.id} number={number} />
                </div>
              )}
            </div>
          </details>
        </div>
      </main>
    </>
  );
}
