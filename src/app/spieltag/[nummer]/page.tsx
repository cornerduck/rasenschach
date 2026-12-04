import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { AppHeader } from "@/components/AppHeader";
import { contextPhase } from "@/components/MatchdayHeader";
import { MatchdayLive } from "@/components/MatchdayLive";
import { loadEvaluation } from "@/lib/matchday/evaluation";
import { loadMatchday, type MatchdayContext } from "@/lib/matchday/load";
import { ownPhotoUrl } from "@/lib/photos/files";
import type { Piece } from "@/lib/scoring/types";
import { getMe } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { ownLogoUrl } from "@/lib/ui/club";
import type { Position } from "@/lib/ui/pieces";
import { FieldView } from "./FieldView";
import { PresentationHero } from "./PresentationHero";
import { PlayerDraftBoard, type DraftClub, type DraftPlayer, type PlayerPick } from "./spieler-draft/PlayerDraftBoard";
import { DraftBoard, type DraftPick } from "./thesen-draft/DraftBoard";

export const metadata: Metadata = { title: "Spieltag · Rasenschach" };

/**
 * Hauptansicht eines Spieltags für beide: ruhig und präsentationsartig. Je nach Stand
 * Vorbereitung, Thesen-Draft, Spieler-Draft oder Spielfeld mit Punkten. Spielaktionen
 * (setzen, bestätigen) erscheinen nur, wenn man gerade dran ist; Verwaltung liegt im Admin-Bereich.
 */
export default function MatchdayPage({ params }: PageProps<"/spieltag/[nummer]">) {
  return (
    <>
      <AppHeader active="spieltag" />
      <Suspense fallback={<main className="page"><div className="skeleton" style={{ minHeight: 560 }} /></main>}>
        <Presentation params={params} />
      </Suspense>
    </>
  );
}

const other = (m: "bent" | "bjoern") => (m === "bent" ? "bjoern" : "bent");

async function Presentation({ params }: { params: PageProps<"/spieltag/[nummer]">["params"] }) {
  const { nummer } = await params;
  const number = Number(nummer);
  if (!Number.isInteger(number)) notFound();
  const db = await createClient();
  const [ctx, me] = await Promise.all([loadMatchday(db, number), getMe()]);
  if (!ctx) notFound();
  const ev = await loadEvaluation(db, ctx);
  if (!ev) notFound();
  const md = ctx.matchday;
  const phase = contextPhase(ctx);
  const locked = ctx.deadlinePassed || !!md.closedAt;
  const isAdmin = !!me?.isAdmin;

  const thesisDraft = phase === "thesen_draft" && !!md.thesisStarter && !!md.questionValue;
  const playerDraft = phase === "spieler_draft" && ctx.playerDraftStarted && ctx.playerPickCount < 10 && !!md.thesisStarter;

  let view: React.ReactNode;
  if (thesisDraft) {
    const picks = await loadThesisPicks(db, md.id);
    const matchById = new Map(ctx.matches.map((m) => [m.id, m]));
    view = (
      <DraftBoard
        matchdayId={md.id}
        me={me?.slot ?? null}
        starter={md.thesisStarter!}
        questionValue={md.questionValue!}
        theses={ctx.theses.map((t) => {
          const m = t.match_id ? matchById.get(t.match_id) : null;
          return { id: t.id, sortOrder: t.sort_order, text: t.text, label: m ? `${m.home.code} · ${m.away.code}` : "SPIELTAG" };
        })}
        initialPicks={picks}
        locked={locked}
        playerDraftStarted={ctx.playerDraftStarted}
        isAdmin={isAdmin}
        singleDevice={md.singleDevice}
      />
    );
  } else if (playerDraft) {
    const data = await loadPlayerDraft(db, ctx);
    view = (
      <PlayerDraftBoard
        matchdayId={md.id}
        me={me?.slot ?? null}
        first={other(md.thesisStarter!)}
        knight={md.knightCategory}
        players={data.players}
        clubs={data.clubs}
        initialPicks={data.picks}
        limit={data.limit}
        locked={locked}
        isAdmin={isAdmin}
        singleDevice={md.singleDevice}
      />
    );
  } else {
    view = (
      <>
        {phase === "spieler_draft" && !ctx.playerDraftStarted && (
          <p className="calm-note" role="status">Thesen-Draft fertig. Bent startet gleich den Spieler-Draft, {ctx.matchday.thesisStarter === "bent" ? "Björn" : "Bent"} beginnt.</p>
        )}
        {phase === "vorbereitung" && (
          <p className="calm-note" role="status">
            {ctx.theses.length < 12
              ? `Bent bereitet den Spieltag vor (${ctx.theses.length} von 12 Thesen).`
              : !ctx.prepComplete
                ? "Thesen sind da. Bent dreht die Räder und wirft die Münze."
                : "Alles vorbereitet. Gleich startet der Thesen-Draft."}
          </p>
        )}
        <FieldView ctx={ctx} ev={ev} me={me} />
      </>
    );
  }

  return (
    <>
      <MatchdayLive matchdayId={md.id} boardHandlesPicks={thesisDraft || playerDraft} />
      <main className="page praesentation">
        <PresentationHero
          number={number}
          r={ev.result}
          phase={phase}
          deadline={ctx.deadline}
          now={ctx.now}
          questionValue={md.questionValue}
          knightCategory={md.knightCategory}
          starter={md.thesisStarter}
          singleDevice={md.singleDevice}
        />
        {view}
      </main>
    </>
  );
}

async function loadThesisPicks(db: SupabaseClient, matchdayId: number): Promise<DraftPick[]> {
  const { data } = await db.from("thesis_picks").select("pick_no, manager, field, thesis_id").eq("matchday_id", matchdayId).order("pick_no");
  return (data ?? []).map((p) => ({ pickNo: p.pick_no, manager: p.manager, field: p.field, thesisId: p.thesis_id }));
}

async function loadPlayerDraft(db: SupabaseClient, ctx: MatchdayContext) {
  const md = ctx.matchday;
  const [squad, clubsRes, picksRes, usageRes, seasonRes] = await Promise.all([
    db
      .from("squad_memberships")
      .select("player_id, club_id, position, shirt_number, players(full_name, short_name, photo_url)")
      .eq("season_id", ctx.season.id)
      .eq("is_active", true)
      .limit(3000),
    db.from("season_clubs").select("clubs(id, code, short_name, color_primary, color_secondary, logo_url)").eq("season_id", ctx.season.id),
    db.from("player_picks").select("pick_no, manager, piece, player_id").eq("matchday_id", md.id).order("pick_no"),
    // Einsätze an anderen Spieltagen dieser Saison (für das 3er-Limit)
    db.from("player_picks").select("manager, player_id, matchdays!inner(season_id)").eq("matchdays.season_id", ctx.season.id).neq("matchday_id", md.id).limit(5000),
    db.from("seasons").select("rules").eq("id", ctx.season.id).single(),
  ]);
  if (squad.error) throw new Error(`Datenbank: ${squad.error.message}`);

  type SquadRow = { player_id: number; club_id: number; position: Position; shirt_number: number | null; players: { full_name: string; short_name: string; photo_url: string | null } };
  type ClubRow = { clubs: { id: number; code: string; short_name: string; color_primary: string; color_secondary: string; logo_url: string | null } };
  const clubs: DraftClub[] = ((clubsRes.data ?? []) as unknown as ClubRow[])
    .map(({ clubs: c }) => ({ id: c.id, code: c.code, name: c.short_name, primary: c.color_primary, secondary: c.color_secondary, logoUrl: ownLogoUrl(c.logo_url) }))
    .sort((a, b) => a.name.localeCompare(b.name, "de"));

  // Gegner dieses Spieltags pro Verein
  const opponent = new Map<number, string>();
  for (const m of ctx.matches) {
    opponent.set(m.home.id, `gegen ${m.away.code}`);
    opponent.set(m.away.id, `bei ${m.home.code}`);
  }
  const usage = new Map<number, { bent: number; bjoern: number }>();
  for (const u of (usageRes.data ?? []) as { manager: "bent" | "bjoern"; player_id: number }[]) {
    const x = usage.get(u.player_id) ?? { bent: 0, bjoern: 0 };
    x[u.manager]++;
    usage.set(u.player_id, x);
  }
  const players: DraftPlayer[] = ((squad.data ?? []) as unknown as SquadRow[]).map((r) => ({
    id: r.player_id,
    name: r.players.full_name,
    shortName: r.players.short_name,
    photoUrl: ownPhotoUrl(r.players.photo_url),
    clubId: r.club_id,
    position: r.position,
    number: r.shirt_number,
    used: usage.get(r.player_id) ?? { bent: 0, bjoern: 0 },
    opponent: opponent.get(r.club_id) ?? "spielt nicht",
  }));
  const picks: PlayerPick[] = ((picksRes.data ?? []) as { pick_no: number; manager: "bent" | "bjoern"; piece: string; player_id: number }[]).map((p) => ({
    pickNo: p.pick_no,
    manager: p.manager,
    piece: p.piece as Piece,
    playerId: p.player_id,
  }));
  const limit = Number((seasonRes.data?.rules as { saisonlimit?: number } | null)?.saisonlimit ?? 3);
  return { players, clubs, picks, limit };
}
