import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AppHeader } from "@/components/AppHeader";
import { ClubLogo } from "@/components/ClubLogo";
import { PlayerAvatar } from "@/components/PlayerAvatar";
import { currentSeason } from "@/lib/matchday/load";
import { ownPhotoUrl } from "@/lib/photos/files";
import { createClient } from "@/lib/supabase/server";
import { leagueTable } from "@/lib/table/league-table";
import { loadTableData } from "@/lib/table/load";
import { POSITION_LABEL, POSITION_ORDER, type Position } from "@/lib/ui/pieces";

export const metadata: Metadata = { title: "Kader · Rasenschach" };

export default function ClubPage({ params }: PageProps<"/tabelle/[code]">) {
  return (
    <>
      <AppHeader active="tabelle" />
      <main className="page">
        <Suspense fallback={<div className="skeleton" style={{ minHeight: 520 }} />}>
          <Club params={params} />
        </Suspense>
      </main>
    </>
  );
}

async function Club({ params }: { params: PageProps<"/tabelle/[code]">["params"] }) {
  const { code } = await params;
  const db = await createClient();
  const data = await loadTableData(db);
  if (!data) notFound();
  const club = data.clubs.find((c) => c.code.toLowerCase() === decodeURIComponent(code).toLowerCase());
  if (!club) notFound();
  const season = await currentSeason(db);

  const [squadRes, picksRes] = await Promise.all([
    db
      .from("squad_memberships")
      .select("player_id, position, shirt_number, players(full_name, photo_url)")
      .eq("season_id", data.season.id)
      .eq("club_id", club.id)
      .eq("is_active", true)
      .limit(200),
    db
      .from("player_picks")
      .select("manager, player_id, matchdays!inner(season_id)")
      .eq("matchdays.season_id", season?.id ?? data.season.id)
      .limit(5000),
  ]);
  if (squadRes.error) throw new Error(`Datenbank: ${squadRes.error.message}`);

  const drafted = new Map<number, { bent: number; bjoern: number }>();
  for (const p of (picksRes.data ?? []) as { manager: "bent" | "bjoern"; player_id: number }[]) {
    const x = drafted.get(p.player_id) ?? { bent: 0, bjoern: 0 };
    x[p.manager]++;
    drafted.set(p.player_id, x);
  }
  type Row = { player_id: number; position: Position; shirt_number: number | null; players: { full_name: string; photo_url: string | null } };
  const squad = ((squadRes.data ?? []) as unknown as Row[]).sort(
    (a, b) => POSITION_ORDER.indexOf(a.position) - POSITION_ORDER.indexOf(b.position) || (a.shirt_number ?? 99) - (b.shirt_number ?? 99),
  );
  const row = leagueTable(data.clubs.map((c) => c.id), data.matches).find((r) => r.clubId === club.id);
  const total = squad.reduce((s, p) => {
    const d = drafted.get(p.player_id);
    return { bent: s.bent + (d?.bent ?? 0), bjoern: s.bjoern + (d?.bjoern ?? 0) };
  }, { bent: 0, bjoern: 0 });

  return (
    <>
      <Link href="/tabelle" className="back-link">← Tabelle</Link>
      <div className="club-head">
        <ClubLogo club={club.logo} size={56} decorative />
        <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          <h1 className="page-title">{club.name}</h1>
          <span className="muted">
            {row ? `Platz ${row.place} · ${row.points} Punkte · ${row.goalsFor}:${row.goalsAgainst} Tore` : ""}
            {` · gedraftet: Bent ${total.bent}×, Björn ${total.bjoern}×`}
          </span>
        </div>
      </div>
      {POSITION_ORDER.map((pos) => {
        const group = squad.filter((p) => p.position === pos);
        if (!group.length) return null;
        return (
          <section key={pos} className="panel squad-group">
            <h2 className="panel-title">{POSITION_LABEL[pos]}</h2>
            <ul className="squad-list">
              {group.map((p) => {
                const d = drafted.get(p.player_id) ?? { bent: 0, bjoern: 0 };
                return (
                  <li key={p.player_id} className="squad-item">
                    <PlayerAvatar photoUrl={ownPhotoUrl(p.players.photo_url)} primary={club.logo.primary} secondary={club.logo.secondary} number={p.shirt_number} size={44} />
                    <span className="squad-text">
                      <span className="squad-name">{p.players.full_name}</span>
                      <span className="muted" style={{ fontSize: 12 }}>
                        {p.shirt_number !== null ? `#${p.shirt_number} · ` : ""}
                        {POSITION_LABEL[p.position]}
                      </span>
                    </span>
                    <span className="squad-drafts" aria-label={`Gedraftet: Bent ${d.bent}-mal, Björn ${d.bjoern}-mal`}>
                      <span className={d.bent ? "draft-count dc-bent" : "draft-count is-zero"}>Bent {d.bent}×</span>
                      <span className={d.bjoern ? "draft-count dc-bjoern" : "draft-count is-zero"}>Björn {d.bjoern}×</span>
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
      {squad.length === 0 && <p className="muted">Kein Kader hinterlegt.</p>}
    </>
  );
}
