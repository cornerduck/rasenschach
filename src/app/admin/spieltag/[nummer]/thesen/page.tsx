import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { MatchdayLive } from "@/components/MatchdayLive";
import { ClubLogo } from "@/components/ClubLogo";
import { MatchdayHeader } from "@/components/MatchdayHeader";
import { clubLogo } from "@/lib/ui/club";
import { formatKickoff, loadAdminNavRows, loadMatchday, type MatchdayContext } from "@/lib/matchday/load";
import { adminNavItems } from "@/lib/ui/admin-next";
import { getMe, requireAdmin } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import type { DraftThesis } from "@/lib/theses/parse";
import { THESIS_FIELD_LABELS } from "@/lib/scoring/theses";
import type { ThesisField } from "@/lib/scoring/types";
import { ThesesEditor } from "./ThesesEditor";
import { ThesisItem, type EditableThesis } from "./ThesisItem";

export const metadata: Metadata = { title: "Thesen · Rasenschach" };

export default function ThesesPage({ params }: PageProps<"/admin/spieltag/[nummer]/thesen">) {
  return (
    <Suspense fallback={<main className="page"><div className="skeleton" style={{ minHeight: 400 }} /></main>}>
      <ThesesContent params={params} />
    </Suspense>
  );
}

const matchLabel = (m: MatchdayContext["matches"][number]) => `${m.home.short_name} – ${m.away.short_name} · ${formatKickoff(m.kickoff)}`;

async function ThesesContent({ params }: { params: PageProps<"/admin/spieltag/[nummer]/thesen">["params"] }) {
  await requireAdmin();
  const { nummer } = await params;
  const number = Number(nummer);
  if (!Number.isInteger(number)) notFound();
  const db = await createClient();
  const [ctx, me, rows] = await Promise.all([loadMatchday(db, number), getMe(), loadAdminNavRows(db)]);
  if (!ctx) notFound();
  // Erst vorbereiten, wenn der vorherige Spieltag abgeschlossen ist
  const locked = adminNavItems(rows).find((i) => i.number === number)?.locked ?? false;

  const editable = !!me?.isAdmin && ctx.prepOpen && !locked;
  const clubs = new Map<number, { id: number; code: string; name: string; shortName: string }>();
  for (const m of ctx.matches) for (const c of [m.home, m.away]) clubs.set(c.id, { id: c.id, code: c.code, name: c.name, shortName: c.short_name });

  // Für das nachträgliche Bearbeiten: Auswertung und wo die These liegt
  const editInfo = new Map<number, { outcome: boolean | null; pickedLabel: string | null }>();
  if (!editable && ctx.theses.length > 0) {
    const ids = ctx.theses.map((t) => t.id);
    const [outcomes, picks] = await Promise.all([
      db.from("theses").select("id, outcome").in("id", ids),
      db.from("thesis_picks").select("thesis_id, manager, field").in("thesis_id", ids),
    ]);
    const pickBy = new Map((picks.data ?? []).map((p) => [p.thesis_id as number, p as { manager: "bent" | "bjoern"; field: ThesisField }]));
    for (const o of outcomes.data ?? []) {
      const p = pickBy.get(o.id as number);
      editInfo.set(o.id as number, {
        outcome: (o.outcome as boolean | null) ?? null,
        pickedLabel: p ? `bei ${p.manager === "bent" ? "Bent" : "Björn"} auf ${THESIS_FIELD_LABELS[p.field]}` : null,
      });
    }
  }
  const matchOptions = ctx.matches.map((m) => ({ id: m.id, label: matchLabel(m) }));

  const initial: DraftThesis[] = ctx.theses.map((t) => ({ text: t.text, kind: t.kind, matchId: t.match_id, matchSource: null }));

  return (
    <>
      <MatchdayHeader number={number} step="thesen" ctx={ctx} />
      <MatchdayLive matchdayId={ctx.matchday.id} />
      <main className="page">
        <div>
          <h1 className="page-title">Thesen Spieltag {number}</h1>
          <span className="muted">
            {ctx.theses.length}/12 eingetragen
            {ctx.deadline && ` · Deadline ${formatKickoff(ctx.deadline)}`}
            {!ctx.prepOpen && " · gesperrt (Draft begonnen oder Deadline vorbei)"}
          </span>
        </div>

        {locked && (
          <p className="error-box" style={{ margin: 0 }}>
            Noch gesperrt: Erst Spieltag {number - 1} abschließen, dann kannst du hier Thesen eintragen.
          </p>
        )}
        {editable ? (
          <ThesesEditor
            matchdayId={ctx.matchday.id}
            number={number}
            matches={ctx.matches.map((m) => ({ id: m.id, homeClubId: m.home.id, awayClubId: m.away.id, label: matchLabel(m) }))}
            clubs={[...clubs.values()]}
            initial={initial}
          />
        ) : (
          <ThesesReadOnly ctx={ctx} isAdmin={!!me?.isAdmin} editInfo={editInfo} matchOptions={matchOptions} />
        )}
      </main>
    </>
  );
}

function ThesesReadOnly({
  ctx,
  isAdmin,
  editInfo,
  matchOptions,
}: {
  ctx: MatchdayContext;
  isAdmin: boolean;
  editInfo: Map<number, { outcome: boolean | null; pickedLabel: string | null }>;
  matchOptions: { id: number; label: string }[];
}) {
  if (ctx.theses.length === 0) {
    return (
      <div className="panel">
        <p className="muted" style={{ margin: 0 }}>
          {isAdmin ? "Keine Thesen eingetragen." : "Bent hat die Thesen für diesen Spieltag noch nicht eingetragen."}
        </p>
      </div>
    );
  }
  const matchById = new Map(ctx.matches.map((m) => [m.id, m]));
  const row = (t: MatchdayContext["theses"][number], content: ReactNode) => {
    if (!isAdmin) {
      return (
        <li key={t.id}>
          <span className="thesis-no">{t.sort_order}</span>
          {content}
        </li>
      );
    }
    const info = editInfo.get(t.id);
    const thesis: EditableThesis = {
      id: t.id,
      sortOrder: t.sort_order,
      text: t.text,
      matchId: t.match_id,
      outcome: info?.outcome ?? null,
      pickedLabel: info?.pickedLabel ?? null,
    };
    // key mit Inhalt, damit die Zeile nach einer Änderung frisch startet
    return (
      <ThesisItem key={`${t.id}-${t.sort_order}-${t.match_id}-${t.text}`} thesis={thesis} matches={matchOptions}>
        {content}
      </ThesisItem>
    );
  };
  const day = ctx.theses.filter((t) => t.kind === "spieltag");
  const game = ctx.theses.filter((t) => t.kind === "spiel");
  return (
    <div className="theses-layout">
      <section className="panel" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <h2 className="panel-title">Spieltagsthesen</h2>
        <ol className="thesis-list">{day.map((t) => row(t, <span>{t.text}</span>))}</ol>
      </section>
      <section className="panel" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <h2 className="panel-title">Thesen zu den Spielen</h2>
        <ol className="thesis-list">
          {game.map((t) => {
            const m = t.match_id ? matchById.get(t.match_id) : null;
            return row(
              t,
              <span>
                {m && (
                  <span className="label-small muted with-logo" style={{ display: "flex" }}>
                    <ClubLogo club={clubLogo(m.home)} size={14} decorative fallback="dot" />
                    {m.home.code} – {m.away.code}
                    <ClubLogo club={clubLogo(m.away)} size={14} decorative fallback="dot" />
                  </span>
                )}
                {t.text}
              </span>,
            );
          })}
        </ol>
      </section>
      {ctx.theses.length === 12 && (
        <div style={{ gridColumn: "1 / -1", display: "flex", justifyContent: "flex-end" }}>
          <Link className="btn btn-primary" href={`/spieltag/${ctx.matchday.number}`}>
            Zur Hauptansicht (Räder drehen)
          </Link>
        </div>
      )}
    </div>
  );
}
