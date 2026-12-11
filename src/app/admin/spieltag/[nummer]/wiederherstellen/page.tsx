import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { MatchdayHeader } from "@/components/MatchdayHeader";
import { formatKickoff, loadMatchday, type MatchdayContext } from "@/lib/matchday/load";
import { requireAdmin } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { RestoreForm, type RestoreInitial } from "./RestoreForm";

export const metadata: Metadata = { title: "Spieltag wiederherstellen · Rasenschach" };

export default function RestorePage({ params }: PageProps<"/admin/spieltag/[nummer]/wiederherstellen">) {
  return (
    <Suspense fallback={<main className="page"><div className="skeleton" style={{ minHeight: 400 }} /></main>}>
      <RestoreContent params={params} />
    </Suspense>
  );
}

const matchLabel = (m: MatchdayContext["matches"][number]) => `${m.home.short_name} – ${m.away.short_name} · ${formatKickoff(m.kickoff)}`;

async function RestoreContent({ params }: { params: PageProps<"/admin/spieltag/[nummer]/wiederherstellen">["params"] }) {
  await requireAdmin();
  const { nummer } = await params;
  const number = Number(nummer);
  if (!Number.isInteger(number)) notFound();
  const db = await createClient();
  const ctx = await loadMatchday(db, number);
  if (!ctx) notFound();
  const md = ctx.matchday;

  // Vorhandenen Stand vorbelegen (z. B. wenn nur ein Teil fehlt oder korrigiert werden soll)
  const [tpRes, ppRes] = await Promise.all([
    db.from("thesis_picks").select("manager, field, thesis_id").eq("matchday_id", md.id),
    db.from("player_picks").select("manager, piece, player_id, players(full_name)").eq("matchday_id", md.id),
  ]);
  const sortOf = new Map(ctx.theses.map((t) => [t.id, t.sort_order]));
  const initial: RestoreInitial = {
    theses: ctx.theses.map((t) => ({ text: t.text, kind: t.kind, matchId: t.match_id, matchSource: null })),
    starter: md.thesisStarter,
    questionValue: md.questionValue,
    knightCategory: md.knightCategory,
    thesisPicks: (tpRes.data ?? []).map((p) => ({ manager: p.manager, field: p.field, thesis: sortOf.get(p.thesis_id) ?? 0 })),
    playerPicks: ((ppRes.data ?? []) as unknown as { manager: "bent" | "bjoern"; piece: string; player_id: number; players: { full_name: string } | null }[]).map((p) => ({
      manager: p.manager,
      piece: p.piece,
      playerId: p.player_id,
      name: p.players?.full_name ?? `Spieler #${p.player_id}`,
    })),
  };
  const clubs = new Map<number, { id: number; code: string; name: string; shortName: string }>();
  for (const m of ctx.matches) for (const c of [m.home, m.away]) clubs.set(c.id, { id: c.id, code: c.code, name: c.name, shortName: c.short_name });

  return (
    <>
      <MatchdayHeader number={number} step="wiederherstellen" ctx={ctx} />
      <main className="page">
        <div className="field-title">
          <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            <h1 className="page-title">
              Spieltag {number} manuell wiederherstellen <span className="chip-admin">ADMIN</span>
            </h1>
            <span className="muted" style={{ fontSize: 13, maxWidth: 760 }}>
              Für den Notfall, z. B. wenn Thesen und Züge versehentlich gelöscht wurden. Du trägst die 12 Thesen ein und legst für jedes
              Feld fest, welche These bzw. welcher Spieler bei wem liegt. Ohne Räder, Münze und Draft. Danach ist der Spieltag im Zustand
              „beide Drafts fertig“. Geht auch nach dem Anstoß. Vorhandene Thesen und Züge dieses Spieltags werden ersetzt.
            </span>
          </div>
          <Link className="btn btn-secondary" href={`/admin/spieltag/${number}`}>
            Zurück
          </Link>
        </div>
        {md.closedAt ? (
          <p className="muted">Der Spieltag ist abgeschlossen. Zum Wiederherstellen erst wieder öffnen.</p>
        ) : (
          <RestoreForm
            matchdayId={md.id}
            seasonId={ctx.season.id}
            number={number}
            matches={ctx.matches.map((m) => ({ id: m.id, homeClubId: m.home.id, awayClubId: m.away.id, label: matchLabel(m) }))}
            clubs={[...clubs.values()]}
            initial={initial}
          />
        )}
      </main>
    </>
  );
}
